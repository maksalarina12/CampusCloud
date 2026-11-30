import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { fixture, bookingInput, type Fixture } from "./helpers.js";
import { processOutbox } from "../src/domain/outbox.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
describe("notifications and outbox", () => {
  it("NOT-01 failed publish never rolls back booking and is retried durably", async () => {
    const b = (
      await f.http
        .post("/v1/bookings")
        .set("Authorization", f.student)
        .set("Idempotency-Key", "outbox-booking")
        .send(bookingInput)
    ).body.data;
    await f.http
      .post(`/v1/bookings/${b.id}/approve`)
      .set("Authorization", f.admin)
      .send({ version: 1 });
    const result = await processOutbox(
      f.domain,
      async () => {
        throw new Error("synthetic publish failure");
      },
      false,
    );
    expect(result[0].status).toBe("PENDING");
    expect(await f.store.get("bookings", b.id)).toMatchObject({
      status: "APPROVED",
    });
    f.advance(61000);
    expect(
      (await processOutbox(f.domain, async () => {}, false))[0].status,
    ).toBe("SENT");
  });
  it("NOT-02 mark-read is owner scoped, admin cannot read another person notification", async () => {
    const path = "/v1/notifications/notification-welcome/read";
    expect(
      (await f.http.patch(path).set("Authorization", f.other)).status,
    ).toBe(404);
    expect(
      (await f.http.patch(path).set("Authorization", f.admin)).status,
    ).toBe(404);
    expect(
      (await f.http.patch(path).set("Authorization", f.student)).body.data
        .readAt,
    ).toBeTruthy();
  });
});
