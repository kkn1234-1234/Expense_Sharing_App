import { defineConfig } from "@playwright/test";
export default defineConfig({
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:4173",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "node tests/server.js",
        url: "http://127.0.0.1:4173",
        timeout: 180000,
      },
});
