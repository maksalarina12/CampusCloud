import { build } from "esbuild";

// Include workspace TypeScript so deployment never imports source-only packages
// from node_modules. Native image processing remains a runtime dependency.
await build({
  entryPoints: ["apps/api/src/demo-handler.ts"],
  outfile: "api/index.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  external: ["sharp"],
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
});
console.log("Shared preview API bundled.");
