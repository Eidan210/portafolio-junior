import { test } from "@playwright/test";

// Diagnóstico temporal: capas compuestas en un teléfono (390×844, DPR 3), main contra la rama de rendimiento.
type L = { layerId: string; width: number; height: number; drawsContent: boolean };
for (const [name, base] of [["main", "http://localhost:4181/"], ["perf", "http://localhost:4182/"]] as const) {
  for (const escena of ["0", "1"]) {
    test(`${name} escena=${escena}`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "es-CO", reducedMotion: "no-preference" });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const cdp = await ctx.newCDPSession(page);
      await page.goto(`${base}?escena=${escena}`);
      await page.waitForTimeout(6000);
      for (const y of [0, 2200, 5000, 8000, 12000, 16000]) {
        await page.evaluate((v) => window.scrollTo(0, v), y);
        await page.waitForTimeout(1500);
        let layers: L[] = [];
        const fresh = new Promise<void>((res) => {
          const h = (e: { layers?: L[] }) => {
            if (e.layers) {
              layers = e.layers;
              cdp.off("LayerTree.layerTreeDidChange", h);
              res();
            }
          };
          cdp.on("LayerTree.layerTreeDidChange", h);
        });
        await cdp.send("LayerTree.enable");
        await Promise.race([fresh, page.waitForTimeout(3000)]);
        const drawing = layers.filter((l) => l.drawsContent);
        const counts: Record<string, number> = {};
        let area = 0;
        let bigArea = 0;
        for (const l of drawing) {
          area += l.width * l.height;
          if (l.width * l.height > 390 * 900) bigArea += l.width * l.height;
          let why = "?";
          try {
            const r = (await cdp.send("LayerTree.compositingReasons", { layerId: l.layerId })) as { compositingReasonIds?: string[] };
            why = (r.compositingReasonIds ?? [])[0] ?? "-";
          } catch {}
          counts[why] = (counts[why] ?? 0) + 1;
        }
        const canv = await page.evaluate(() => [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height}`).join(","));
        console.log(`DIAG ${name} esc=${escena} y=${y} capas=${drawing.length} area=${(area / 1e6).toFixed(1)}M grandes=${(bigArea / 1e6).toFixed(1)}M canvas=${canv} ${JSON.stringify(counts)}`);
        await cdp.send("LayerTree.disable");
        if (escena === "0" && [0, 2200, 5000].includes(y)) await page.screenshot({ path: `diag-shots/${name}-${y}.png` });
      }
      console.log(`DIAG ${name} esc=${escena} errores=${JSON.stringify(errors)}`);
      await ctx.close();
    });
  }
}
