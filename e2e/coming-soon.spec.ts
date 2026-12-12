import { expect, test } from "@playwright/test";

test.describe("Anuncio de proyecto propio en camino", () => {
  test("es lo primero de Proyectos destacados, con su encabezado, y no cuenta como un repositorio más", async ({ page }) => {
    await page.goto("./");
    const aside = page.locator("#proximamente");
    await aside.scrollIntoViewIfNeeded();
    await expect(aside).toBeVisible();
    await expect(aside.getByRole("heading", { name: "Mi proyecto propio más grande" })).toBeVisible();
    // No es una tarjeta del bento ni lleva botones de repositorio o demo: no se puede confundir con un proyecto real.
    await expect(page.locator("#proyectos li[id^=proyecto-]")).toHaveCount(14);
    await expect(aside.getByRole("link")).toHaveCount(0);
    await expect(aside.getByRole("button")).toHaveCount(0);
    // Las capas decorativas (maqueta difuminada y oficina) no se anuncian a los lectores de pantalla.
    await expect(aside.locator(".coming-mock")).toHaveAttribute("aria-hidden", "true");
    await expect(aside.locator(".coming-site")).toHaveAttribute("aria-hidden", "true");
    // Y va primero: antes de la rejilla de proyectos.
    const before = await page.evaluate(() => {
      const a = document.getElementById("proximamente")!;
      const ul = document.querySelector("#proyectos ul")!;
      return Boolean(ul.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING);
    });
    expect(before).toBe(true);
    // Una sola oficina animada: quien programa, el jefe, quien mira el tablero, quien duerme y los dos del pasillo.
    await expect(aside.locator(".coming-scene")).toHaveCount(1);
    const office = aside.locator(".cs-office");
    await expect(office.locator(".cs-walker")).toHaveCount(2);
    for (const name of ["coding", "sunglasses", "looking-up", "sleeping", "dizzy", "surprised"]) {
      await expect(office.locator(`img[src$="clawd-${name}.png"]`).first()).toBeAttached();
    }
  });

  test("en la oficina los del pasillo caminan, chocan y se cae el café, todo en un mismo bucle", async ({ page }) => {
    await page.goto("./");
    const office = page.locator("#proximamente .cs-office");
    await office.scrollIntoViewIfNeeded();
    const anim = await office.evaluate((el) => {
      const of = (sel: string) => getComputedStyle(el.querySelector(sel)!);
      return {
        walkA: of(".cs-walker-a").animationName,
        walkB: of(".cs-walker-b").animationName,
        fly: of(".cs-fly").animationName,
        puddle: of(".cs-puddle").animationName,
        durations: [".cs-walker-a", ".cs-walker-b", ".cs-fly", ".cs-puddle", ".cs-bump"].map((s) => of(s).animationDuration),
      };
    });
    expect(anim).toEqual({
      walkA: "cs-walk-a",
      walkB: "cs-walk-b",
      fly: "cs-fly",
      puddle: "cs-puddle",
      durations: ["14s", "14s", "14s", "14s", "14s"],
    });
  });

  test("en diciembre el anuncio lleva un gorro en la esquina izquierda; en junio, el de lana", async ({ page }) => {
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
    // En junio manda la decoración Normal: el gorro de Papá Noel cambia por el de lana.
    await expect(june.locator('#proximamente + .xmas-deco-hat[data-theme="xmas"]')).toHaveCount(0);
    await expect(june.locator('#proximamente + .xmas-deco-hat[data-theme="normal"]')).toHaveCount(1);
  });

  test("la oficina tiene reloj y ventana a Londres; en Navidad, además, guirnalda, nieve, gorro y árbol", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    const office = page.locator("#proximamente .cs-office");
    await office.scrollIntoViewIfNeeded();
    for (const sel of [".cs-clock", ".cs-window", ".cs-garland", ".cs-win-snow", ".cs-santa", ".cs-tree", ".cs-gifts"]) {
      await expect(office.locator(sel)).toHaveCount(1);
    }
    await expect(office.locator(".cs-garland")).toBeVisible();
    await expect(office.locator(".cs-tree")).toBeVisible();
    // El minutero gira en el mismo bucle de 14 s que el pasillo.
    await expect(office.locator(".cs-hand-m")).toHaveCSS("animation-duration", "14s");

    const june = await page.context().newPage();
    await june.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await june.goto("./");
    const juneOffice = june.locator("#proximamente .cs-office");
    await expect(juneOffice.locator(".cs-clock")).toHaveCount(1);
    await expect(juneOffice.locator(".cs-window")).toHaveCount(1);
    for (const sel of [".cs-garland", ".cs-win-snow", ".cs-santa", ".cs-tree", ".cs-gifts"]) {
      await expect(juneOffice.locator(sel)).toHaveCount(0);
    }
  });

  test("el jefe asoma las gafas sobre su mesa y quien duerme está arropado, con los ojos sobre la manta", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./");
    const office = page.locator("#proximamente .cs-office");
    await office.scrollIntoViewIfNeeded();
    const fit = await office.evaluate((el) => {
      const r = (sel: string) => el.querySelector(sel)!.getBoundingClientRect();
      const boss = r(".cs-boss");
      const desk = r(".cs-boss-desk");
      const hat = r(".cs-santa");
      const sleep = r(".cs-sleep");
      const blanket = r(".cs-blanket");
      const pillow = r(".cs-pillow");
      // En los dibujos de 32 filas: las gafas del jefe acaban en la fila 22 y los ojos de quien duerme, en la 24.
      return {
        glassesAboveDesk: boss.top + (22 / 32) * boss.height <= desk.top + 1,
        hatOnHead: hat.bottom >= boss.top + (12 / 32) * boss.height && hat.bottom <= boss.top + (16 / 32) * boss.height,
        eyesAboveBlanket: sleep.top + (24 / 32) * sleep.height <= blanket.top + 1,
        bodyUnderBlanket: sleep.bottom > blanket.top,
        headOnPillow: pillow.top < blanket.top && pillow.left < sleep.left + sleep.width / 2 && pillow.right > sleep.left + sleep.width / 2,
        lyingUpright: getComputedStyle(el.querySelector(".cs-sleep")!).transform === "none",
      };
    });
    expect(fit).toEqual({
      glassesAboveDesk: true,
      hatOnHead: true,
      eyesAboveBlanket: true,
      bodyUnderBlanket: true,
      headOnPillow: true,
      lyingUpright: true,
    });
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

    test("la oficina queda quieta y legible, no a medio hacer", async ({ page }) => {
      await page.goto("./");
      const aside = page.locator("#proximamente");
      await aside.scrollIntoViewIfNeeded();
      const state = await aside.evaluate((el) => {
        const all = [...el.querySelectorAll(".coming-scene *")];
        return {
          animated: all.filter((n) => getComputedStyle(n).animationName !== "none").length,
          lines: [...el.querySelectorAll(".cs-line")].map((n) => getComputedStyle(n).transform),
          faces: [...el.querySelectorAll(".cs-face")].map((n) => getComputedStyle(n).opacity),
          held: getComputedStyle(el.querySelector(".cs-held")!).opacity,
          spill: [".cs-fly", ".cs-puddle", ".cs-bump"].map((s) => getComputedStyle(el.querySelector(s)!).opacity),
        };
      });
      expect(state.animated).toBe(0);
      expect(state.lines).toHaveLength(4);
      for (const t of state.lines) expect(t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
      // Cada uno del pasillo con su cara de ida, la taza aún en la mano y sin choque.
      expect(state.faces).toEqual(["1", "0", "0", "1", "0", "0"]);
      expect(state.held).toBe("1");
      expect(state.spill).toEqual(["0", "0", "0"]);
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
