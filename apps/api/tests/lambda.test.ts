import { describe, it, expect } from "vitest";
import { z } from "zod";
import express from "express";
import { lambdaHttp } from "../src/aws/http.js";

describe("Lambda HTTP v2 transport locally — no AWS invocation", () => {
  it.each(["/v1/health", "/demo/v1/health"])(
    "routes %s and preserves gateway correlation without trusting supplied headers",
    async (rawPath) => {
      const app = express();
      app.get("/v1/health", (req, res) =>
        res.json({ id: req.get("x-campuscloud-request-id") }),
      );
      const handler = lambdaHttp(app, "demo");
      const result = z
        .object({ statusCode: z.number(), body: z.string() })
        .parse(
          await handler(
            {
              version: "2.0",
              rawPath,
              rawQueryString: "",
              headers: {
                "X-CampusCloud-Request-Id": "forged",
                host: "synthetic.invalid",
              },
              requestContext: {
                requestId: "gateway-request-id=",
                stage: "demo",
                http: {
                  method: "GET",
                  path: rawPath,
                  sourceIp: "127.0.0.1",
                  protocol: "HTTP/1.1",
                },
              },
              isBase64Encoded: false,
            },
            { getRemainingTimeInMillis: () => 20000 },
          ),
        );
      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toEqual({ id: "gateway-request-id=" });
    },
  );
});
