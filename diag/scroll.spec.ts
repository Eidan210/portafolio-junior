import { chromium, devices, test } from "@playwright/test";

const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const targets = [["etq", "#proyecto-campuscontrol"], ["num", "#sobre-mi .section-heading"]] as const;

for (const [dev, opts] of [["cel", phone], ["esc", desk]] as const)
  for (const [port, name] of [[4181, "antes"], [4182, "despues"]] as const) {
    test(`revision ${dev} ${name}`, async () => {
      const browser = await chromium.launch({ channel: "chrome" });
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
      await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
      await page.goto(`http://localhost:${port}/?escena=0`);
      await page.waitForTimeout(1500);
      for (const [tag, sel] of targets) {
        const el = page.locator(sel).first();
        await el.scrollIntoViewIfNeeded();
        await page.waitForTimeout(2500);
        const box = (await el.boundingBox())!;
        const sy = await page.evaluate(() => scrollY);
        const vw = opts.viewport!.width;
        const x = Math.max(0, box.x - 16);
        const buf = await page.screenshot({ type: "jpeg", quality: 75, fullPage: true, clip: { x, y: box.y + sy - 16, width: Math.min(box.width + 32, vw - x), height: box.height + 32 } });
        const b64 = buf.toString("base64");
        for (let i = 0, n = 0; i < b64.length; i += 6000, n++) console.log(`IMG${tag}-${dev}-${name} ${n} ${b64.slice(i, i + 6000)}`);
      }
      await browser.close();
    });
  }
