import { beforeEach, afterEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { fixture, type Fixture } from "./helpers.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
describe("private facilities attachments", () => {
  it("TKT-01 valid image uploaded, completed and private download authorized", async () => {
    const image = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#2563eb" },
    })
      .png()
      .toBuffer();
    const route = "/v1/tickets/ticket-seed-1/attachments";
    const p = await f.http
      .post(`${route}/presign`)
      .set("Authorization", f.student)
      .send({ mime: "image/png", size: image.length });
    expect(p.status).toBe(201);
    const a = p.body.data;
    expect(
      (
        await f.http
          .put(a.upload.url)
          .set("Authorization", f.student)
          .set("Content-Type", "image/png")
          .send(image)
      ).status,
    ).toBe(200);
    expect(
      (
        await f.http
          .post(`${route}/complete`)
          .set("Authorization", f.student)
          .send({ attachmentId: a.attachment.id })
      ).status,
    ).toBe(200);
    expect(
      (
        await f.http
          .get(`${route}/${a.attachment.id}`)
          .set("Authorization", f.student)
      ).status,
    ).toBe(200);
    expect(
      (
        await f.http
          .get(`${route}/${a.attachment.id}`)
          .set("Authorization", f.other)
      ).status,
    ).toBe(404);
    expect((await f.http.get(`${route}/${a.attachment.id}`)).status).toBe(401);
  });
  it("TKT-02 legal status/history; foreign and skipped transitions denied", async () => {
    const route = "/v1/tickets/ticket-seed-1/status";
    expect(
      (
        await f.http.patch(route).set("Authorization", f.student).send({
          version: 1,
          status: "IN_PROGRESS",
          reason: "Diperiksa petugas",
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await f.http
          .patch(route)
          .set("Authorization", f.admin)
          .send({ version: 1, status: "CLOSED", reason: "Lewati tahap" })
      ).status,
    ).toBe(409);
    for (const [i, status] of ["IN_PROGRESS", "RESOLVED", "CLOSED"].entries())
      expect(
        (
          await f.http
            .patch(route)
            .set("Authorization", f.admin)
            .send({
              version: i + 1,
              status,
              reason: "Diperiksa petugas sarana",
            })
        ).status,
      ).toBe(200);
    const detail = await f.http
      .get("/v1/tickets/ticket-seed-1")
      .set("Authorization", f.student);
    expect(detail.body.data.history).toHaveLength(3);
  });
  it("TKT-03 metadata, forged key, invalid bytes and oversized file rejected", async () => {
    const route = "/v1/tickets/ticket-seed-1/attachments";
    for (const body of [
      { mime: "image/svg+xml", size: 123 },
      { mime: "image/png", size: 5242881 },
      { mime: "image/png", size: 12, key: "../../etc/passwd" },
    ])
      expect(
        (
          await f.http
            .post(`${route}/presign`)
            .set("Authorization", f.student)
            .send(body)
        ).status,
      ).toBe(400);
    const p = (
      await f.http
        .post(`${route}/presign`)
        .set("Authorization", f.student)
        .send({ mime: "image/png", size: 9 })
    ).body.data;
    expect(
      (
        await f.http
          .put(p.upload.url)
          .set("Authorization", f.student)
          .set("Content-Type", "image/png")
          .send(Buffer.from("<script/>"))
      ).status,
    ).toBe(400);
  });
});
