import { chromium, devices, test } from "@playwright/test";

const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

for (const [dev, opts, h] of [["cel", phone, 760], ["esc", desk, 640]] as const)
  for (const [port, name] of [[4181, "antes"], [4182, "despues"]] as const) {
    test(`stack ${dev} ${name}`, async () => {
      const browser = await chromium.launch({ channel: "chrome" });
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
      await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
      await page.goto(`http://localhost:${port}/?escena=0`);
      await page.waitForTimeout(1500);
      await page.locator("#stack ul").first().scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollBy(0, -40));
      await page.waitForTimeout(2500);
      const box = (await page.locator("#stack ul").first().boundingBox())!;
      const sy = await page.evaluate(() => scrollY);
      const vw = opts.viewport!.width;
      const x = Math.max(0, box.x - 12);
      const buf = await page.screenshot({ type: "jpeg", quality: 72, fullPage: true, clip: { x, y: box.y + sy - 30, width: Math.min(box.width + 24, vw - x), height: h } });
      const b64 = buf.toString("base64");
      for (let i = 0, n = 0; i < b64.length; i += 6000, n++) console.log(`IMG${dev}-${name} ${n} ${b64.slice(i, i + 6000)}`);
      await browser.close();
    });
  }
