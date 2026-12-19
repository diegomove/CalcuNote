import { defineConfig, devices } from "@playwright/test";

const enCI = !!process.env.CI;
// PORT permite lanzar los tests aunque el 3000 esté ocupado.
const puerto = Number(process.env.PORT ?? 3000);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // En la CI, un test.only olvidado hace fallar la ejecución.
  forbidOnly: enCI,
  retries: enCI ? 2 : 0,
  reporter: enCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Playwright arranca la app antes de los tests.
  // En la CI se prueba la versión compilada; en local, el servidor de desarrollo.
  webServer: {
    command: enCI
      ? `npm run build && npm run start -- -p ${puerto}`
      : `npm run dev -- -p ${puerto}`,
    url: `http://localhost:${puerto}`,
    reuseExistingServer: !enCI,
    timeout: 120_000,
  },
});
