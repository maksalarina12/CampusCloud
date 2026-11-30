import { localContext } from "./local-context.js";
const c = await localContext();
c.store.close();
console.log("Local synthetic seed complete (existing records preserved).");
