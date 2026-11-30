import { localContext } from "./local-context.js";
import { processOutbox } from "./domain/outbox.js";
const c = await localContext();
console.log(
  JSON.stringify(await processOutbox(c.domain, async () => {}, true)),
);
c.store.close();
