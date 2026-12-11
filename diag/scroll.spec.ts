import { devices, test } from "@playwright/test";

test.use({
  launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
});
const { defaultBrowserType: _b, ...desktop } = devices["Desktop Chrome"];
test.use({ ...desktop, viewport: { width: 1440, height: 900 } });

const SITES = [
  { name: "antes", port: 4181 },
  { name: "despues", port: 4182 },
];
for (const site of SITES) {
  for (const run of [1, 2, 3]) {
    test(`${site.name} ${run}`, async ({ page }) => {
      await page.addInitScript(() => {
        try { sessionStorage.setItem("portafolio.skip-intro", "1"); } catch {}
        const w = window as unknown as { __frames: number };
        w.__frames = 0;
        const tick = () => { w.__frames++; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      await page.goto(`http://localhost:${site.port}/?escena=1&q=media`);
      await page.locator(".scene-stage[data-ready]").waitFor({ state: "attached", timeout: 90_000 });
      await page.locator('.dock-tile[data-dock="monitor"]').click();
      const win = page.locator("dialog[open]");
      await win.waitFor();
      await page.waitForTimeout(1500);
      const link = win.locator('a[href="#proyectos"]');
      await link.click();
      const t0 = Date.now();
      const rows: string[] = [];
      while (Date.now() - t0 < 12_000) {
        const s = await page.evaluate(() => {
          const p = document.getElementById("proyectos")!.getBoundingClientRect();
          const h = document.documentElement;
          const w = window as unknown as { __frames: number };
          return `y=${Math.round(scrollY)} pTop=${Math.round(p.top)} hash=${location.hash} ov=${h.style.overflow || "-"} cov=${h.hasAttribute("data-scene-covered") ? 1 : 0} cam=${h.hasAttribute("data-scene-cam") ? 1 : 0} dlg=${document.querySelector("dialog[open]") ? 1 : 0} f=${w.__frames} act=${document.activeElement?.className.toString().slice(0, 30)}`;
        });
        rows.push(`${Date.now() - t0}ms ${s}`);
        await page.waitForTimeout(400);
      }
      for (const r of rows) console.log(`DIAG ${site.name}${run} ${r}`);
    });
  }
}
