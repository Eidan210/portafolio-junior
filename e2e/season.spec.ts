import { expect, test } from "@playwright/test";

// La temporada (1 nov – 31 dic, hora local) decide el gorro, el atributo de <html> y el favicon.
// El reloj se fija antes de cargar: así la fecha del navegador es la que necesita cada prueba.
test.describe("Temporada navideña", () => {
  test("en junio no hay gorro, ni atributo de temporada, y el favicon es el neutro", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");

    await expect(page.locator("img.clawd-img").first()).toHaveCSS("background-image", "none");
    await expect(page.locator("html")).not.toHaveAttribute("data-season");
    await expect(page.locator("html")).toHaveAttribute("data-deco", "normal");
    await expect(page.locator("#favicon")).toHaveAttribute("href", "./favicon.svg");
  });

  test("en diciembre hay gorro, atributo de temporada y favicon navideño", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");

    await expect(page.locator("img.clawd-img").first()).toHaveCSS("background-image", /santa-hat\.png/);
    await expect(page.locator("html")).toHaveAttribute("data-season", "xmas");
    await expect(page.locator("#favicon")).toHaveAttribute("href", "./favicon-xmas.svg");
  });

  test("en diciembre cada sección lleva su adorno", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");

    const bg = (id: string, pseudo: string) => page.locator(`#${id}`).evaluate((el, p) => getComputedStyle(el, p).backgroundImage, pseudo);
    for (const id of ["sobre-mi", "stack", "proyectos", "contacto"]) {
      await expect.poll(() => bg(id, "::before")).toMatch(/data:image\/svg\+xml/);
    }
    await expect.poll(() => bg("contacto", "::after")).toMatch(/data:image\/svg\+xml/);
  });

  // Fuera de noviembre y diciembre (y de octubre) manda la decoración Normal: también decora cada sección, sin nieve.
  test("en junio cada sección lleva el adorno de la decoración Normal", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");

    const bg = (id: string, pseudo: string) => page.locator(`#${id}`).evaluate((el, p) => getComputedStyle(el, p).backgroundImage, pseudo);
    for (const id of ["sobre-mi", "stack", "proyectos", "contacto"]) {
      await expect.poll(() => bg(id, "::before")).toMatch(/data:image\/svg\+xml/);
    }
    await expect.poll(() => bg("contacto", "::after")).toMatch(/data:image\/svg\+xml/);
  });
});

test.describe("Árbol y carnet en temporada", () => {
  test("en diciembre Proyectos lleva el árbol de fondo con luces y copos, Contacto el muñeco, y el carnet su acebo", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");

    await expect(page.locator("#proyectos .xmas-tree")).toBeAttached();
    // De fondo: detrás de las tarjetas y sin interceptar clics.
    await expect(page.locator("#proyectos .xmas-tree")).toHaveCSS("z-index", "-1");
    await expect(page.locator("#proyectos .xmas-tree")).toHaveCSS("pointer-events", "none");
    // Las luces parpadean en cuatro grupos desfasados.
    for (const group of ["a", "b", "c", "d"]) {
      await expect(page.locator(`#proyectos .xmas-light.l-${group}`)).toHaveCSS("animation-name", "xmas-twinkle");
    }
    // Nieve cayendo sobre el árbol y muñeco de nieve en Contacto.
    expect(await page.locator("#proyectos .xmas-flake").count()).toBeGreaterThan(5);
    await expect(page.locator("#proyectos .xmas-flake").first()).toHaveCSS("animation-name", "xmas-flake-fall");
    await expect(page.locator("#contacto .xmas-snowman")).toBeAttached();
    // Contacto: árbol grande y difuminado de fondo, sin nada animado dentro (el filtro es estático) y sin copos.
    const backdrop = page.locator("#contacto .xmas-tree-backdrop");
    await expect(backdrop).toBeAttached();
    await expect(backdrop).toHaveCSS("z-index", "-1");
    await expect(backdrop).toHaveCSS("pointer-events", "none");
    expect(await backdrop.evaluate((el) => getComputedStyle(el).filter)).toMatch(/blur/);
    await expect(backdrop.locator(".xmas-flake")).toHaveCount(0);
    expect(await backdrop.evaluate((el) => [el, ...el.querySelectorAll("*")].filter((n) => getComputedStyle(n).animationName !== "none").length)).toBe(0);
    // Los dos árboles no comparten el id del degradado.
    const ids = await page.locator(".xmas-tree radialGradient").evaluateAll((els) => els.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
    const holly = await page.locator(".idcard-top").first().evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    expect(holly).toMatch(/data:image\/svg\+xml/);
  });

  test("en junio no hay árbol ni muñeco y el carnet no lleva adornos", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");

    await expect(page.locator(".xmas-tree")).toHaveCount(0);
    await expect(page.locator(".xmas-snowman")).toHaveCount(0);
    const holly = await page.locator(".idcard-top").first().evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    expect(holly).toBe("none");
    // El carnet sí existe todo el año.
    await expect(page.locator(".idcard")).toBeAttached();
  });
});

