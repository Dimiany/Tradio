import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:4173",
    locale: "en-US",
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: { command: "node tests/serve.mjs", url: "http://127.0.0.1:4173" },
});
