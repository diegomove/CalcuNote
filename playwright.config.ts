import { defineConfig, devices } from "@playwright/test";

const enCI = !!process.env.CI;
// Una clave de PostHog inventada, para probar el aviso de cookies: esos tests
// interceptan lo que saldría. La heredan los tests y la app que se arranca.
if (enCI) process.env.POSTHOG_KEY ??= "phc_prueba";
// PORT permite lanzar los tests aunque el 3000 esté ocupado.
const puerto = Number(process.env.PORT ?? 3000);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // En la CI, un test.only olvidado hace fallar la ejecución.
  forbidOnly: enCI,
  retries: enCI ? 2 : 0,
  reporter: enCI ? [["github"], ["html", { open: "never" }]] : "list",
  // Al crear el primer semestre se espera a Cloudflare (Turnstile): unos 2 s,
  // y más con varios tests a la vez. Los 5 s por defecto se quedan cortos.
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: "on-first-retry",
    // El aviso de cookies, ya respondido: solo cookies.spec.ts lo prueba.
    storageState: {
      cookies: [
        {
          name: "analitica",
          value: "no",
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: true,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
  },
  // Mobile first: cada test corre también en un móvil (Pixel 7: 412 px de ancho,
  // táctil). Usa Chromium, así que no hace falta instalar otro navegador.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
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
