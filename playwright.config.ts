/**
 * Pruebas E2E sobre el build de producción (`vite preview`) con el Chrome
 * instalado (`channel: "chrome"`): ni en local ni en CI hace falta descargar
 * navegadores. Escritorio y móvil, con animaciones completas (el sitio respeta
 * "reducir movimiento" del sistema y eso desactivaría lo que se prueba).
 */
import { defineConfig, devices } from "@playwright/test";

// Distinto del 4173 de `npm run preview`, para no chocar con una vista previa abierta.
const PORT = 4174;
const SCENE = /(scene|sitio\/escena)\.spec\.ts$/;
// Las del sitio (index.html) van en e2e/sitio; las demás prueban la versión anterior, que se publica en clasico/.
const SITIO = /sitio\//;
const RAIZ = `http://localhost:${PORT}/`;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `${RAIZ}clasico/`,
    channel: "chrome",
    // El sitio elige idioma por el navegador: los tests van en español salvo que pidan ?lang=en.
    locale: "es-CO",
    reducedMotion: "no-preference",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "sitio-escritorio", testMatch: SITIO, testIgnore: SCENE, use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 }, baseURL: RAIZ } },
    { name: "sitio-movil", testMatch: SITIO, testIgnore: SCENE, use: { ...devices["Pixel 7"], channel: "chrome", baseURL: RAIZ } },
    { name: "escritorio", testIgnore: [SCENE, SITIO], use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "movil", testIgnore: [SCENE, SITIO], use: { ...devices["Pixel 7"], channel: "chrome" } },
    // La escena 3D con WebGL por software (SwiftShader): sus pruebas de escritorio y de teléfono van en un solo worker, una
    // detrás de otra, para que nunca haya dos Chrome renderizando por CPU a la vez (ver e2e/scene.spec.ts).
    { name: "escena", testMatch: SCENE, workers: 1, use: { channel: "chrome" } },
  ],
});
