import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["apps/api/tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 15000,
  },
});
