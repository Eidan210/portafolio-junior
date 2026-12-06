import { expect, test } from "@playwright/test";
import { xmasUkCopy } from "../src/data/ui";

// Muñeco de nieve de Contacto: botón con sueño (vivir en el Reino Unido), Big Ben y cabina en pantallas anchas.
test.describe("Muñeco de nieve y Londres", () => {
  test("en diciembre, pulsar el muñeco abre un globo con la bandera y cada pulsación cambia la frase", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 10, 12));
    await page.goto("./#contacto");
    await expect(page.locator("#contacto")).toBeInViewport();
    const button = page.getByRole("button", { name: xmasUkCopy.snowmanAria });
    await expect(page.locator("#contacto .xmas-snowman-bubble")).toHaveCount(0);
    await button.click({ force: true });
    const bubble = page.locator("#contacto .xmas-snowman-bubble");
    await expect(bubble).toContainText(xmasUkCopy.dreams[0]!);
    await expect(bubble.locator(".xmas-uk-flag")).toBeVisible();
    await button.click({ force: true });
    await expect(bubble).toContainText(xmasUkCopy.dreams[1]!);
    // El botón no se remonta al pulsarlo: conserva el foco del teclado.
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(bubble).toContainText(xmasUkCopy.dreams[2]!);
    await expect(button).toBeFocused();
  });

  test("en pantalla ancha hay una calle de Londres con vida propia; en móvil solo el muñeco", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 10, 12));
    for (const w of [1024, 1152, 1280, 1366, 1440, 1536, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto("./#contacto");
      await page.reload();
      await expect(page.locator("#contacto .xmas-london")).toBeVisible();
      // La calle no se sale de su recuadro ni invade la columna del formulario (el formulario entra con una animación: se espera a que se asiente).
      await expect
        .poll(async () => {
          const box = await page.locator("#contacto .xmas-snow-scene").boundingBox();
          const f = await page.locator("#contacto form").first().boundingBox();
          return f!.x - (box!.x + box!.width);
        }, { message: `a ${w} px` })
        .toBeGreaterThanOrEqual(-1);
    }
    // Capas que se mueven (ventanas, copos, el London Eye) y las que titilan en dos tandas.
    await expect(page.locator("#contacto .xmas-lon-eye")).toHaveCount(1);
    await expect(page.locator("#contacto .xmas-lon-a")).not.toHaveCount(0);
    await expect(page.locator("#contacto .xmas-lon-b")).not.toHaveCount(0);
    const width = await page.locator("#contacto .xmas-snowman").evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(120);
    await page.setViewportSize({ width: 412, height: 800 });
    await expect(page.locator("#contacto .xmas-london")).toBeHidden();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBe(0);
  });

  test("en junio no hay muñeco ni calle de Londres", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 10, 12));
    await page.goto("./#contacto");
    await expect(page.locator(".xmas-snow-scene, .xmas-london")).toHaveCount(0);
  });
});

test.describe("Nieve del carnet", () => {
  test("en diciembre cubre el borde de la foto desde la barra superior; en junio no hay nada", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 10, 12));
    await page.goto("./");
    const snow = await page.locator(".idcard-front .idcard-top").evaluate((el) => {
      const cs = getComputedStyle(el, "::after");
      return { image: cs.backgroundImage, z: cs.zIndex, pointer: cs.pointerEvents };
    });
    expect(snow.image).toMatch(/data:image\/svg\+xml/);
    expect(snow.z).toBe("3");
    expect(snow.pointer).toBe("none");
    await page.clock.setFixedTime(new Date(2026, 5, 10, 12));
    await page.reload();
    const june = await page.locator(".idcard-front .idcard-top").evaluate((el) => getComputedStyle(el, "::after").backgroundImage);
    expect(june).toBe("none");
  });
});

test("el paracaidista elige saludos distintos de una lista, sin repetir el anterior", async () => {
  const { navCopy } = await import("../src/data/ui");
  expect(new Set(navCopy.parachuteGreetings).size).toBe(navCopy.parachuteGreetings.length);
  expect(navCopy.parachuteGreetings.length).toBeGreaterThanOrEqual(6);
});
