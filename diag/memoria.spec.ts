import { test } from "@playwright/test";

// Diagnóstico temporal: qué elementos se vuelven capas compuestas en un teléfono (390×844, DPR 3) y por qué.
type L = { layerId: string; parentLayerId?: string; backendNodeId?: number; width: number; height: number; drawsContent: boolean };
for (const [name, base] of [["main", "http://localhost:4182/"]] as const) {
  test(`${name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "es-CO", reducedMotion: "no-preference" });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("DOM.enable");
    await page.goto(`${base}?escena=0`);
    await page.waitForTimeout(6000);
    for (const y of [0, 2200, 8000]) {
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
      const byReason = new Map<string, { n: number; area: number }>();
      const rows: { area: number; desc: string }[] = [];
      for (const l of drawing) {
        let why = "?";
        try {
          const r = (await cdp.send("LayerTree.compositingReasons", { layerId: l.layerId })) as { compositingReasonIds?: string[] };
          why = (r.compositingReasonIds ?? []).join("|") || "-";
        } catch {}
        const k = byReason.get(why) ?? { n: 0, area: 0 };
        k.n++;
        k.area += l.width * l.height;
        byReason.set(why, k);
        let node = "";
        if (l.backendNodeId) {
          try {
            const { nodeIds } = (await cdp.send("DOM.pushNodesByBackendIdsToFrontend", { backendNodeIds: [l.backendNodeId] })) as { nodeIds: number[] };
            const id = nodeIds[0];
            if (id) {
              const { node: n } = (await cdp.send("DOM.describeNode", { nodeId: id })) as { node: { localName: string; pseudoType?: string; attributes?: string[] } };
              const a = n.attributes ?? [];
              const get = (k: string) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ""; };
              node = `${n.localName}${n.pseudoType ? "::" + n.pseudoType : ""}${get("id") ? "#" + get("id") : ""}.${(get("class") ?? "").split(/\s+/).slice(0, 4).join(".")}`;
            }
          } catch {}
        }
        rows.push({ area: l.width * l.height, desc: `${Math.round(l.width)}x${Math.round(l.height)} ${why} ${node.slice(0, 120)}` });
      }
      console.log(`DIAG y=${y} layers=${drawing.length} area(css px)=${Math.round(rows.reduce((s, r) => s + r.area, 0) / 1e6)}M`);
      for (const [k, v] of [...byReason].sort((a, b) => b[1].area - a[1].area)) console.log(`DIAG   reason ${k}: n=${v.n} area=${(v.area / 1e6).toFixed(2)}M`);
      for (const r of rows.sort((a, b) => b.area - a.area).slice(0, 25)) console.log(`DIAG   ${r.desc}`);
      // muestra de capas pequeñas por overlap
      const small = rows.filter((r) => /Overlap|Squash/.test(r.desc)).slice(-15);
      for (const r of small) console.log(`DIAG   ovl ${r.desc}`);
      await cdp.send("LayerTree.disable");
    }
    await ctx.close();
  });
}
