import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { fixture, bookingInput, type Fixture } from "./helpers.js";
import { SqliteStore } from "../src/repositories/sqlite.js";
import { seed } from "../src/seed.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
async function create(key: string, input = bookingInput) {
  const r = await f.http
    .post("/v1/bookings")
    .set("Authorization", f.student)
    .set("Idempotency-Key", key)
    .send(input);
  expect(r.status).toBe(201);
  return r.body.data;
}
describe("AUTH and atomic booking via real HTTP/SQLite", () => {
  it.each([
    ["Student", "student"],
    ["Lecturer", "lecturer"],
    ["Admin", "admin"],
  ] as const)("AUTH-01 %s", async (role, name) => {
    const r = await f.http.get("/v1/me").set("Authorization", f[name]);
    expect(r.status).toBe(200);
    expect(r.body.data.role).toBe(role);
  });
  it("AUTH-02 missing and forged tokens", async () => {
    expect((await f.http.get("/v1/rooms")).status).toBe(401);
    expect(
      (await f.http.get("/v1/rooms").set("Authorization", "Bearer forged"))
        .status,
    ).toBe(401);
  });
  it("AUTH-03 server forbids student approvals", async () => {
    const b = await create("booking-student");
    const r = await f.http
      .post(`/v1/bookings/${b.id}/approve`)
      .set("Authorization", f.student)
      .send({ version: b.version });
    expect(r.status).toBe(403);
  });
  it("AUTH-04 object ownership and body actor injection", async () => {
    const b = await create("booking-owner");
    expect(
      (await f.http.get(`/v1/bookings/${b.id}`).set("Authorization", f.other))
        .status,
    ).toBe(404);
    expect(
      (
        await f.http
          .post("/v1/bookings")
          .set("Authorization", f.student)
          .set("Idempotency-Key", "injected-user")
          .send({ ...bookingInput, requesterId: "admin-sarah" })
      ).status,
    ).toBe(400);
  });
  it("BOOK-01 request persists + idempotency avoids duplicates/mismatched payload", async () => {
    const b = await create("same-booking-key");
    expect(b.status).toBe("PENDING");
    const again = await create("same-booking-key");
    expect(again.id).toBe(b.id);
    expect(
      (
        await f.http
          .post("/v1/bookings")
          .set("Authorization", f.student)
          .set("Idempotency-Key", "same-booking-key")
          .send({ ...bookingInput, purpose: "Tujuan berbeda" })
      ).status,
    ).toBe(409);
  });
  it("BOOK-02/03 simultaneous overlapping approvals: exactly one success, one 409; no partial writes", async () => {
    const a = await create("concurrent-booking-a"),
      b = await create("concurrent-booking-b");
    const results = await Promise.all(
      [a, b].map((x) =>
        f.http
          .post(`/v1/bookings/${x.id}/approve`)
          .set("Authorization", f.admin)
          .send({ version: x.version }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const locks = await f.store.list("locks", {
      scope: "lab-iot",
      from: bookingInput.startAt,
      to: bookingInput.endAt,
    });
    expect(locks.items).toHaveLength(2);
    const notifications = await f.store.list("notifications", {
      scope: "student-ayu",
    });
    expect(notifications.items).toHaveLength(2);
    expect((await f.store.list("outbox")).items).toHaveLength(1);
  });
  it("BOOK-04 adjacency succeeds, BOOK-05 cancel releases only owned locks", async () => {
    const a = await create("adjacent-booking-a"),
      b = await create("adjacent-booking-b", {
        ...bookingInput,
        startAt: bookingInput.endAt,
        endAt: "2026-12-04T05:00:00.000Z",
      });
    for (const x of [a, b])
      expect(
        (
          await f.http
            .post(`/v1/bookings/${x.id}/approve`)
            .set("Authorization", f.admin)
            .send({ version: 1 })
        ).status,
      ).toBe(200);
    expect(
      (
        await f.http
          .post(`/v1/bookings/${a.id}/cancel`)
          .set("Authorization", f.student)
          .send({ version: 2 })
      ).status,
    ).toBe(200);
    expect(await f.store.get("locks", `lab-iot:${a.startAt}`)).toBeUndefined();
    expect(await f.store.get("locks", `lab-iot:${b.startAt}`)).toBeDefined();
    const c = await create("reuse-cancelled-slot");
    expect(
      (
        await f.http
          .post(`/v1/bookings/${c.id}/approve`)
          .set("Authorization", f.admin)
          .send({ version: 1 })
      ).status,
    ).toBe(200);
  });
  it.each([
    { count: 33 },
    { startAt: "2026-11-01T03:00:00.000Z" },
    { startAt: "2026-12-04T03:15:00.000Z" },
    { startAt: "2026-12-04T00:00:00.000Z" },
    { endAt: "2026-12-05T04:00:00.000Z" },
    { endAt: "2026-12-04T08:00:00.000Z" },
  ])("BOOK-06 invalid interval/capacity %j", async (change) => {
    const r = await f.http
      .post("/v1/bookings")
      .set("Authorization", f.student)
      .set("Idempotency-Key", "invalid-booking")
      .send({ ...bookingInput, ...change });
    expect(r.status).toBe(400);
  });
  it("rejection reason and stale version are checked", async () => {
    const b = await create("reject-booking");
    expect(
      (
        await f.http
          .post(`/v1/bookings/${b.id}/reject`)
          .set("Authorization", f.admin)
          .send({ version: 1 })
      ).status,
    ).toBe(400);
    expect(
      (
        await f.http
          .post(`/v1/bookings/${b.id}/reject`)
          .set("Authorization", f.admin)
          .send({ version: 1, reason: "Kebutuhan perawatan ruangan" })
      ).status,
    ).toBe(200);
    expect(
      (
        await f.http
          .post(`/v1/bookings/${b.id}/approve`)
          .set("Authorization", f.admin)
          .send({ version: 1 })
      ).status,
    ).toBe(409);
  });
  it("PERSIST-01 independent DB connection/reopen and seed preserve state", async () => {
    const b = await create("persistence-booking");
    const second = new SqliteStore(f.path);
    expect((await second.get("bookings", b.id))?.id).toBe(b.id);
    await seed(second, f.clock);
    expect((await second.get("bookings", b.id))?.version).toBe(1);
    second.close();
  });
  it("query-bound cursor cannot be forged/reused for another user", async () => {
    const first = await f.http
      .get("/v1/bookings/mine?limit=1")
      .set("Authorization", f.student);
    await create("cursor-booking-1");
    const r = await f.http
      .get("/v1/bookings/mine?limit=1")
      .set("Authorization", f.student);
    const cursor = r.body.meta.cursor;
    expect(cursor).toBeTruthy();
    expect(
      (
        await f.http
          .get(`/v1/bookings/mine?limit=1&cursor=${cursor}`)
          .set("Authorization", f.other)
      ).status,
    ).toBe(400);
    expect(first.status).toBe(200);
  });
});
