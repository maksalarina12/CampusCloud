import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { fixture, type Fixture } from "./helpers.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
async function session(courseId = "course-iot") {
  return f.http
    .post("/v1/attendance/sessions")
    .set("Authorization", f.lecturer)
    .send({ courseId, durationMinutes: 15 });
}
describe("QR attendance", () => {
  it("ATT-01/02 lecturer session + enrolled check-in + duplicate", async () => {
    const s = await session();
    expect(s.status).toBe(201);
    const check = () =>
      f.http
        .post("/v1/attendance/check-in")
        .set("Authorization", f.student)
        .send({ token: s.body.data.token });
    expect((await check()).status).toBe(201);
    expect((await check()).status).toBe(409);
    expect(
      (await f.http.get("/v1/attendance/me").set("Authorization", f.student))
        .body.data,
    ).toHaveLength(1);
  });
  it("ATT-03 forged, expired, rotated tokens rejected", async () => {
    const s = (await session()).body.data;
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.student)
          .send({ token: s.token + "x" })
      ).status,
    ).toBe(401);
    await f.http
      .post(`/v1/attendance/sessions/${s.session.id}/token`)
      .set("Authorization", f.lecturer);
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.student)
          .send({ token: s.token })
      ).status,
    ).toBe(401);
    const latest = (
      await f.http
        .post(`/v1/attendance/sessions/${s.session.id}/token`)
        .set("Authorization", f.lecturer)
    ).body.data;
    f.advance(61000);
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.student)
          .send({ token: latest.token })
      ).status,
    ).toBe(401);
  });
  it("closed session, wrong actor and unenrolled user rejected", async () => {
    const s = (await session()).body.data;
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.lecturer)
          .send({ token: s.token })
      ).status,
    ).toBe(403);
    await f.http
      .post(`/v1/attendance/sessions/${s.session.id}/close`)
      .set("Authorization", f.lecturer);
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.student)
          .send({ token: s.token })
      ).status,
    ).toBe(409);
    const network = (
      await f.http
        .post("/v1/attendance/sessions")
        .set("Authorization", f.otherLecturer)
        .send({ courseId: "course-network" })
    ).body.data;
    expect(
      (
        await f.http
          .post("/v1/attendance/check-in")
          .set("Authorization", f.student)
          .send({ token: network.token })
      ).status,
    ).toBe(403);
  });
  it("ATT-04 wrong lecturer create/roster denied; correction requires audited reason", async () => {
    expect((await session("course-network")).status).toBe(403);
    const s = (await session()).body.data.session;
    expect(
      (
        await f.http
          .get(`/v1/attendance/sessions/${s.id}/roster`)
          .set("Authorization", f.otherLecturer)
      ).status,
    ).toBe(403);
    const route = `/v1/attendance/sessions/${s.id}/records/student-ayu`;
    expect(
      (
        await f.http
          .patch(route)
          .set("Authorization", f.lecturer)
          .send({ status: "EXCUSED", reason: "" })
      ).status,
    ).toBe(400);
    expect(
      (
        await f.http
          .patch(route)
          .set("Authorization", f.lecturer)
          .send({ status: "EXCUSED", reason: "Izin kegiatan akademik" })
      ).status,
    ).toBe(200);
    expect((await f.store.list("audit")).items.some((x) => "reason" in x)).toBe(
      true,
    );
  });
});
