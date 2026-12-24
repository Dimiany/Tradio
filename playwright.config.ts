import { defineConfig } from "@playwright/test";
// Set PORT when another worktree already uses 4173.
const url = `http://127.0.0.1:${process.env.PORT ?? 4173}`;
export default defineConfig({
  testDir: "./tests",
  // Playwright empties its output folder; keep evidence in test-results/ safe.
  outputDir: "test-results/playwright",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: url,
    locale: "en-US",
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: { command: "node tests/serve.mjs", url },
});