test.describe("Bosque sobre la ruta de Clawd", () => {
  const display = (page: import("@playwright/test").Page, id: string) =>
    page.locator(`#${id}`).evaluate((el) => getComputedStyle(el, "::before").display);

  test("en escritorio ancho, el bosque y los adornos van sobre la curva de la ruta y la franja plana se oculta", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    await expect(page.locator("html.route-lanes")).toBeAttached();

    // La capa de la ruta se monta con el scroll: se baja hasta el hueco entre «Sobre mí» y Stack.
    await page.evaluate(() => scrollTo(0, document.getElementById("sobre-mi")!.getBoundingClientRect().bottom + scrollY - 450));
    await expect(page.locator(".xmas-route-forest")).toBeAttached();
    expect(await page.locator(".xmas-route-forest > g").count()).toBeGreaterThan(10);
    // La ruta no es solo nieve: lleva su cadena de luces y piezas de Londres (cabina, autobús, guardia…) por el camino.
    await expect(page.locator(".xmas-route-lights")).toHaveCount(1);
    const kinds = await page.locator(".xmas-route-prop").evaluateAll((els) => els.map((el) => el.getAttribute("class")));
    expect(kinds.length).toBeGreaterThanOrEqual(6);
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(4);
    expect(await display(page, "sobre-mi")).toBe("none");
    expect(await display(page, "stack")).toBe("none");
  });

  test("sin ruta (menos de 1280 px) queda la franja plana y no hay bosque en la ruta", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");

    await expect(page.locator("html.route-lanes")).toHaveCount(0);
    expect(await display(page, "sobre-mi")).toBe("block");
    expect(await display(page, "stack")).toBe("block");
    await expect(page.locator(".xmas-route-forest")).toHaveCount(0);
  });

  test("en junio no hay bosque en la ruta", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");
    await page.evaluate(() => scrollTo(0, document.getElementById("sobre-mi")!.getBoundingClientRect().bottom + scrollY - 450));
    await page.waitForTimeout(500);
    await expect(page.locator(".xmas-route-forest")).toHaveCount(0);
  });
});

