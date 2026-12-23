import { expect, test } from "@playwright/test";

// La portada 3D del sitio, con WebGL por software. Va en el proyecto «escena», que corre estas pruebas de una en una.
test("la escena 3D de la portada arranca sin errores", async ({ page }) => {
  test.slow();
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.goto("../?3d=1");
  await expect(page.locator("#inicio")).toHaveAttribute("data-lista", "", { timeout: 90_000 });
  await expect(page.locator("html")).not.toHaveClass(/sin3d/);
  expect(fallos).toEqual([]);
});

test("la sala de proyectos se monta en 3D sin errores", async ({ page }) => {
  test.setTimeout(240_000);
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.goto("../?3d=1#proyectos");
  await expect(page.locator("#proyectos")).toHaveAttribute("data-lista", "", { timeout: 180_000 });
  await expect(page.locator("#proyectos")).not.toHaveAttribute("data-plana", "");
  expect(fallos).toEqual([]);
});
