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
