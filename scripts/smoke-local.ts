import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { once } from "node:events";
import assert from "node:assert/strict";
import { join } from "node:path";

await mkdir("/tmp/opencode", { recursive: true });
const directory = await mkdtemp("/tmp/opencode/campuscloud-smoke-");
const port = 4102,
  origin = `http://127.0.0.1:${port}/v1`;
const env = {
  ...process.env,
  CAMPUSCLOUD_MODE: "local",
  LOCAL_DATA_DIR: directory,
  PORT: String(port),
  WEB_ORIGIN: "http://127.0.0.1:5173",
  LOCAL_API_URL: origin,
};
let server: ChildProcess | undefined;
async function start() {
  server = spawn(process.execPath, ["dist/api/local.js"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const child = server;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => finish(new Error("Local API startup exceeded 15s")),
      15000,
    );
    const exit = () =>
      finish(
        new Error("Local API failed to bind; ensure port 4102 is unused."),
      );
    function finish(error?: Error) {
      clearTimeout(timer);
      child.removeListener("exit", exit);
      if (error) reject(error);
      else resolve();
    }
    child.once("exit", exit);
    child.once("error", (error) => finish(error));
    child.stdout?.on("data", (chunk) => {
      if (String(chunk).includes("CampusCloud LOCAL API")) finish();
    });
  });
}
async function stop() {
  const child = server;
  server = undefined;
  if (!child || child.exitCode !== null) return;
  const closed = once(child, "exit");
  const timer = setTimeout(() => child.kill("SIGKILL"), 10000);
  child.kill("SIGTERM");
  await closed;
  clearTimeout(timer);
}
async function call(path: string, token = "", body?: unknown) {
  const response = await fetch(`${origin}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(path === "/bookings"
        ? { "Idempotency-Key": "local-restart-smoke" }
        : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });
  assert(response.ok, `Unexpected ${path} HTTP ${response.status}`);
  return (await response.json()).data;
}
async function command(args: string[]) {
  const child = spawn(process.execPath, ["--import", "tsx", ...args], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += String(chunk);
  });
  const timer = setTimeout(() => child.kill("SIGKILL"), 20000);
  const [code] = await once(child, "exit");
  clearTimeout(timer);
  assert.equal(code, 0, `Local command failed: ${args[0]}`);
  return output;
}
try {
  await start();
  const { token } = await call("/local/auth", "", { accountId: "student-ayu" });
  const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const booking = await call("/bookings", token, {
    roomId: "lab-iot",
    startAt: `${day}T02:00:00.000Z`,
    endAt: `${day}T03:00:00.000Z`,
    purpose: "Uji persistensi restart proses sintetis",
    count: 5,
  });
  await stop();
  await start();
  assert.equal(
    (await call(`/bookings/${booking.id}`, token)).status,
    "PENDING",
  );
  console.log(
    "PASS: production API process restart preserves booking and signing key.",
  );
  const admin = await call("/local/auth", "", { accountId: "admin-sarah" });
  await call(`/bookings/${booking.id}/approve`, admin.token, { version: 1 });
  for (const pattern of [
    "normal",
    "hot",
    "no-motion",
    "invalid",
    "disconnect",
  ]) {
    const output = await command([
      "simulator/publisher.ts",
      "--pattern",
      pattern,
      "--count",
      pattern === "hot" ? "2" : "1",
      "--interval",
      "1",
    ]);
    assert(
      output.includes(
        pattern === "invalid"
          ? "invalid rejected as expected"
          : pattern === "disconnect"
            ? "No samples sent"
            : "stored",
      ),
    );
    console.log(`PASS: bounded local simulator ${pattern}.`);
  }
  const outbox = await command(["apps/api/src/outbox-cli.ts"]);
  assert(outbox.includes("SIMULATED") || outbox.includes("Local outbox"));
  console.log("PASS: local outbox executes without sending email.");
} finally {
  await stop();
  await rm(join(directory), { recursive: true, force: true });
}
