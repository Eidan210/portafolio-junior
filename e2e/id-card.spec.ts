import { expect, test } from "@playwright/test";
import { profile } from "../src/data/profile";
import { idCardCopy } from "../src/data/ui";

// El carnet de «Sobre mí»: foto y datos por delante, ficha técnica por detrás. Gira con un botón real
// (teclado y lectores de pantalla) o pulsando la tarjeta (comodidad con el ratón).
test.describe("Carnet de desarrollador", () => {
  // El carnet oscila sin parar y Playwright espera a que un elemento deje de moverse antes de pulsarlo. Con «reducir
  // movimiento» el balanceo se detiene (la regla global de globals.css) y el giro es instantáneo: se prueba la lógica.
  test.use({ reducedMotion: "reduce" });

  test("muestra la foto y el nombre, y gira para enseñar la ficha técnica", async ({ page }) => {
    await page.goto("./#sobre-mi");
    const card = page.locator(".idcard");
    await card.scrollIntoViewIfNeeded();

    const photo = card.getByRole("img", { name: idCardCopy.photoAlt });
    await expect(photo).toBeVisible();
    // La foto de verdad cargó (no un recuadro roto) y el nombre del perfil acompaña al retrato.
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(card.getByText(profile.name)).toBeVisible();

    const flip = card.getByRole("button", { name: idCardCopy.flipToBack });
    await expect(flip).toHaveAttribute("aria-pressed", "false");
    await expect(card.locator(".idcard-back")).toHaveAttribute("aria-hidden", "true");

    await flip.click();
    const back = card.getByRole("button", { name: idCardCopy.flipToFront });
    await expect(back).toHaveAttribute("aria-pressed", "true");
    await expect(card.locator(".idcard-front")).toHaveAttribute("aria-hidden", "true");
    await expect(card.locator(".idcard-back")).toHaveAttribute("aria-hidden", "false");
    await expect(card.getByRole("link", { name: idCardCopy.cv })).toBeVisible();
    await expect(card.getByRole("link", { name: idCardCopy.github })).toHaveAttribute("href", profile.github);

    await back.click();
    await expect(card.getByRole("button", { name: idCardCopy.flipToBack })).toHaveAttribute("aria-pressed", "false");
  });

  test("el botón de giro vive dentro de cada cara, así gira con la tarjeta y siempre queda dentro de ella", async ({ page }) => {
    await page.goto("./#sobre-mi");
    const card = page.locator(".idcard");
    await card.scrollIntoViewIfNeeded();
    // Un botón por cara (no uno fijo fuera del bloque 3D, que se quedaba quieto mientras la tarjeta giraba).
    await expect(card.locator(".idcard-front .idcard-flipbtn")).toHaveCount(1);
    await expect(card.locator(".idcard-back .idcard-flipbtn")).toHaveCount(1);
    await expect(card.locator(":scope > .idcard-flipbtn")).toHaveCount(0);

    const inside = async () => {
      const box = await card.boundingBox();
      const btn = await card.locator(".idcard-flipbtn:visible").first().boundingBox();
      expect(box && btn).toBeTruthy();
      expect(btn!.x).toBeGreaterThanOrEqual(box!.x);
      expect(btn!.x + btn!.width).toBeLessThanOrEqual(box!.x + box!.width);
      expect(btn!.y).toBeGreaterThanOrEqual(box!.y);
    };
    await inside();
    await card.getByRole("button", { name: idCardCopy.flipToBack }).click();
    await inside();
  });

  test("gira con el teclado y también al pulsar la tarjeta", async ({ page }) => {
    await page.goto("./#sobre-mi");
    const card = page.locator(".idcard");
    await card.scrollIntoViewIfNeeded();

    await card.getByRole("button", { name: idCardCopy.flipToBack }).focus();
    await page.keyboard.press("Enter");
    await expect(card).toHaveAttribute("data-flipped", "true");

    await card.locator(".idcard-sheet").click({ position: { x: 20, y: 20 } });
    await expect(card).toHaveAttribute("data-flipped", "false");
  });

  test("el reverso lleva los datos de la ficha del perfil", async ({ page }) => {
    await page.goto("./#sobre-mi");
    await page.locator(".idcard").getByRole("button", { name: idCardCopy.flipToBack }).click();
    const sheet = page.locator(".idcard-sheet");
    await expect(sheet.locator("dt")).toHaveCount(7);
    await expect(sheet).toContainText("4/4 al 100 %");
  });

  test("la página no se desborda en horizontal con el carnet y la trayectoria en columnas", async ({ page }) => {
    await page.goto("./#sobre-mi");
    await page.locator(".idcard").scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
