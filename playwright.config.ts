import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de extremo a extremo contra el build de producción (puerto 3200, base de prueba nueva).
 * Un solo worker: los escenarios comparten la base sembrada y algunos dependen del orden.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: "http://localhost:3200",
    locale: "es-EC",
    timezoneId: "America/Guayaquil",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] }, grepInvert: /@movil/ },
    { name: "movil", use: { ...devices["Pixel 7"] }, grep: /@movil/ },
  ],
  webServer: {
    command: "node scripts/e2e-servidor.mjs",
    url: "http://localhost:3200",
    timeout: 400_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
