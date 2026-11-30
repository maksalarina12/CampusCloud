import { awsContext } from "./context.js";
import { Domain } from "../domain/context.js";
import { processOutbox } from "../domain/outbox.js";
export async function handler() {
  const c = await awsContext();
  return processOutbox(new Domain(c.store), c.send, false);
}
