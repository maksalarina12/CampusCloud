import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import type { User } from "@campuscloud/shared";
import { createApp } from "../src/app.js";
import { LocalBlobs } from "../src/adapters/blobs.js";
import { fixture } from "./helpers.js";

describe("AWS route boundary with a local SQLite fixture — no AWS calls", () => {
  it("never registers synthetic sign-in, simulator, worker or binary-upload routes", async () => {
    const f = await fixture();
    const logs = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      const user = await f.store.get<User>("users", "admin-sarah");
      if (!user) throw new Error("Missing synthetic admin fixture");
      const { app } = createApp({
        store: f.store,
        mode: "aws",
        tokens: f.tokens,
        blobs: new LocalBlobs(f.directory),
        cursorSecret: "synthetic-route-boundary-secret-32-bytes",
        origin: "https://campus.synthetic.invalid",
        resolveIdentity: async () => user,
        clock: f.clock,
      });
      await request(app).get("/v1/health").expect(200);
      await request(app)
        .post("/v1/local/auth")
        .send({ accountId: "admin-sarah" })
        .expect(401);
      for (const path of [
        "/v1/local/auth",
        "/v1/local/telemetry",
        "/v1/local/outbox/process",
      ]) {
        await request(app)
          .post(path)
          .set("Authorization", "Bearer synthetic-test-identity")
          .send({})
          .expect(404);
      }
      await request(app)
        .get("/v1/local/accounts")
        .set("Authorization", "Bearer synthetic-test-identity")
        .expect(404);
      await request(app)
        .put("/v1/tickets/synthetic/attachments/synthetic/content")
        .set("Authorization", "Bearer synthetic-test-identity")
        .set("Content-Type", "image/png")
        .send(Buffer.from("synthetic"))
        .expect(404);
      const system = await request(app)
        .get("/v1/admin/system")
        .set("Authorization", "Bearer synthetic-test-identity")
        .expect(200);
      expect(system.body.data.mode).toBe("aws");
      expect(system.body.data.services).toHaveLength(9);
      expect(
        system.body.data.services.every(
          (service: { status: string; verifiedAt: null }) =>
            service.status === "NOT_CONFIGURED" && service.verifiedAt === null,
        ),
      ).toBe(true);
    } finally {
      logs.mockRestore();
      f.close();
    }
  });
});
