import { expect, test } from "@playwright/test";

test("el portafolio carga sin errores y muestra sus secciones", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./#proyectos");
  for (const id of ["inicio", "sobre-mi", "stack", "proyectos", "contacto"]) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
  await expect(page.locator("#proyectos")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Buddy lleva el gorro de Navidad como capa detrás de Clawd", async ({ page }) => {
  // Reloj en noviembre: el gorro y el atributo de temporada solo existen dentro de la temporada.
  await page.clock.setFixedTime(new Date(2026, 10, 27, 12));
  await page.goto("./");
  await expect(page.locator("img.clawd-img").first()).toHaveCSS("background-image", /santa-hat\.png/);
  await expect(page.locator("html")).toHaveAttribute("data-season", "xmas");
});
