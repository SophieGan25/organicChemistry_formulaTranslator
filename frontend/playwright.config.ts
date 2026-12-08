import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against the production build (`npm run build` first), served by `vite preview`,
// so they check the same files that are published.
const PORT = 4173;

export default defineConfig({
  testDir: "e2e",
  // RDKit and the Surge worker load WebAssembly; the first result can take a few seconds
  timeout: 60_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
