import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: ".", timeout: 240_000, workers: 1, reporter: "list", use: { channel: "chrome" } });
