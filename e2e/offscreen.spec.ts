import { expect, test, type Page } from "@playwright/test";

// `lib/offscreen.ts`: los bucles CSS que quedan lejos de la vista esperan en pausa, lo que se ve nunca se detiene y, al
// volver, cada bucle sigue en la fase que tendría si no se hubiera detenido. En las dos temporadas: los adornos navideños
// ponen y quitan muchos bucles. El reloj fijo solo cambia la fecha (`Date`), no el de las animaciones.
const SEASONS = [
  { name: "en temporada navideña", date: new Date(2026, 11, 20, 12) },
  { name: "fuera de temporada", date: new Date(2026, 5, 1, 12) },
];

/** Bucles CSS visibles en pausa, y lejanos (a más de media pantalla por arriba o por abajo) en pausa o en marcha. */
const census = (page: Page) =>
  page.evaluate(() => {
    const out = { visiblePaused: [] as string[], farPaused: 0, farRunning: 0 };
    for (const a of document.getAnimations()) {
      if (!(a instanceof CSSAnimation) || !(a.effect instanceof KeyframeEffect)) continue;
      if (a.effect.getTiming().iterations !== Infinity) continue;
      const el = a.effect.target;
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const paused = a.playState === "paused";
      // Visible en las dos direcciones: en un teléfono, los extremos de la guirnalda quedan fuera por los lados.
      if (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) {
        if (paused) out.visiblePaused.push(a.animationName);
      } else if (r.top > innerHeight * 1.5 || r.bottom < -innerHeight * 0.5) {
        if (paused) out.farPaused++;
        else out.farRunning++;
      }
    }
    return out;
  });

for (const season of SEASONS) {
  test.describe(`Animaciones fuera de la vista, ${season.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(season.date);
    });

    test("arriba, los bucles de más abajo esperan en pausa; al bajar, los que se ven corren", async ({ page }) => {
      await page.goto("./");
      await expect.poll(async () => (await census(page)).farPaused).toBeGreaterThan(0);
      await expect.poll(async () => (await census(page)).farRunning).toBe(0);
      expect((await census(page)).visiblePaused).toEqual([]);

      for (const id of ["sobre-mi", "proyectos", "contacto"]) {
        await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
        await expect.poll(async () => (await census(page)).visiblePaused).toEqual([]);
      }
      // De vuelta arriba, lo de más abajo vuelve a esperar.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect.poll(async () => (await census(page)).farRunning).toBe(0);
    });

    test("al volver, cada bucle sigue en la fase que tendría si nunca se hubiera detenido", async ({ page }) => {
      await page.goto("./");
      // Los bucles que esperan en pausa mientras se está arriba.
      const waiting = () =>
        page.evaluate(() => {
          const list = document.getAnimations().filter((a): a is CSSAnimation => {
            if (!(a instanceof CSSAnimation) || !(a.effect instanceof KeyframeEffect)) return false;
            const el = a.effect.target;
            return a.playState === "paused" && !!el && el.hasAttribute("data-offscreen");
          });
          (window as unknown as { __waiting: CSSAnimation[] }).__waiting = list;
          return list.length;
        });
      await expect.poll(waiting).toBeGreaterThan(0);
      await page.waitForTimeout(1500);
      const before = await page.evaluate(() => document.timeline.currentTime as number);

      // Se baja hasta el primero que espera; los que entren con él en la vista son los que se comprueban.
      await page.evaluate(() => {
        const [first] = (window as unknown as { __waiting: CSSAnimation[] }).__waiting;
        (first!.effect as KeyframeEffect).target!.scrollIntoView({ block: "center", behavior: "instant" });
      });
      // Sin recuperar la fase, el navegador las reanudaría con un arranque nuevo, posterior a la espera de arriba.
      await expect
        .poll(() =>
          page.evaluate((t) => {
            const list = (window as unknown as { __waiting: CSSAnimation[] }).__waiting;
            const visible = list.filter((a) => {
              const r = (a.effect as KeyframeEffect).target!.getBoundingClientRect();
              return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
            });
            return {
              visible: visible.length > 0,
              stopped: visible.filter((a) => a.playState !== "running").map((a) => a.animationName),
              restarted: visible.filter((a) => (a.startTime as number) > t - 1000).map((a) => a.animationName),
            };
          }, before),
        )
        .toEqual({ visible: true, stopped: [], restarted: [] });
    });
  });
}

// `lib/glass.ts`: el desenfoque del vidrio solo existe cerca de la vista. Cada vidrio con desenfoque es una capa aparte en
// la tarjeta gráfica; con todos a la vez, el iPhone se quedaba sin memoria al bajar.
test("el vidrio de Contacto no desenfoca mientras está lejos, y sí al llegar a él", async ({ page }) => {
  await page.goto("./");
  const card = page.locator("#contacto .glass").first();
  await expect(card).toHaveAttribute("data-glass-far", "");
  await expect(card).toHaveCSS("backdrop-filter", "none");
  await card.scrollIntoViewIfNeeded();
  await expect(card).not.toHaveAttribute("data-glass-far", "");
  await expect(card).not.toHaveCSS("backdrop-filter", "none");
});
