import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke tests run against a real Next server and the real AI provider, so they
 * are slow (each generation takes a few seconds). One worker keeps the local
 * gateway from being hammered and makes failures readable.
 *
 * PLAYWRIGHT_BASE_URL overrides the target (e.g. a preview deployment).
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 150_000,
  expect: { timeout: 90_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000/login",
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
