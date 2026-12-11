import { test } from "@playwright/test";

// Diagnóstico temporal: capas compuestas y memoria al bajar por la página en un teléfono (390×844, DPR 3).
for (const [name, base] of [
  ["antes-pr9", "http://localhost:4181/"],
  ["main", "http://localhost:4182/"],
] as const) {
  for (const escena of ["0", "1"]) {
    test(`${name} escena=${escena}`, async ({ browser }) => {
      test.setTimeout(240_000);
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        locale: "es-CO",
        reducedMotion: "no-preference",
      });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("LayerTree.enable");
      let layers: { layerId: string; width: number; height: number; drawsContent: boolean; offsetX: number; offsetY: number }[] = [];
      cdp.on("LayerTree.layerTreeDidChange", (e) => {
        if (e.layers) layers = e.layers as typeof layers;
      });
      await page.goto(`${base}?escena=${escena}`);
      await page.waitForTimeout(6000);
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (const y of [0, 700, 1400, 2200, 3200, 4500, 6000, 8000, 10000, total]) {
        if (y > total) continue;
        await page.evaluate((v) => window.scrollTo(0, v), y);
        await page.waitForTimeout(1500);
        layers = [];
        await cdp.send("LayerTree.disable");
        const fresh = new Promise<void>((res) => {
          const h = (e: { layers?: unknown[] }) => {
            if (e.layers) {
              cdp.off("LayerTree.layerTreeDidChange", h);
              res();
            }
          };
          cdp.on("LayerTree.layerTreeDidChange", h);
        });
        await cdp.send("LayerTree.enable");
        await Promise.race([fresh, page.waitForTimeout(3000)]);
        const info = await page.evaluate(() => ({
          below: document.documentElement.classList.contains("xmas-below-hero"),
          nodes: document.getElementsByTagName("*").length,
          anims: document.getAnimations().filter((a) => a.playState === "running").length,
          heap: Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6),
          canvases: [...document.querySelectorAll("canvas")].map((c) => `${c.width}x${c.height}`).join(","),
        }));
        const drawing = layers.filter((l) => l.drawsContent);
        const px = drawing.reduce((s, l) => s + l.width * l.height * 9, 0);
        const big = [...drawing].sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 10);
        const named: string[] = [];
        for (const l of big) {
          let why = "";
          try {
            const r = (await cdp.send("LayerTree.compositingReasons", { layerId: l.layerId })) as { compositingReasonIds?: string[] };
            why = (r.compositingReasonIds ?? []).slice(0, 3).join("|");
          } catch {
            why = "?";
          }
          named.push(`${Math.round(l.width)}x${Math.round(l.height)}@${Math.round(l.offsetY)}[${why}]`);
        }
        console.log(
          `DIAG ${name} esc=${escena} y=${y}/${total} below=${info.below} layers=${drawing.length} areaMB@dpr3=${Math.round((px * 4) / 1e6)} nodes=${info.nodes} anims=${info.anims} heap=${info.heap}MB canvas=${info.canvases} big=${named.join(" ")}`,
        );
      }
      await ctx.close();
    });
  }
}
