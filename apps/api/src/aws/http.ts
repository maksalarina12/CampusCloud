import serverless from "serverless-http";
import type { Application } from "express";
import { z } from "zod";
const httpEvent = z
  .object({
    version: z.literal("2.0"),
    rawPath: z.string(),
    headers: z.record(z.string(), z.string()).optional(),
    requestContext: z
      .object({ requestId: z.string().optional() })
      .passthrough(),
  })
  .passthrough();

/** HTTP API v2 adapter. The gateway context supplies the correlation ID. */
export function lambdaHttp(app: Application, stage: string) {
  const proxy = serverless(app, { binary: ["image/png", "image/jpeg"] });
  const handler: ReturnType<typeof serverless> = async (event, context) => {
    const input = httpEvent.parse(event);
    const rawPath = input.rawPath;
    const requestId = input.requestContext.requestId;
    const headers = Object.fromEntries(
      Object.entries(input.headers ?? {}).filter(
        ([key]) => key.toLowerCase() !== "x-campuscloud-request-id",
      ),
    );
    if (
      typeof requestId === "string" &&
      /^[A-Za-z0-9_=.-]{1,100}$/.test(requestId)
    )
      headers["x-campuscloud-request-id"] = requestId;
    return proxy(
      {
        ...input,
        headers,
        ...(rawPath.startsWith(`/${stage}/`)
          ? { rawPath: rawPath.slice(stage.length + 1) }
          : {}),
      },
      context,
    );
  };
  return handler;
}