test.describe("Detalle navideño de cada proyecto", () => {
  const kindsOf = (page: import("@playwright/test").Page) =>
    page.locator("#proyectos li[id^=proyecto-]").evaluateAll((items) =>
      items.map((li) => [...li.querySelectorAll(".xmas-deco")].map((el) => [...el.classList].find((c) => /^xmas-deco-(?!a$|b$)/.test(c)) ?? "")),
    );

  test("en diciembre cada tarjeta lleva su propia decoración, sin tapar botones ni enlaces", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    await page.locator("#proyectos").scrollIntoViewIfNeeded();

    const kinds = await kindsOf(page);
    expect(kinds.length).toBeGreaterThanOrEqual(13);
    // Cada tarjeta tiene al menos una pieza y no hay dos tarjetas con la misma decoración.
    for (const k of kinds) expect(k.length).toBeGreaterThan(0);
    const unique = new Set(kinds.map((k) => k[0]));
    expect(unique.size).toBe(kinds.length);

    // La decoración no recibe clics y no se solapa con ningún botón, enlace ni rótulo interactivo de su tarjeta.
    const clashes = await page.locator("#proyectos li[id^=proyecto-]").evaluateAll((items) => {
      const out: string[] = [];
      for (const li of items) {
        const decos = [...li.querySelectorAll(".xmas-deco")];
        for (const d of decos) {
          if (getComputedStyle(d).pointerEvents !== "none") out.push(`${li.id}: recibe clics`);
          const r = d.getBoundingClientRect();
          for (const el of li.querySelectorAll("a, button")) {
            const b = el.getBoundingClientRect();
            if (b.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) out.push(`${li.id}: tapa ${el.textContent?.trim().slice(0, 20)}`);
          }
        }
      }
      return out;
    });
    expect(clashes).toEqual([]);
  });

  test("en diciembre el aire extra separa las tarjetas, no las filas de etiquetas de cada una", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    await page.locator("#proyectos").scrollIntoViewIfNeeded();

    // Entre dos filas de etiquetas de una misma tarjeta queda el hueco normal (gap-1.5), no el de 2.75 rem.
    const gaps = await page.locator("#proyectos li[id^=proyecto-] ul").evaluateAll((lists) =>
      lists.flatMap((ul) => {
        const rows = new Map<number, number>();
        for (const li of ul.children) {
          const r = li.getBoundingClientRect();
          rows.set(Math.round(r.top), Math.max(rows.get(Math.round(r.top)) ?? 0, r.bottom));
        }
        const tops = [...rows.keys()].sort((a, b) => a - b);
        return tops.slice(1).map((top, i) => top - rows.get(tops[i]!)!);
      }),
    );
    expect(gaps.length).toBeGreaterThan(0);
    for (const g of gaps) expect(g).toBeLessThan(12);
    // La lista de tarjetas sí conserva su aire extra de temporada.
    expect(await page.locator("#proyectos > ul").evaluate((ul) => parseFloat(getComputedStyle(ul).rowGap))).toBeGreaterThan(30);
  });

  test("en junio las tarjetas llevan los adornos de la decoración Normal, sin tapar botones ni enlaces", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");
    const cards = page.locator("#proyectos li[id^=proyecto-]");
    await expect(cards.first()).toBeAttached();
    const decos = page.locator("#proyectos .xmas-deco");
    expect(await decos.count()).toBeGreaterThanOrEqual(await cards.count());
    await expect(page.locator('#proyectos .xmas-deco[data-theme="normal"]').first()).toBeAttached();
    await expect(page.locator('.xmas-deco:not([data-theme="normal"])')).toHaveCount(0);
    await expect(decos.first()).toHaveCSS("pointer-events", "none");
  });
});

test.describe("Página 404 en temporada", () => {
  test("en junio, sin gorro y con el favicon neutro", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./404.html");

    await expect(page.locator("#clawd-left")).toHaveCSS("background-image", "none");
    await expect(page.locator("#favicon")).toHaveAttribute("href", /favicon\.svg$/);
  });

  test("en diciembre, con gorro y favicon navideño", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./404.html");

    await expect(page.locator("#clawd-left")).toHaveCSS("background-image", /santa-hat\.png/);
    await expect(page.locator("#favicon")).toHaveAttribute("href", /favicon-xmas\.svg$/);
  });
});

test.describe("Navidad de «Sobre mí» hacia abajo", () => {
  test("en diciembre nieva en el resto de la página y los paneles de Sobre mí y el Stack llevan su adorno", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    // Arriba del todo, la nevada de la página no está: el hero ya tiene la suya.
    await expect(page.locator(".xmas-page-snow")).toBeHidden();
    await page.locator("#sobre-mi").scrollIntoViewIfNeeded();
    await expect(page.locator(".xmas-page-snow")).toBeVisible();
    await expect(page.locator(".xmas-page-snow")).toHaveCSS("pointer-events", "none");
    // La nevada se pinta en un lienzo que nunca pasa del tamaño de la vista (antes eran capas más altas que la pantalla,
    // que en iPhone agotaban la memoria) y que sí lleva copos dibujados.
    const snow = page.locator(".xmas-page-snow canvas");
    await expect(snow).toBeVisible();
    await expect
      .poll(() =>
        snow.evaluate((c: HTMLCanvasElement) => {
          const box = c.getBoundingClientRect();
          const ctx = c.getContext("2d");
          if (!ctx || c.width < 2) return "vacío";
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          let lit = 0;
          for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 0) lit++;
          const fits = box.height <= innerHeight + 1 && c.height <= Math.ceil(innerHeight * devicePixelRatio) + 2;
          return fits && lit > 50 ? "ok" : `alto ${c.height}, encendidos ${lit}`;
        }),
      )
      .toBe("ok");

    // Biografía, objetivo, trayectoria y los cuatro principios.
    expect(await page.locator("#sobre-mi .xmas-deco").count()).toBeGreaterThanOrEqual(7);
    await page.locator("#stack").scrollIntoViewIfNeeded();
    await expect(page.locator("#stack .xmas-snowlip").first()).toBeVisible();
  });

  test("en diciembre el hero tiene su propia nevada en lienzo", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    const snow = page.locator("#inicio .xmas-hero-snow canvas");
    await expect(snow).toHaveCount(1);
    await expect(snow).toHaveCSS("pointer-events", "none");
  });

  test("en junio no nieva: la decoración Normal trae su propio fondo de luciérnagas y pétalos", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./");
    await page.locator("#stack").scrollIntoViewIfNeeded();
    await expect(page.locator(".xmas-page-snow")).toHaveCount(0);
    await expect(page.locator(".xmas-hero-snow")).toHaveCount(0);
    await expect(page.locator('.theme-drift[data-theme="normal"]')).toHaveCount(1);
    await expect(page.locator(".theme-drift")).toHaveCSS("pointer-events", "none");
  });
});

