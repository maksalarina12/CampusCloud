import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PostgresDemoStore } from "../apps/api/src/repositories/postgres-demo.js";
import { DemoBlobs } from "../apps/api/src/adapters/demo-blobs.js";
import { Domain } from "../apps/api/src/domain/context.js";
import { put } from "../apps/api/src/repositories/store.js";

const url = process.env.DATABASE_URL;
assert(
  url,
  "Run with an authorized preview DATABASE_URL loaded through an ignored environment file.",
);
const first = new PostgresDemoStore(url),
  second = new PostgresDemoStore(url);
await first.initialize();
const d = new Domain(first);
const prefix = `verification:${randomUUID()}`;
const ids = ["initial", "rollback", "lock", "page-1", "page-2"].map(
  (x) => `${prefix}:${x}`,
);
const kind = "previewVerification";
const checks: string[] = [];
try {
  const initial = d.base(kind, ids[0]);
  await first.transact([put(initial)]);
  assert.deepEqual(await second.get(kind, ids[0]), initial);
  checks.push("independent store instances read the same persisted record");
  await assert.rejects(
    first.transact([put(d.base(kind, ids[1])), put(initial)]),
  );
  assert.equal(await second.get(kind, ids[1]), undefined);
  checks.push("multi-write conflict rolls back all earlier writes");
  const concurrent = await Promise.allSettled([
    first.transact([put(d.base(kind, ids[2]))]),
    second.transact([put(d.base(kind, ids[2]))]),
  ]);
  assert.equal(concurrent.filter((x) => x.status === "fulfilled").length, 1);
  checks.push("concurrent absent-only writes have exactly one winner");
  const updated = d.update(initial, {});
  await second.transact([put(updated, 1)]);
  await assert.rejects(first.transact([put(d.update(initial, {}), 1)]));
  assert.equal((await first.get(kind, ids[0]))?.version, 2);
  checks.push("stale version cannot overwrite another instance's update");
  await first.transact(
    ids
      .slice(3)
      .map((id, i) =>
        put({
          ...d.base(kind, id),
          scope1: prefix,
          sort1: `2026-12-0${i + 1}`,
          scope2: `${prefix}:alternate`,
          sort2: `2026-12-0${i + 1}`,
        }),
      ),
  );
  const page = await second.list(kind, { scope: prefix, limit: 1 });
  assert.equal(page.items[0].id, ids[4]);
  assert(page.cursor);
  const next = await first.list(kind, {
    scope: prefix,
    after: page.cursor,
    limit: 1,
  });
  assert.equal(next.items[0].id, ids[3]);
  assert.equal(
    (await second.list(kind, { scope: `${prefix}:alternate`, index: 2 })).items
      .length,
    2,
  );
  checks.push(
    "scope indexes and descending keyset pagination preserve the store contract",
  );
  const blobs = new DemoBlobs(first),
    otherBlobs = new DemoBlobs(second);
  const bytes = Buffer.from("synthetic-byte-roundtrip");
  await blobs.put(prefix, bytes);
  assert.deepEqual(await otherBlobs.get(prefix), bytes);
  await assert.rejects(
    blobs.put(`${prefix}:too-large`, Buffer.alloc(2 * 1024 * 1024 + 1)),
  );
  checks.push(
    "attachments persist across instances and enforce the 2 MiB file bound",
  );
  console.log(
    JSON.stringify(
      { status: "PASS", checkedAt: new Date().toISOString(), checks },
      null,
      2,
    ),
  );
} finally {
  for (const id of ids)
    await first.sql`DELETE FROM campuscloud_demo_records WHERE kind=${kind} AND id=${id}`;
  for (const key of [prefix, `${prefix}:too-large`])
    await first.sql`DELETE FROM campuscloud_demo_blobs WHERE key=${key}`;
}
