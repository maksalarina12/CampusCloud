import { randomBytes } from "node:crypto";
import type { User } from "@campuscloud/shared";
import { PostgresDemoStore } from "./repositories/postgres-demo.js";
import { DemoBlobs } from "./adapters/demo-blobs.js";
import { SignedTokens } from "./auth/tokens.js";
import { ensure } from "./domain/errors.js";
import { seed } from "./seed.js";
import { createApp } from "./app.js";

// Explicit opt-in: public synthetic identities must never be used by AWS mode.
export async function demoContext() {
  ensure(
    process.env.CAMPUSCLOUD_MODE === "shared-demo",
    500,
    "MODE_ERROR",
    "Shared demo mode must be explicitly enabled.",
  );
  const url = process.env.DATABASE_URL;
  ensure(url, 503, "DATABASE_CONFIG", "Database preview belum terhubung.");
  const store = new PostgresDemoStore(url);
  await store.initialize();
  const secret = await store.setting(
    "signing-secret",
    randomBytes(48).toString("hex"),
  );
  const seeded = await store.setting("seed-state", "pending");
  if (seeded !== "ready") {
    // Seed is insert-only. Concurrent first invocations may race on one insert;
    // retrying fills only missing entities and never resets existing demo data.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await seed(store);
        break;
      } catch (error) {
        if (
          attempt === 2 ||
          !(error instanceof Error) ||
          !("status" in error) ||
          error.status !== 409
        )
          throw error;
      }
    }
    await store.sql`UPDATE campuscloud_demo_settings SET value='ready' WHERE key='seed-state'`;
  }
  const tokens = new SignedTokens(secret);
  const result = createApp({
    store,
    mode: "local",
    publicDemo: true,
    stage: "shared-demo",
    tokens,
    blobs: new DemoBlobs(store),
    cursorSecret: secret,
    origin:
      process.env.WEB_ORIGIN ?? "https://campuscloud-web-20261130.vercel.app",
    additionalOrigins: process.env.VERCEL_URL
      ? [`https://${process.env.VERCEL_URL}`]
      : [],
    resolveIdentity: async (token) => {
      const claims = await tokens.verify(token, "local-identity");
      ensure(
        typeof claims.sub === "string",
        401,
        "TOKEN_INVALID",
        "Sesi demo tidak valid.",
      );
      const user = await store.get<User>("users", claims.sub);
      ensure(
        user && user.role === claims.role,
        401,
        "TOKEN_INVALID",
        "Identitas demo tidak valid.",
      );
      return user;
    },
  });
  return { ...result, store };
}
