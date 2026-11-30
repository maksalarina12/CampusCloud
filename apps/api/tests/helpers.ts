import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { SqliteStore } from "../src/repositories/sqlite.js";
import { SignedTokens } from "../src/auth/tokens.js";
import { LocalBlobs } from "../src/adapters/blobs.js";
import { seed } from "../src/seed.js";
import { createApp } from "../src/app.js";
import { ensure } from "../src/domain/errors.js";
import type { User } from "@campuscloud/shared";
export async function fixture() {
  const directory = mkdtempSync(join(tmpdir(), "campuscloud-test-"));
  let now = Date.parse("2026-12-01T02:00:00.000Z");
  const clock = () => now;
  const path = join(directory, "test.sqlite");
  const store = new SqliteStore(path);
  await seed(store, clock);
  const tokens = new SignedTokens(
    "test-only-signing-secret-with-at-least-32-bytes",
    clock,
  );
  const result = createApp({
    store,
    mode: "local",
    tokens,
    clock,
    cursorSecret: "test-cursor-secret-32-characters-long",
    blobs: new LocalBlobs(join(directory, "files")),
    origin: "http://127.0.0.1:5173",
    resolveIdentity: async (token) => {
      const claims = await tokens.verify(token, "local-identity");
      const user = await store.get<User>("users", claims.sub ?? "");
      ensure(
        user && user.role === claims.role,
        401,
        "INVALID_TOKEN",
        "Invalid",
      );
      return user;
    },
  });
  async function auth(accountId: string) {
    const r = await request(result.app)
      .post("/v1/local/auth")
      .send({ accountId });
    return `Bearer ${r.body.data.token}`;
  }
  const student = await auth("student-ayu"),
    other = await auth("student-rizki"),
    lecturer = await auth("lecturer-nadia"),
    otherLecturer = await auth("lecturer-bima"),
    admin = await auth("admin-sarah");
  return {
    ...result,
    tokens,
    directory,
    path,
    store,
    clock,
    setTime: (value: number) => {
      now = value;
    },
    advance: (ms: number) => {
      now += ms;
    },
    student,
    other,
    lecturer,
    otherLecturer,
    admin,
    http: request(result.app),
    close: () => {
      store.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
export type Fixture = Awaited<ReturnType<typeof fixture>>;
export const bookingInput = {
  roomId: "lab-iot",
  startAt: "2026-12-04T03:00:00.000Z",
  endAt: "2026-12-04T04:00:00.000Z",
  purpose: "Praktikum pengujian transaksi",
  count: 10,
};
