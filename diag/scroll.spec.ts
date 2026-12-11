import { chromium, devices, test } from "@playwright/test";

const { defaultBrowserType: _b, ...desktop } = devices["Desktop Chrome"];
const { defaultBrowserType: _p, ...phone } = devices["Pixel 7"];

const DEVICES = [
  { name: "pc", opts: { ...desktop, viewport: { width: 1440, height: 900 } } },
  { name: "cel", opts: phone },
];
// Ritmo de lectura: px por paso y ms entre pasos (lento = alguien leyendo; rápido = deslizando con el dedo).
const PACES = [
  { name: "lento", step: 60, every: 120 },
  { name: "rapido", step: 160, every: 60 },
];

for (const pace of PACES.slice(0, 0))
  for (const dev of DEVICES) {
    test(`comentarios ${dev.name} ${pace.name}`, async () => {
      const browser = await chromium.launch({ channel: "chrome" });
      const ctx = await browser.newContext(dev.opts);
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        try { sessionStorage.setItem("portafolio.skip-intro", "1"); } catch {}
        const t0 = performance.now();
        const seen: string[] = [];
        (window as unknown as { __notes: string[] }).__notes = seen;
        const log = (s: string) => seen.push(`${Math.round(performance.now() - t0)} ${s}`);
        let last = "";
        new MutationObserver(() => {
          const el = document.querySelector(".island-note-text");
          const txt = el?.textContent?.trim() ?? "";
          if (txt && txt !== last) log(`NOTA ${scrollY} ${txt.slice(0, 50)}`);
          last = txt;
        }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      await page.goto("http://localhost:4182/?escena=0");
      await page.waitForTimeout(2500);
      const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const secs = await page.evaluate(() =>
        ["sobre-mi", "stack", "proyectos", "contacto"].map((id) => `${id}=${Math.round(document.getElementById(id)!.getBoundingClientRect().top + scrollY)}/${Math.round(document.getElementById(id)!.offsetHeight)}`).join(" "),
      );
      console.log(`DIAG ${dev.name} ${pace.name} alto=${total} ${secs} mode=${await page.evaluate(() => document.documentElement.className)}`);
      for (let y = 0; y < total; y += pace.step) {
        await page.mouse.wheel(0, pace.step);
        await page.waitForTimeout(pace.every);
      }
      await page.waitForTimeout(3000);
      const notes = await page.evaluate(() => (window as unknown as { __notes: string[] }).__notes);
      for (const n of notes) console.log(`DIAG ${dev.name} ${pace.name} ${n}`);
      await browser.close();
    });
  }

test("foto de la ruta en el celular", async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
  await page.addInitScript(() => { try { sessionStorage.setItem("portafolio.skip-intro", "1"); localStorage.setItem("buddy.muted", "true"); } catch {} });
  for (const [port, name] of [[4181, "main"], [4182, "ruta"]] as const) {
    await page.goto(`http://localhost:${port}/?escena=0`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const el = document.getElementById("stack")!; scrollTo({ top: el.offsetTop - 200, behavior: "instant" }); });
    await page.waitForTimeout(6000);
    console.log(`DIAG foto ${name} y=${await page.evaluate(() => scrollY)} walker=${await page.evaluate(() => { const r = document.querySelector("[data-route-rail] img")?.getBoundingClientRect(); return r ? `${Math.round(r.top)}/${Math.round(r.height)}` : "no"; })}`);
    console.log(`DIAG foto ${name} ` + await page.evaluate(() => {
      const h = document.querySelector("#stack h2");
      const cs = h ? getComputedStyle(h) : null;
      const at = (x: number, y: number) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${String(e.className).slice(0, 40)}` : "-"; };
      const walker = document.querySelector("[data-route-rail] img");
      const wcs = walker ? getComputedStyle(walker) : null;
      let p: Element | null = h; const chain: string[] = [];
      while (p && chain.length < 8) { const c = getComputedStyle(p); chain.push(`${p.tagName}:${c.opacity}:${c.visibility}:${c.transform.slice(0, 30)}`); p = p.parentElement; }
      return `h2top=${Math.round(h?.getBoundingClientRect().top ?? -1)} op=${cs?.opacity} vis=${cs?.visibility} at200,300=${at(200, 300)} at40,${Math.round(walker?.getBoundingClientRect().top ?? 0) + 20}=${at(40, (walker?.getBoundingClientRect().top ?? 0) + 20)} wop=${wcs?.opacity} chain=${chain.join(" > ")}`;
    }));
    const png = await page.screenshot({ clip: { x: 0, y: 60, width: 160, height: 780 } });
    const b = png.toString("base64");
    for (let i = 0; i < b.length; i += 3000) console.log(`IMG${name} ${String(i / 3000).padStart(3, "0")} ${b.slice(i, i + 3000)}`);
  }
  await browser.close();
});
