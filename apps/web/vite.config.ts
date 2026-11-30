import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
export default defineConfig({
  root: resolve(import.meta.dirname),
  envDir: resolve(import.meta.dirname, "../.."),
  plugins: [react()],
  build: { outDir: "../../dist/web", emptyOutDir: true },
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { "/v1": process.env.API_PROXY ?? "http://127.0.0.1:4000" },
  },
  preview: { port: 4173, host: "127.0.0.1" },
});
