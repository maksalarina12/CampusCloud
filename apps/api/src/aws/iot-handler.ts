import { z } from "zod";
import { Domain } from "../domain/context.js";
import { TelemetryService } from "../domain/telemetry.js";
import { DynamoStore } from "./dynamo.js";
const schema = z
  .object({
    sourceTopic: z.string().max(300),
    sourceClientId: z.string().max(100),
    payload: z.unknown(),
  })
  .strict();
let service: TelemetryService | undefined;
export async function handler(input: unknown) {
  if (!service) {
    if (process.env.CAMPUSCLOUD_MODE !== "aws" || !process.env.TABLE_NAME)
      throw new Error("AWS IoT config missing; no local fallback");
    service = new TelemetryService(
      new Domain(new DynamoStore(process.env.TABLE_NAME)),
    );
  }
  const e = schema.parse(input);
  // Rule supplies clientid() and topic(); payload cannot override source identity.
  await service.ingest(e.payload, {
    deviceId: e.sourceClientId,
    topic: e.sourceTopic,
  });
  return { accepted: true };
}
