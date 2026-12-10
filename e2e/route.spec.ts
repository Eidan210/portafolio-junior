import { expect, test } from "@playwright/test";
import { buddyUiCopy } from "../src/data/ui";

test.describe("Recorrido de Buddy por la ruta", () => {
  test("en móvil, Clawd baja por el carril de la izquierda con el scroll y no hay barra inferior", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./");
    await expect(page.locator("html.route-rail")).toBeAttached();
    await page.evaluate((): void => {
      document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
    });

    const getClawd = (): Promise<{ x: number; y: number } | null> =>
      page.evaluate((): { x: number; y: number } | null => {
        const img = document.querySelector("[data-route-rail] img");
        if (!img) return null;
        const r = img.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      });

    await expect.poll(getClawd).not.toBeNull();
    const first = (await getClawd())!;
    // El carril va en la columna de la izquierda, con aire contra el borde: Clawd queda en ella, no sobre el contenido.
    expect(first.x).toBeGreaterThan(20);
    expect(first.x).toBeLessThan(44);
    await expect(page.locator("[data-route-track]")).toHaveCount(0);

    await page.evaluate((): void => {
      document.getElementById("contacto")?.scrollIntoView({ block: "start", behavior: "instant" });
    });

    // Clawd debe bajar por el carril hacia la última parada, sin moverse de columna
    await expect.poll(async () => (await getClawd())?.y ?? 0, { timeout: 8000 }).toBeGreaterThan(first.y + 150);
    // (el balanceo en 3D y los saltitos mueven el recuadro unos píxeles: se comprueba la columna, no el píxel)
    expect(Math.abs((await getClawd())!.x - first.x)).toBeLessThanOrEqual(6);
  });

  test("en móvil, el carril ya está dibujado en el hero (sin Clawd) y el contenido le deja su columna", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./");
    const rail = page.locator("[data-route-rail]");
    await expect(rail).toBeAttached();
    // Las 5 paradas ya están; Clawd sigue en el hero y salta al carril al elegir tour o explorar.
    await expect(rail.getByRole("button")).toHaveCount(5);
    await expect(rail.locator("img")).toHaveCount(0);
    await expect(page.getByRole("button", { name: buddyUiCopy.openMenu })).toHaveCount(0);
    const box = await rail.boundingBox();
    const heroLeft = await page.evaluate((): number => document.getElementById("inicio")!.getBoundingClientRect().left);
    expect(heroLeft).toBeGreaterThanOrEqual(box!.x + box!.width);
  });

  test("en móvil, al minimizar a Buddy el carril se queda (sin Clawd) y la columna no salta", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./");
    await page.evaluate((): void => {
      document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await expect(page.locator("[data-route-rail]").getByRole("button", { name: buddyUiCopy.openMenu })).toHaveCount(1);
    const left = await page.evaluate((): number => document.getElementById("sobre-mi")!.getBoundingClientRect().left);

    await page.getByRole("button", { name: "Abrir menú de Buddy" }).click();
    await page.getByRole("button", { name: buddyUiCopy.minimizeAria }).click();
    await expect(page.getByRole("button", { name: buddyUiCopy.wakeBuddy })).toBeVisible();
    await expect(page.locator("[data-route-rail]")).toBeAttached();
    await expect(page.locator("[data-route-rail] img")).toHaveCount(0);
    expect(await page.evaluate((): number => document.getElementById("sobre-mi")!.getBoundingClientRect().left)).toBe(left);
  });

  test("en móvil, el contenido deja libre la columna del carril y la página no se desborda", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./");
    await page.evaluate((): void => {
      document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await expect(page.locator("[data-route-rail]")).toBeAttached();
    const gutter = await page.evaluate((): { sectionLeft: number; railRight: number; overflow: number } => {
      const rail = document.querySelector("[data-route-rail]")!.getBoundingClientRect();
      const sec = document.getElementById("sobre-mi")!.getBoundingClientRect();
      return { sectionLeft: sec.left, railRight: rail.right, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(gutter.sectionLeft).toBeGreaterThanOrEqual(gutter.railRight);
    expect(gutter.overflow).toBeLessThanOrEqual(0);
  });

  test("en móvil, tocar una parada del carril lleva a su sección", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./");
    await page.evaluate((): void => {
      document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await page.locator("[data-route-rail]").getByRole("button", { name: /Contacto/ }).click();
    await expect(page.locator("#contacto")).toBeInViewport();
  });

  test("en móvil, el carril y la burbuja se apartan mientras se escribe en un campo y vuelven al salir", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil");

    await page.goto("./#contacto");
    const rail = page.locator("[data-route-rail]");
    await expect(rail).toBeAttached();
    const field = page.locator("#contacto input, #contacto textarea").first();
    await field.focus();
    await expect.poll(async () => (await rail.boundingBox())?.x ?? 0, { timeout: 3000 }).toBeLessThan(-20);
    await field.blur();
    await expect.poll(async () => (await rail.boundingBox())?.x ?? -99, { timeout: 3000 }).toBeGreaterThanOrEqual(0);
  });

  test.describe("en móvil con movimiento reducido", () => {
    test.use({ reducedMotion: "reduce" });

    test("el carril sigue ahí y Clawd salta a la parada que toca, sin caminar", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "movil");

      await page.goto("./");
      await page.evaluate((): void => {
        document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
      });
      await expect(page.locator("[data-route-rail]")).toBeAttached();
      await expect(page.locator("html.route-rail")).toBeAttached();
      const y = () =>
        page.evaluate((): number => Math.round(document.querySelector("[data-route-rail] img")?.getBoundingClientRect().top ?? 0));
      const before = await y();
      await page.evaluate((): void => {
        document.getElementById("contacto")?.scrollIntoView({ block: "start", behavior: "instant" });
      });
      await expect.poll(y, { timeout: 4000 }).toBeGreaterThan(before + 150);
    });
  });

  test.describe("en tablet", () => {
    test.use({ viewport: { width: 820, height: 1180 } });

    test("sigue la barra inferior (el carril vertical es solo del móvil)", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "movil");

      await page.goto("./");
      await page.evaluate((): void => {
        document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
      });
      await expect(page.locator("[data-route-track]")).toBeAttached();
      await expect(page.locator("[data-route-rail]")).toHaveCount(0);
      await expect(page.locator("html.route-rail")).toHaveCount(0);
    });
  });

  test("en escritorio, Clawd desciende verticalmente por los carriles laterales", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio");

    await page.goto("./#sobre-mi");
    await page.evaluate((): void => {
      document.getElementById("stack")?.scrollIntoView({ block: "start", behavior: "instant" });
    });

    const getClawdY = (): Promise<number | null> =>
      page.evaluate((): number | null => {
        const b = document.querySelector('[aria-label="Abrir menú de Buddy"], [aria-label="Cerrar menú de Buddy"]');
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return Math.round(r.top + window.scrollY);
      });

    await expect.poll(getClawdY, { timeout: 8000 }).not.toBeNull();
    const firstY = (await getClawdY())!;

    await page.evaluate((): void => {
      document.getElementById("proyectos")?.scrollIntoView({ block: "start", behavior: "instant" });
    });

    // Clawd debe descender verticalmente al cambiar de sección
    await expect.poll(getClawdY, { timeout: 8000 }).toBeGreaterThan(firstY + 200);
  });

  test("en escritorio, los comentarios de cada parada y el aviso de ruta completada salen dentro de la isla y no tapan títulos ni tarjetas", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio");
    test.slow();

    await page.goto("./");
    // Esperar a que Clawd salga del hero y esté en la ruta (su botón de menú existe).
    await page.evaluate((): void => {
      document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await expect(page.locator('[aria-label="Abrir menú de Buddy"], [aria-label="Cerrar menú de Buddy"]')).toHaveCount(1);

    const note = page.locator('.island [aria-label="Mensaje de Buddy"]');

    /** Mide el aviso que haya en este momento, ya asentado, y comprueba que la isla lo dice arriba sin tapar nada. */
    const checkNote = async (label: string): Promise<void> => {
      // El muelle de entrada y el relevo de contenido terminan de asentarla antes de medir: se espera a que su caja deje de
      // moverse. Un tiempo fijo no basta (en una máquina cargada la medida caía a media animación, o ya con otro aviso).
      let prev = "";
      await expect
        .poll(
          async () => {
            const b = await note.boundingBox();
            const cur = b ? [b.x, b.y, b.width, b.height].map((n) => n.toFixed(1)).join(",") : "";
            const still = cur !== "" && cur === prev;
            prev = cur;
            return still;
          },
          { message: `${label}: la nota debe asentarse`, timeout: 10_000, intervals: [200] },
        )
        .toBe(true);

      const result = await page.evaluate((): { box: { x: number; y: number; w: number; h: number }; vw: number; covered: string[] } => {
        const n = document.querySelector('.island [aria-label="Mensaje de Buddy"]')!;
        const r = n.getBoundingClientRect();
        const covered: string[] = [];
        const sel = "main h1, main h2, main h3, main p, main li, main a, main button, main label, main input, main textarea";
        for (const el of document.querySelectorAll(sel)) {
          if (n.contains(el)) continue;
          const e = el.getBoundingClientRect();
          if (e.width < 2 || e.height < 2 || e.bottom < 0 || e.top > innerHeight) continue;
          const ix = Math.max(0, Math.min(r.right, e.right) - Math.max(r.left, e.left));
          const iy = Math.max(0, Math.min(r.bottom, e.bottom) - Math.max(r.top, e.top));
          if (ix * iy > 0.2 * e.width * e.height) covered.push((el.textContent ?? "").trim().slice(0, 30));
        }
        return { box: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: innerWidth, covered };
      });
      // Arriba y centrado, dentro de la isla (que crece hacia abajo), no a media pantalla junto a Clawd.
      expect(result.box.y, label).toBeLessThan(40);
      expect(result.box.y + result.box.h, label).toBeLessThan(200);
      expect(Math.abs(result.box.x + result.box.w / 2 - result.vw / 2), label).toBeLessThan(4);
      expect(result.covered, `${label}: la nota no debe tapar texto de la sección`).toEqual([]);
    };

    for (const id of ["stack", "proyectos"]) {
      await page.evaluate((i): void => {
        document.getElementById(i)?.scrollIntoView({ block: "start", behavior: "instant" });
      }, id);
      await expect(note).toBeVisible({ timeout: 8000 });
      await checkNote(id);
      await note.getByRole("button", { name: buddyUiCopy.closeAria }).click();
      await expect(note).toHaveCount(0);
    }

    // La última parada completa la ruta (5/5): poco después del comentario de Contacto sale «Ruta completada», con título y
    // acción. Es el aviso más largo y llegó a tapar el encabezado de la sección: se mide también. Aquí no se cierra nada, así
    // que da igual en qué orden lleguen los dos avisos (el segundo releva al primero o aparece solo).
    await page.evaluate((): void => {
      document.getElementById("contacto")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    await expect(note).toBeVisible({ timeout: 8000 });
    await checkNote("contacto");
    await expect(note).toContainText("Ruta completada", { timeout: 10_000 });
    await checkNote("ruta completada");
  });

  test("en escritorio, lo que pide el visitante (menú) sale en la burbuja junto a Clawd, no en la isla", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio");

    await page.goto("./");
    await page.evaluate((): void => {
      document.getElementById("stack")?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    const open = page.getByRole("button", { name: buddyUiCopy.openMenu });
    await expect(open).toBeVisible({ timeout: 8000 });
    // Si ya salió un comentario automático, se descarta para que el menú sea lo único abierto.
    const auto = page.locator('.island [aria-label="Mensaje de Buddy"]');
    if (await auto.isVisible()) await auto.getByRole("button", { name: buddyUiCopy.closeAria }).click();
    await open.click();
    const bubble = page.locator('[aria-label="Mensaje de Buddy"]');
    await expect(bubble).toHaveCount(1);
    await expect(page.locator('.island [aria-label="Mensaje de Buddy"]')).toHaveCount(0);
    await expect(bubble.getByText(buddyUiCopy.helpTitle)).toBeVisible();
  });

  test("con el módulo RouteBuddy bloqueado, la página sigue en pie y no hay capa de ruta", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio");

    // Simula fallo de red al descargar el chunk lazy de la ruta
    await page.route("**/assets/RouteBuddy-*.js", (r) => r.abort());
    await page.route("**/src/buddy/RouteBuddy.tsx*", (r) => r.abort());

    await page.goto("./#proyectos");

    // El contenido principal se mantiene intacto gracias al ErrorBoundary
    const main = page.locator("main");
    await expect(main).toBeVisible();
    await expect(page.locator("#proyectos")).toBeVisible();

    const mainLength = await page.evaluate((): number => (document.querySelector("main")?.innerText || "").length);
    expect(mainLength).toBeGreaterThan(500);

    // La capa de Buddy no se montó al fallar el chunk
    await expect(page.locator('[aria-label="Abrir menú de Buddy"], [aria-label="Cerrar menú de Buddy"]')).toHaveCount(0);
  });
});
