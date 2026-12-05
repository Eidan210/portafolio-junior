import { expect, test } from "@playwright/test";

test.describe("Anuncio de proyecto propio en camino", () => {
  test("es lo primero de Proyectos destacados, con su encabezado, y no cuenta como un repositorio más", async ({ page }) => {
    await page.goto("./");
    const aside = page.locator("#proximamente");
    await aside.scrollIntoViewIfNeeded();
    await expect(aside).toBeVisible();
    await expect(aside.getByRole("heading", { name: "Mi proyecto propio más grande" })).toBeVisible();
    // No es una tarjeta del bento ni lleva botones de repositorio o demo: no se puede confundir con un proyecto real.
    await expect(page.locator("#proyectos li[id^=proyecto-]")).toHaveCount(13);
    await expect(aside.getByRole("link")).toHaveCount(0);
    await expect(aside.getByRole("button")).toHaveCount(0);
    // Las capas decorativas (maqueta difuminada y viñetas) no se anuncian a los lectores de pantalla.
    await expect(aside.locator(".coming-mock")).toHaveAttribute("aria-hidden", "true");
    await expect(aside.locator(".coming-site")).toHaveAttribute("aria-hidden", "true");
    // Y va primero: antes de la rejilla de proyectos.
    const before = await page.evaluate(() => {
      const a = document.getElementById("proximamente")!;
      const ul = document.querySelector("#proyectos ul")!;
      return Boolean(ul.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING);
    });
    expect(before).toBe(true);
    // Cuatro viñetas: programando, tablero, café y pruebas.
    await expect(aside.locator(".coming-scene")).toHaveCount(4);
  });

  test("en diciembre el anuncio lleva un gorro en la esquina izquierda; en junio, no", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    const hat = page.locator("#proximamente + .xmas-deco-hat");
    await expect(hat).toHaveCount(1);
    await expect(hat).toHaveAttribute("aria-hidden", "true");
    const pos = await page.evaluate(() => {
      const a = document.getElementById("proximamente")!.getBoundingClientRect();
      const h = document.querySelector("#proximamente + .xmas-deco-hat")!.getBoundingClientRect();
      return { overCorner: h.left < a.left + 40, above: h.top < a.top };
    });
    expect(pos).toEqual({ overCorner: true, above: true });

    const june = await page.context().newPage();
    await june.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await june.goto("./");
    await expect(june.locator("#proximamente + .xmas-deco-hat")).toHaveCount(0);
  });

  test("en inglés se traduce", async ({ page }) => {
    await page.goto("./?lang=en");
    const aside = page.locator("#proximamente");
    await aside.scrollIntoViewIfNeeded();
    await expect(aside.getByRole("heading", { name: "My biggest project of my own" })).toBeVisible();
  });

  test("la maqueta del fondo es estática: nada animado dentro de la capa difuminada", async ({ page }) => {
    await page.goto("./");
    const blurred = await page.locator("#proximamente .coming-mock").evaluate((el) => ({
      filter: getComputedStyle(el).filter,
      animated: [el, ...el.querySelectorAll("*")].filter((n) => getComputedStyle(n).animationName !== "none").length,
    }));
    expect(blurred.filter).toMatch(/blur/);
    expect(blurred.animated).toBe(0);
  });

  test.describe("con movimiento reducido", () => {
    test.use({ reducedMotion: "reduce" });

    test("cada viñeta queda en su estado final y quieta, no a medio hacer", async ({ page }) => {
      await page.goto("./");
      const aside = page.locator("#proximamente");
      await aside.scrollIntoViewIfNeeded();
      const state = await aside.evaluate((el) => {
        const all = [...el.querySelectorAll(".coming-scene *")];
        return {
          animated: all.filter((n) => getComputedStyle(n).animationName !== "none").length,
          lines: [...el.querySelectorAll(".cs-line")].map((n) => getComputedStyle(n).transform),
          checks: [...el.querySelectorAll(".cs-check")].map((n) => getComputedStyle(n).opacity),
        };
      });
      expect(state.animated).toBe(0);
      expect(state.lines).toHaveLength(5);
      for (const t of state.lines) expect(t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
      expect(state.checks).toEqual(["1", "1", "1"]);
    });
  });

  test("no desborda en pantallas estrechas", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("./");
    await page.locator("#proximamente").scrollIntoViewIfNeeded();
    const over = await page.evaluate(() => {
      const a = document.getElementById("proximamente")!;
      return { aside: a.scrollWidth - a.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(over).toEqual({ aside: 0, page: 0 });
  });
});
