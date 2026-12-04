import { defineConfig, devices } from "@playwright/test";

const previewUrl = `http://127.0.0.1:${process.env.KATHA_PREVIEW_PORT || 4173}/katha/`;

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  use: { baseURL: previewUrl, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: "node scripts/serve-export.mjs",
    url: previewUrl,
    reuseExistingServer: false,
  },
});
