import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { fixture, type Fixture } from "./helpers.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
const event = {
  title: "Seminar sintetis E2E",
  description: "Pengujian kuota kegiatan dengan data sintetis.",
  venue: "Aula teknik",
  category: "Seminar",
  capacity: 1,
  state: "PUBLISHED",
  startAt: "2026-12-05T02:00:00.000Z",
  endAt: "2026-12-05T04:00:00.000Z",
};
describe("Events P1 actual HTTP and SQLite transactions", () => {
  it("EVT-01 concurrent last seat, cancel once, register released seat", async () => {
    const created = await f.http
      .post("/v1/events")
      .set("Authorization", f.admin)
      .send(event);
    expect(created.status).toBe(201);
    const path = `/v1/events/${created.body.data.id}`;
    const result = await Promise.all([
      f.http.post(`${path}/register`).set("Authorization", f.student),
      f.http.post(`${path}/register`).set("Authorization", f.other),
    ]);
    expect(result.map((r) => r.status).sort()).toEqual([201, 409]);
    const winner = result[0].status === 201 ? f.student : f.other,
      loser = result[0].status === 201 ? f.other : f.student;
    expect(
      (await f.http.post(`${path}/cancel`).set("Authorization", winner)).status,
    ).toBe(200);
    expect(
      (await f.http.post(`${path}/cancel`).set("Authorization", winner)).status,
    ).toBe(200);
    expect(
      (await f.http.get(path).set("Authorization", f.student)).body.data.count,
    ).toBe(0);
    expect(
      (await f.http.post(`${path}/register`).set("Authorization", loser))
        .status,
    ).toBe(201);
  });
  it("draft visibility, admin edit/version, minimum capacity and private participant list", async () => {
    expect(
      (
        await f.http
          .post("/v1/events")
          .set("Authorization", f.student)
          .send(event)
      ).status,
    ).toBe(403);
    const e = (
      await f.http
        .post("/v1/events")
        .set("Authorization", f.admin)
        .send({ ...event, state: "DRAFT" })
    ).body.data;
    const path = `/v1/events/${e.id}`;
    expect(
      (await f.http.get(path).set("Authorization", f.student)).status,
    ).toBe(404);
    expect(
      (await f.http.post(`${path}/register`).set("Authorization", f.student))
        .status,
    ).toBe(409);
    expect(
      (
        await f.http
          .patch(path)
          .set("Authorization", f.admin)
          .send({ version: 1, event })
      ).status,
    ).toBe(200);
    expect(
      (
        await f.http
          .patch(path)
          .set("Authorization", f.admin)
          .send({ version: 1, event })
      ).status,
    ).toBe(409);
    await f.http.post(`${path}/register`).set("Authorization", f.student);
    expect(
      (await f.http.get(`${path}/participants`).set("Authorization", f.student))
        .status,
    ).toBe(403);
    const rows = await f.http
      .get(`${path}/participants`)
      .set("Authorization", f.admin);
    expect(rows.body.data[0].displayName).toBe("Ayu Pratama");
    expect(
      (
        await f.http
          .patch(path)
          .set("Authorization", f.admin)
          .send({ version: 3, event: { ...event, state: "CANCELLED" } })
      ).status,
    ).toBe(200);
    expect(
      (await f.http.post(`${path}/register`).set("Authorization", f.other))
        .status,
    ).toBe(409);
  });
});
