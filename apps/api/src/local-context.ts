import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import type { User } from "@campuscloud/shared";
import { SqliteStore } from "./repositories/sqlite.js";
import { SignedTokens } from "./auth/tokens.js";
import { LocalBlobs } from "./adapters/blobs.js";
import { ensure } from "./domain/errors.js";
import { seed } from "./seed.js";
import { createApp } from "./app.js";

export async function localContext(
  root = process.env.LOCAL_DATA_DIR ?? ".local",
) {
  ensure(
    (process.env.CAMPUSCLOUD_MODE ?? "local") === "local",
    500,
    "MODE_ERROR",
    "Use Lambda cloud entrypoint for AWS mode; local auth must never be used in AWS.",
  );
  const dir = resolve(root);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const keyPath = resolve(dir, "signing-secret");
  if (!existsSync(keyPath))
    writeFileSync(keyPath, randomBytes(48).toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
  const secret = readFileSync(keyPath, "utf8");
  const store = new SqliteStore(resolve(dir, "campuscloud.sqlite"));
  await seed(store);
  const tokens = new SignedTokens(secret);
  const context = createApp({
    store,
    mode: "local",
    tokens,
    cursorSecret: secret,
    blobs: new LocalBlobs(resolve(dir, "attachments")),
    origin: process.env.WEB_ORIGIN ?? "http://127.0.0.1:5173",
    resolveIdentity: async (token) => {
      const claims = await tokens.verify(token, "local-identity");
      ensure(
        typeof claims.sub === "string",
        401,
        "TOKEN_INVALID",
        "Token tidak valid.",
      );
      const user = await store.get<User>("users", claims.sub);
      ensure(
        user && user.role === claims.role,
        401,
        "TOKEN_INVALID",
        "Identitas tidak valid.",
      );
      return user;
    },
  });
  return { ...context, store };
}
