// Deliberately never run by application startup or npm run build.
import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { Entity } from "@campuscloud/shared";
import { DynamoStore } from "../apps/api/src/aws/dynamo.js";
import type { Store, Write } from "../apps/api/src/repositories/store.js";
import { seed } from "../apps/api/src/seed.js";
if (
  process.env.CAMPUSCLOUD_MODE !== "aws" ||
  process.env.ALLOW_AWS_SEED !== "yes" ||
  !process.argv.includes("--confirm-synthetic-seed")
)
  throw new Error(
    "Cloud write gate: approved demo only. Set AWS mode + ALLOW_AWS_SEED=yes and pass --confirm-synthetic-seed after approval.",
  );
const stage = z
  .string()
  .regex(/^(demo|test)[a-z0-9-]*$/)
  .parse(process.env.STAGE);
const table = z
  .literal(`campuscloud-${stage}-data`)
  .parse(process.env.TABLE_NAME);
const index = process.argv.indexOf("--identity-map");
if (index < 0 || !process.argv[index + 1])
  throw new Error(
    "Pass --identity-map /private/path/mapping.json with five synthetic account IDs mapped to Cognito UUID subs.",
  );
const map = z
  .object({
    "student-ayu": z.uuid(),
    "student-rizki": z.uuid(),
    "lecturer-nadia": z.uuid(),
    "lecturer-bima": z.uuid(),
    "admin-sarah": z.uuid(),
  })
  .strict()
  .parse(JSON.parse(await readFile(process.argv[index + 1], "utf8")));
if (new Set(Object.values(map)).size !== 5)
  throw new Error(
    "Synthetic accounts must have distinct provisioned identities.",
  );
function replace(value: unknown): unknown {
  if (typeof value === "string") {
    for (const [from, to] of Object.entries(map))
      value = (value as string).split(from).join(to);
    return value;
  }
  if (Array.isArray(value)) return value.map(replace);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, replace(v)]),
    );
  return value;
}
const actual = new DynamoStore(table);
const mapped: Store = {
  get: <T extends Entity>(kind: string, id: string) =>
    actual.get<T>(kind, String(replace(id))),
  list: (kind, query) => actual.list(kind, query),
  transact: (writes, key) =>
    actual.transact(
      writes.map((w) => replace(w) as Write),
      key,
    ),
};
const result = await seed(mapped);
console.log(
  `Explicit synthetic demo seed finished: ${result.inserted} new records. Identity mappings and credentials are not logged. This does not verify cloud workflows.`,
);
