import { expect, test } from "@playwright/test";
import { buddyUiCopy } from "../src/data/ui";

// Clawd en 3D: capas apiladas con profundidad; el visitante puede apagarlo y la elección se recuerda.
test.describe("Clawd en 3D", () => {
  const layers = (page: import("@playwright/test").Page) => page.locator(".clawd3d-layer");

  // La intro de escritorio cubre el hero hasta que Clawd aterriza: aquí se salta (como tras cambiar de idioma).
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("portafolio.skip-intro", "1");
      } catch {
        /* sin sessionStorage */
      }
    });
  });

  test("por defecto está activado: el Clawd del hero es un volumen de capas y solo la frontal lleva contorno", async ({ page }) => {
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("data-clawd3d", "on");
    await expect.poll(() => layers(page).count()).toBeGreaterThanOrEqual(10);
    await expect(page.locator(".clawd3d-layer.is-front")).toHaveCount(await page.locator(".clawd3d-stage").count());

    // Profundidad real: las capas están a distinta translateZ (una matriz 3D, no 2D).
    const depths = await page.locator(".clawd3d-stage").first().evaluate((stage) => {
      const z = [...stage.querySelectorAll<HTMLElement>(".clawd3d-layer")].map((l) => {
        const m = getComputedStyle(l).transform;
        return m.startsWith("matrix3d(") ? Number(m.slice(9, -1).split(",")[14]) : 0;
      });
      return { min: Math.min(...z), max: Math.max(...z) };
    });
    expect(depths.max - depths.min).toBeGreaterThan(10);
  });

  test("el interruptor del hero lo apaga (vuelve la imagen plana) y se recuerda al recargar", async ({ page }) => {
    await page.goto("./");
    const toggle = page.getByRole("switch", { name: new RegExp(buddyUiCopy.clawd3dLabel) });
    await expect(toggle).toHaveAttribute("aria-checked", "true");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(page.locator("html")).toHaveAttribute("data-clawd3d", "off");
    await expect(layers(page)).toHaveCount(0);
    await expect(page.locator(".clawd-img").first()).toBeVisible();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-clawd3d", "off");
    await expect(layers(page)).toHaveCount(0);
    await expect(page.getByRole("switch", { name: new RegExp(buddyUiCopy.clawd3dLabel) })).toHaveAttribute("aria-checked", "false");

    // Y se puede volver a encender.
    await page.getByRole("switch", { name: new RegExp(buddyUiCopy.clawd3dLabel) }).click();
    await expect(page.locator("html")).toHaveAttribute("data-clawd3d", "on");
    await expect.poll(() => layers(page).count()).toBeGreaterThan(0);
  });

  test("el menú de Buddy tiene el mismo interruptor", async ({ page }) => {
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await page.getByRole("button", { name: buddyUiCopy.openMenu }).click();
    const toggle = page.getByRole("region", { name: buddyUiCopy.messageAria }).getByRole("switch", { name: new RegExp(buddyUiCopy.clawd3dLabel) });
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-clawd3d", "off");
    await expect(layers(page)).toHaveCount(0);
  });

  test("con movimiento reducido no hay balanceo: se queda quieto en una pose de tres cuartos", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("./");
    await expect.poll(() => layers(page).count()).toBeGreaterThan(0);
    const anim = await page.locator(".clawd3d-stage").first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { name: cs.animationName, transform: cs.transform };
    });
    expect(anim.name).toBe("none");
    expect(anim.transform).not.toBe("none"); // la pose inclinada sigue mostrando el volumen
    await ctx.close();
  });
});
