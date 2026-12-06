import { expect, test } from "@playwright/test";
import { westernOffLine, westernOnLine } from "../src/data/buddy-script";
import { buddyUiCopy } from "../src/data/ui";

// Easter egg «arthur»: sombrero de vaquero para Clawd y el carnet, y la página entera vira al Salvaje Oeste.
test.describe("Easter egg del Salvaje Oeste", () => {
  const type = async (page: import("@playwright/test").Page, word: string) => {
    for (const ch of word) await page.keyboard.press(ch);
  };

  test("escribir «arthur» activa el modo, Clawd y el carnet se ponen sombrero, y repetirlo lo apaga", async ({ page }) => {
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await expect(page.locator("html")).not.toHaveAttribute("data-egg", "western");

    await type(page, "arthur");
    await expect(page.locator("html")).toHaveAttribute("data-egg", "western");
    await expect(page.getByRole("region", { name: buddyUiCopy.messageAria })).toContainText(westernOnLine);

    // La paleta cambia: el fondo base deja de ser el negro neutro de marca.
    const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-ink").trim());
    expect(ink).toBe("#1d140d");

    // Clawd lleva el sombrero como fondo de su imagen; el carnet, el suyo en la esquina.
    const hats = await page.locator(".clawd-img").evaluateAll((els) => els.filter((e) => getComputedStyle(e).backgroundImage.includes("data:image/svg+xml")).length);
    expect(hats).toBeGreaterThan(0);
    await expect(page.locator(".idcard-cowboy")).toHaveCount(1);
    await expect(page.locator(".western-run")).toHaveCount(1);

    await type(page, "arthur");
    await expect(page.locator("html")).not.toHaveAttribute("data-egg", "western");
    await expect(page.locator(".idcard-cowboy")).toHaveCount(0);
    await expect(page.getByRole("region", { name: buddyUiCopy.messageAria })).toContainText(westernOffLine);
  });

  test("escribirlo dentro de un campo de formulario no lo activa", async ({ page }) => {
    await page.goto("./#contacto");
    const field = page.locator("#contacto input, #contacto textarea").first();
    await field.scrollIntoViewIfNeeded();
    await field.focus();
    await page.keyboard.type("arthur");
    await expect(page.locator("html")).not.toHaveAttribute("data-egg", "western");
  });

  test("con el modo activo no hay desborde horizontal en móvil", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await type(page, "arthur");
    await expect(page.locator("html")).toHaveAttribute("data-egg", "western");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBe(0);
  });

  test.describe("con movimiento reducido", () => {
    test.use({ reducedMotion: "reduce" });

    test("cambia la paleta pero la bola de heno no se anima", async ({ page }) => {
      await page.goto("./#sobre-mi");
      await expect(page.locator("#sobre-mi")).toBeInViewport();
      await type(page, "arthur");
      await expect(page.locator("html")).toHaveAttribute("data-egg", "western");
      await expect(page.locator(".western-run")).toBeHidden();
    });
  });
});
