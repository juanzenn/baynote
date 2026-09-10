import { defineConfig, devices } from "@playwright/test";

/**
 * E2E against a real Next.js + Supabase stack.
 * Set PLAYWRIGHT_BASE_URL (default http://127.0.0.1:3000).
 * Auth: either E2E_EMAIL + E2E_PASSWORD (existing user) or leave unset
 * to sign up a unique address each run (requires email confirm disabled).
 *
 * Never put SUPABASE_SERVICE_ROLE_KEY in the browser or Playwright config
 * that ships to CI clients — seed uses it only in node scripts.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "on-first-retry",
    locale: "es-VE",
    ...devices["Desktop Chrome"],
  },
  webServer: process.env.PLAYWRIGHT_SKIP_WEBSERVER
    ? undefined
    : {
        command: "npm run dev",
        url: "http://127.0.0.1:3000",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
