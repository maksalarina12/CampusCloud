import { build } from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
const entries = [
  "apps/api/src/local.ts",
  ...["lambda", "iot-handler", "outbox-handler"]
    .filter((n) => existsSync(`apps/api/src/aws/${n}.ts`))
    .map((n) => `apps/api/src/aws/${n}.ts`),
];
await build({
  entryPoints: entries,
  outdir: "dist/api",
  outbase: "apps/api/src",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  external: ["sharp"],
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  sourcemap: false,
});
if (existsSync("dist/api/aws")) {
  await mkdir("dist/lambda", { recursive: true });
  await cp("dist/api/aws", "dist/lambda", { recursive: true });
  const manifest = JSON.parse(await readFile("package.json", "utf8"));
  await writeFile(
    "dist/lambda/package.json",
    JSON.stringify({
      name: "campuscloud-lambda",
      version: manifest.version,
      type: "module",
      dependencies: { sharp: manifest.dependencies.sharp },
    }),
  );
  for (const name of ["sharp", "@img", "detect-libc", "semver"])
    if (existsSync(`node_modules/${name}`))
      await cp(`node_modules/${name}`, `dist/lambda/node_modules/${name}`, {
        recursive: true,
      });
}
console.log("API bundles built. No deployment performed.");
