import { chromium, devices, test } from "@playwright/test";

const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];

for (const run of [1, 2])
  for (const [port, name] of [[4181, "main"], [4182, "ruta"]] as const) {
    test(`ritmo ${name} ${run}`, async () => {
      const browser = await chromium.launch({ channel: "chrome" });
      const ctx = await browser.newContext(phone);
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
      await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
      await page.goto(`http://localhost:${port}/?escena=0`);
      await page.waitForTimeout(2000);
      const res = await page.evaluate(async () => {
        const el = document.getElementById("stack")!;
        scrollTo({ top: el.offsetTop - 200, behavior: "instant" });
        const head = document.querySelector("#stack h2")!.parentElement!;
        const t0 = performance.now();
        let frames = 0, worst = 0, last = t0, shown = -1;
        await new Promise<void>((done) => {
          const tick = (t: number) => {
            frames++; worst = Math.max(worst, t - last); last = t;
            if (shown < 0 && getComputedStyle(head).opacity === "1") shown = t - t0;
            if (t - t0 < 4000) requestAnimationFrame(tick); else done();
          };
          requestAnimationFrame(tick);
        });
        const snow = [...document.querySelectorAll("canvas")].map((c) => `${c.className}:${c.width}x${c.height}`).join(",");
        return `frames=${frames} peor=${Math.round(worst)}ms cabecera=${Math.round(shown)}ms lienzos=${snow}`;
      });
      console.log(`DIAG ${name}${run} ${res}`);
      await browser.close();
    });
  }
