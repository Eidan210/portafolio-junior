import { chromium, devices, test } from "@playwright/test";
import { buddyUiCopy, navCopy, projectsCopy } from "../src/data/ui";

const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

const emit = (tag: string, buf: Buffer) => {
  const b64 = buf.toString("base64");
  for (let i = 0, n = 0; i < b64.length; i += 6000, n++) console.log(`IMG${tag} ${n} ${b64.slice(i, i + 6000)}`);
};

const open = async (opts: object, url: string) => {
  const browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
  await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
  await page.goto(url);
  await page.waitForTimeout(2500);
  return { browser, page };
};

for (const [dev, opts] of [["cel", phone], ["esc", desk]] as const) {
  for (const deco of ["xmas", "halloween", "normal"] as const) {
    test(`tema ${deco} ${dev}`, async () => {
      const { browser, page } = await open(opts, `http://localhost:4182/?escena=0&deco=${deco}`);
      const shot = async (tag: string) => {
        await page.waitForTimeout(1500);
        emit(`${deco}-${tag}-${dev}`, await page.screenshot({ type: "jpeg", quality: 72, scale: "css" }));
      };
      await shot("inicio");
      for (const id of ["sobre-mi", "stack", "proyectos", "contacto"]) {
        await page.evaluate((s) => { const el = document.getElementById(s)!; scrollTo(0, el.getBoundingClientRect().top + scrollY - 40); }, id);
        await shot(id);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(600);
      const nav = page.getByRole("navigation", { name: navCopy.mainNavAria });
      if (dev === "cel") await nav.getByRole("button", { name: navCopy.openNavAria }).click();
      else await nav.hover();
      await shot("isla");
      console.log(`DIAG ${deco} ${dev} data-deco=${await page.locator("html").getAttribute("data-deco")}`);
      await browser.close();
    });
  }
  test(`buddy isla ${dev}`, async () => {
    const { browser, page } = await open(opts, `http://localhost:4182/?escena=0&deco=xmas#proyecto-campuscontrol`);
    const shot = async (tag: string) => {
      await page.waitForTimeout(1800);
      emit(`buddy-${tag}-${dev}`, await page.screenshot({ type: "jpeg", quality: 72, scale: "css" }));
    };
    await page.locator("#proyecto-campuscontrol").getByRole("button", { name: projectsCopy.whatBuddySays }).click();
    await shot("explica");
    if (dev === "cel") {
      await page.getByRole("button", { name: buddyUiCopy.openMenu }).first().click({ force: true });
      await page.waitForTimeout(400);
      if (!(await page.getByText(buddyUiCopy.helpTitle).first().isVisible())) await page.getByRole("button", { name: buddyUiCopy.openMenu }).first().click({ force: true });
      await shot("menu");
    }
    await browser.close();
  });
}
