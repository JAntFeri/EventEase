// Konfiguracija za meritve kakovosti (naloga 8): tests/e2e/kakovost/.
import base from "./playwright.config.js";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  ...base,
  testDir: "./kakovost",
  reporter: [["list"]],
  timeout: 120_000,
});