test.describe("Adornos de las tarjetas del Stack", () => {
  test("en diciembre se turnan varios adornos y ninguno tapa la etiqueta de categoría", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    await page.locator("#stack ul").scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);

    const report = await page.locator("#stack ul > li").evaluateAll((items) => {
      const kinds: string[] = [];
      const clashes: string[] = [];
      for (const li of items) {
        const lip = li.querySelector<HTMLElement>(".xmas-snowlip");
        const strips = [...li.querySelectorAll(".xmas-deco")];
        kinds.push(lip?.dataset.deco ?? [...(strips[0]?.classList ?? [])].find((c) => /^xmas-deco-(?!a$|b$)/.test(c)) ?? "");
        const tag = li.querySelector(".pixel-tag")!.getBoundingClientRect();
        const boxes: DOMRect[] = strips.map((d) => d.getBoundingClientRect());
        // La acebo y la bola son pseudo-elementos de la nieve: su caja sale de su estilo calculado.
        if (lip) {
          const base = lip.getBoundingClientRect();
          for (const pseudo of ["::before", "::after"]) {
            const cs = getComputedStyle(lip, pseudo);
            if (cs.content === "none" || cs.content === "") continue;
            const left = base.left + parseFloat(cs.left);
            const top = base.top + parseFloat(cs.top);
            boxes.push(new DOMRect(left, top, parseFloat(cs.width), parseFloat(cs.height)));
          }
        }
        for (const r of boxes) {
          if (r.left < tag.right && r.right > tag.left && r.top < tag.bottom && r.bottom > tag.top) clashes.push(li.textContent?.trim().slice(0, 16) ?? "?");
        }
      }
      return { kinds, clashes };
    });

    expect(report.kinds.length).toBeGreaterThanOrEqual(18);
    // Siete adornos que se turnan: dos tarjetas seguidas nunca llevan el mismo.
    expect(new Set(report.kinds.slice(0, 7)).size).toBe(7);
    for (let i = 1; i < report.kinds.length; i++) expect(report.kinds[i]).not.toBe(report.kinds[i - 1]);
    expect(report.clashes).toEqual([]);
  });
});

test.describe("Ruta de Clawd en el teléfono, de Navidad", () => {
  test("en diciembre la ruta es una sola: el relleno naranja cubre el bastón entero y por delante lleva luces", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    await page.evaluate((): void => {
      document.getElementById("stack")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    const rail = page.locator("[data-route-rail]");
    await expect(rail).toBeAttached();

    const base = rail.locator(".route-base");
    const fill = rail.locator(".route-fill");
    const box = (loc: typeof base) => loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), width: Math.round(r.width) };
    });
    // Mismo ancho y mismo sitio: no se ven dos líneas paralelas.
    await expect.poll(async () => JSON.stringify(await box(fill))).toBe(JSON.stringify(await box(base)));
    expect((await box(base)).width).toBe(8);
    // El bastón pinta sus rayas (el degradado se repite sobre el borde) y lleva su cadena de bombillas.
    await expect(base).toHaveCSS("background-origin", "border-box");
    await expect(base).toHaveCSS("background-image", /repeating-linear-gradient/);
    await expect.poll(() => base.evaluate((el) => getComputedStyle(el, "::after").backgroundImage)).toMatch(/data:image\/svg\+xml/);
  });
});
