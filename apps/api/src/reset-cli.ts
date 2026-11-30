import { rm } from "node:fs/promises";
import { resolve } from "node:path";
if (
  (process.env.CAMPUSCLOUD_MODE ?? "local") !== "local" ||
  process.env.LOCAL_DATA_DIR ||
  !process.argv.includes("--confirm-local-reset")
)
  throw new Error(
    "Only default .local synthetic data can be reset. Run npm run reset:local -- --confirm-local-reset",
  );
await rm(resolve(".local"), { recursive: true, force: true });
const { localContext } = await import("./local-context.js");
const c = await localContext();
c.store.close();
console.log("Default .local synthetic data reset. AWS is never targeted.");
