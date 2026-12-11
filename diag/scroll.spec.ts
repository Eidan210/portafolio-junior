import { chromium, devices, test } from "@playwright/test";

const ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const { defaultBrowserType: _b, ...desktop } = devices["Desktop Chrome"];

const SITES = [
  { name: "antes", port: 4181 },
  { name: "atlas", port: 4182 },
];
for (const run of [1, 2, 3]) for (const site of SITES) {
  test(`traza ${site.name} ${run}`, async () => {
    const browser = await chromium.launch({ channel: "chrome", args: ARGS });
    const ctx = await browser.newContext({ ...desktop, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      try { sessionStorage.setItem("portafolio.skip-intro", "1"); } catch {}
    });
    await page.goto(`http://localhost:${site.port}/?escena=1&q=media`);
    await page.locator(".scene-stage[data-ready]").waitFor({ state: "attached", timeout: 90_000 });
    await page.locator('.dock-tile[data-dock="monitor"]').click();
    const win = page.locator("dialog[open]");
    await win.waitFor();
    await page.waitForTimeout(1500);
    await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "blink", "cc", "gpu", "viz"] });
    await win.locator('a[href="#proyectos"]').click();
    const t0 = Date.now();
    await page.waitForFunction(() => scrollY > 4000, null, { timeout: 30_000 }).catch(() => {});
    console.log(`DIAG ${site.name} llegó en ${Date.now() - t0}ms`);
    await page.waitForTimeout(500);
    const buf = await browser.stopTracing();
    const trace = JSON.parse(buf.toString()) as { traceEvents: { name: string; ph: string; dur?: number; tid: number; pid: number; args?: { name?: string; data?: { url?: string; functionName?: string } } }[] };
    const ev = trace.traceEvents;
    const threads = new Map<string, string>();
    for (const e of ev) if (e.ph === "M" && e.name === "thread_name") threads.set(`${e.pid}:${e.tid}`, e.args?.name ?? "?");
    const totals = new Map<string, number>();
    for (const e of ev) {
      if (e.ph !== "X" || !e.dur) continue;
      const th = threads.get(`${e.pid}:${e.tid}`) ?? "?";
      if (!/CrRendererMain|Compositor|CrGpuMain|VizCompositor|Raster/.test(th)) continue;
      let key = `${th} ${e.name}`;
      if (e.name === "FunctionCall") key += ` ${e.args?.data?.functionName || "?"} ${(e.args?.data?.url || "").split("/").pop()}`;
      totals.set(key, (totals.get(key) ?? 0) + e.dur / 1000);
    }
    const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
    for (const [k, ms] of top) console.log(`DIAG ${site.name} ${ms.toFixed(0)}ms ${k}`);
    // Tareas largas del hilo principal, en orden.
    const longs = ev.filter((e) => e.ph === "X" && e.name === "RunTask" && (e.dur ?? 0) > 300_000 && /CrRendererMain/.test(threads.get(`${e.pid}:${e.tid}`) ?? ""));
    console.log(`DIAG ${site.name} tareas>300ms: ${longs.map((e) => Math.round((e.dur ?? 0) / 1000)).join(",")}`);
    await browser.close();
  });
}
