import { defineConfig } from "@playwright/test";
const dataDir = `/tmp/opencode/campuscloud-e2e-${Date.now()}`;
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:5199",
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 1000 },
  },
  webServer: [
    {
      command: "npm run dev:api",
      url: "http://127.0.0.1:4101/v1/health",
      reuseExistingServer: false,
      env: {
        PORT: "4101",
        WEB_ORIGIN: "http://127.0.0.1:5199",
        LOCAL_DATA_DIR: dataDir,
        CAMPUSCLOUD_MODE: "local",
      },
    },
    {
      command: "npm run dev:web",
      url: "http://127.0.0.1:5199",
      reuseExistingServer: false,
      env: {
        WEB_PORT: "5199",
        API_PROXY: "http://127.0.0.1:4101",
        VITE_CAMPUSCLOUD_MODE: "local",
      },
    },
  ],
});
