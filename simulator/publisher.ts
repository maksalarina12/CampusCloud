import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import mqtt, { type MqttClient } from "mqtt";
import { z } from "zod";
import { telemetrySchema } from "@campuscloud/shared";
const config = z
  .object({
    mode: z.enum(["local", "mqtt"]).default("local"),
    pattern: z
      .enum(["normal", "hot", "no-motion", "invalid", "disconnect"])
      .default("normal"),
    count: z.coerce.number().int().min(1).max(100).default(10),
    interval: z.coerce.number().int().min(1).max(3600).default(60),
    device: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .default("esp32-1"),
    room: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/)
      .default("lab-iot"),
  })
  .strict();
const args: Record<string, string> = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const flag = process.argv[i];
  if (!flag.startsWith("--") || !process.argv[i + 1])
    throw new Error(
      "Use --mode local|mqtt --pattern normal|hot|no-motion|invalid|disconnect --count 1..100 --interval seconds --device ID --room ID",
    );
  args[flag.slice(2)] = process.argv[i + 1];
}
const c = config.parse(args);
if (c.mode === "mqtt" && process.env.ALLOW_AWS_MQTT !== "yes")
  throw new Error(
    "Real MQTT disabled. Requires approved deployment and ALLOW_AWS_MQTT=yes.",
  );
if (c.mode === "mqtt" && c.pattern === "invalid")
  throw new Error("Invalid payload pattern is local-only.");
const topic = `campuscloud/usk/${c.room}/telemetry`,
  controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());
let client: MqttClient | undefined,
  token = "";
const origin = process.env.LOCAL_API_URL ?? "http://127.0.0.1:4000/v1";
if (c.mode === "local") {
  const url = new URL(origin);
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.protocol !== "http:"
  )
    throw new Error("Local simulator accepts loopback HTTP only.");
  const response = await fetch(`${origin}/local/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accountId: "admin-sarah" }),
    signal: controller.signal,
  });
  if (!response.ok)
    throw new Error(
      "Local sign-in unavailable. Start npm run dev:api in local mode.",
    );
  token = (await response.json()).data.token;
} else {
  const endpoint = process.env.IOT_ENDPOINT;
  if (
    !endpoint ||
    !/^[a-z0-9-]+-ats\.iot\.[a-z0-9-]+\.amazonaws\.com$/.test(endpoint)
  )
    throw new Error("Valid IOT_ENDPOINT hostname required.");
  const files = ["IOT_CERT_PATH", "IOT_KEY_PATH", "IOT_CA_PATH"].map(
    (k) => process.env[k],
  );
  if (files.some((v) => !v))
    throw new Error(
      "Certificate, private key and root CA paths required via env; never paste key contents.",
    );
  const [cert, key, ca] = await Promise.all(files.map((p) => readFile(p!)));
  client = await mqtt.connectAsync(`mqtts://${endpoint}:8883`, {
    clientId: c.device,
    cert,
    key,
    ca,
    rejectUnauthorized: true,
    reconnectPeriod: 0,
    connectTimeout: 15000,
    clean: true,
    protocolVersion: 4,
  });
  client.on("error", () => {
    console.error("MQTT transport error; publisher stops.");
    controller.abort();
  });
}
console.log(
  `SYNTHETIC ${c.mode} publisher: ${c.pattern}, max ${c.count} samples, ${c.interval}s interval.`,
);
try {
  for (let i = 0; i < c.count && !controller.signal.aborted; i++) {
    if (c.pattern === "disconnect") {
      console.log(
        "No samples sent. Observe stale after 180s and offline after 600s.",
      );
      break;
    }
    const payload = {
      schemaVersion: 1,
      messageId: randomUUID(),
      deviceId: c.device,
      roomId: c.room,
      recordedAt: new Date().toISOString(),
      temperatureC:
        c.pattern === "hot"
          ? 32 + (i % 2)
          : c.pattern === "invalid"
            ? 99
            : 26 + (i % 5) * 0.2,
      humidityPct: 62 + (i % 4),
      motionDetected: c.pattern !== "no-motion",
      batteryPct: 90,
    };
    if (c.pattern !== "invalid") telemetrySchema.parse(payload);
    if (client)
      await client.publishAsync(topic, JSON.stringify(payload), { qos: 1 });
    else {
      const response = await fetch(`${origin}/local/telemetry`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ deviceId: c.device, topic, payload }),
        signal: controller.signal,
      });
      if (c.pattern === "invalid" ? response.status !== 400 : !response.ok)
        throw new Error(
          `Unexpected API result ${response.status}; check device mapping.`,
        );
      console.log(
        `${i + 1}/${c.count}: ${c.pattern === "invalid" ? "invalid rejected as expected" : "stored"} (HTTP ${response.status})`,
      );
    }
    if (i < c.count - 1 && !controller.signal.aborted)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, c.interval * 1000);
        function done() {
          clearTimeout(timer);
          controller.signal.removeEventListener("abort", done);
          resolve();
        }
        controller.signal.addEventListener("abort", done, { once: true });
      });
  }
} catch (e) {
  if (!controller.signal.aborted) throw e;
} finally {
  await client?.endAsync();
}
