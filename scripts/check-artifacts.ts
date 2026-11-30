import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

// Public, intentionally non-routable build config. This check never invokes AWS.
const child = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--config",
    "apps/web/vite.config.ts",
    "--outDir",
    "../../dist/web-aws",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_CAMPUSCLOUD_MODE: "aws",
      VITE_API_URL: "https://api.synthetic.invalid/demo/v1",
      VITE_COGNITO_DOMAIN: "https://login.synthetic.invalid",
      VITE_COGNITO_CLIENT_ID: "synthetic-public-client",
      VITE_AUTH_REDIRECT_URI: "https://campus.synthetic.invalid/auth/callback",
    },
  },
);
await new Promise<void>((accept, reject) => {
  child.once("error", reject);
  child.once("exit", (code) =>
    code === 0
      ? accept()
      : reject(new Error("AWS-mode frontend build failed.")),
  );
});
const files = await readdir("dist/web-aws/assets");
const text = (
  await Promise.all(
    files
      .filter((file) => /\.(js|css)$/.test(file))
      .map((file) => readFile(join("dist/web-aws/assets", file), "utf8")),
  )
).join("\n");
for (const needle of [
  "/local/auth",
  "/local/accounts",
  "/local/telemetry",
  "/local/outbox/process",
  "student-ayu",
  "admin-sarah",
  "local-login",
]) {
  assert(
    !text.includes(needle),
    `AWS build contains forbidden local demo marker: ${needle}`,
  );
}
assert(
  !files.some((file) => file.startsWith("local-login")),
  "Local sign-in chunk must be absent.",
);
console.log(
  "PASS: AWS frontend omits local identity selector and simulator/outbox endpoints.",
);

const packageRoot = resolve("dist/lambda");
const requireLambda = createRequire(
  pathToFileURL(join(packageRoot, "package.json")),
);
const sharp = requireLambda("sharp") as typeof import("sharp").default;
const image = await sharp({
  create: { width: 1, height: 1, channels: 3, background: "#ffffff" },
})
  .png()
  .toBuffer();
assert.equal((await sharp(image).metadata()).format, "png");
for (const name of ["lambda", "iot-handler", "outbox-handler"]) {
  const module = await import(
    pathToFileURL(join(packageRoot, `${name}.js`)).href
  );
  assert.equal(typeof module.handler, "function");
}
console.log(
  `PASS: three Lambda handler exports import and packaged Sharp decodes on ${process.platform}/${process.arch}; no handler invoked.`,
);
console.log(
  "This host import is not an Amazon Linux runtime or deployed AWS test. Rebuild for the approved Lambda platform.",
);
