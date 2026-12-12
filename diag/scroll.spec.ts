import { chromium, devices, test } from "@playwright/test";
import { buddyUiCopy, projectsCopy } from "../src/data/ui";

const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

for (const [dev, opts] of [["cel", phone], ["esc", desk]] as const)
  for (const [port, name] of [[4181, "antes"], [4182, "despues"]] as const) {
    test(`revision ${dev} ${name}`, async () => {
      const browser = await chromium.launch({ channel: "chrome" });
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
      await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
      await page.goto(`http://localhost:${port}/?escena=0#proyecto-campuscontrol`);
      await page.waitForTimeout(2500);
      const shot = async (tag: string) => {
        await page.waitForTimeout(1800);
        const buf = await page.screenshot({ type: "jpeg", quality: 72, scale: "css" });
        const b64 = buf.toString("base64");
        for (let i = 0, n = 0; i < b64.length; i += 6000, n++) console.log(`IMG${tag}-${dev}-${name} ${n} ${b64.slice(i, i + 6000)}`);
      };
      await page.locator("#proyecto-campuscontrol").getByRole("button", { name: projectsCopy.whatBuddySays }).click();
      await shot("explica");
      if (dev === "cel") {
        await page.getByRole("button", { name: buddyUiCopy.openMenu }).first().click({ force: true });
        await page.waitForTimeout(400);
        // Si el toque cerró el panel en vez de abrir el menú, se abre de nuevo.
        if (!(await page.getByText(buddyUiCopy.helpTitle).first().isVisible())) await page.getByRole("button", { name: buddyUiCopy.openMenu }).first().click({ force: true });
        await shot("menu");
      }
      await browser.close();
    });
  }
