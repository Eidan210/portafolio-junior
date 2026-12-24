// Capturas y tiempos por cuadro de dos builds: nuevo (4180) y el publicado (4181). Solo para revisar antes de publicar.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const NUEVO = "https://eidan210.github.io/portafolio-junior/", VIEJO = "http://localhost:4181/";
fs.mkdirSync("publico", { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const TAM = { pc: { viewport: { width: 1440, height: 900 } }, cel: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1.25 } };
const notas = [];
const apunta = (t) => { notas.push(t); console.log(t); };
const ve = (p, id, k = 0) => p.evaluate(([i, q]) => { const s = document.getElementById(i), r = s.getBoundingClientRect(), y = r.top + scrollY; scrollTo({ top: y + Math.max(0, r.height - innerHeight) * q, behavior: "instant" }); }, [id, k]);
const foto = async (p, n) => { await p.screenshot({ path: `publico/${n}.jpg`, type: "jpeg", quality: 58, timeout: 120000 }).catch((e) => apunta(`sin foto ${n}: ${e.message.split("\n")[0]}`)); };
const SEC = [["elige", 0], ["carnet", 0], ["sobre", 0.3], ["trayectoria", 0.02], ["trayectoria", 0.45], ["trayectoria", 0.98], ["stack", 0], ["stack", 1], ["proyecto", 0], ["contacto", 0], ["contacto", 1]];

async function recorre(t, l, tres) {
  const c = await b.newContext({ ...TAM[t], locale: "es-CO", reducedMotion: "no-preference" }), p = await c.newPage(), pre = `${t}-${l}${tres ? "" : "-sin3d"}`;
  p.setDefaultTimeout(120000);
  p.on("pageerror", (e) => apunta(`${pre} ERROR ${e.message}`));
  p.on("response", (r) => { if (r.status() >= 400) apunta(`${pre} ${r.status()} ${r.url()}`); });
  await p.goto(`${NUEVO}?lang=${l}${tres ? "&3d=1" : ""}`);
  if (tres) await p.waitForSelector("#inicio[data-lista]", { timeout: 150000 }).catch(() => apunta(`${pre} portada sin lista`));
  await p.waitForTimeout(3500); await foto(p, `${pre}-00-inicio`);
  await p.locator("[data-abre-isla]:visible").first().click(); await p.waitForTimeout(3000); await foto(p, `${pre}-01-isla`); await p.keyboard.press("Escape");
  let i = 2;
  for (const [id, k] of SEC) { await ve(p, id, k); await p.waitForTimeout(id === "trayectoria" || id === "carnet" ? 5000 : 3500); await foto(p, `${pre}-${String(i++).padStart(2, "0")}-${id}-${k}`); }
  await p.evaluate(() => scrollTo({ top: 1e9, behavior: "instant" })); await p.waitForTimeout(1500); await foto(p, `${pre}-20-pie`);
  apunta(`${pre} ancho de más: ${await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
  if (!tres) {
    // La charla: el 3, 2, 1 y una lámina.
    await p.evaluate(() => { const f = document.querySelector("#fija"); window.vistos = []; new MutationObserver(() => f.dataset.cuenta && vistos.push(f.dataset.cuenta)).observe(f, { attributes: true, attributeFilter: ["data-cuenta"] }); });
    await ve(p, "proyectos", 0.5); await p.waitForSelector("#fija[data-cuenta]", { timeout: 30000 }).catch(() => {}); await foto(p, `${pre}-21-cuenta`);
    await p.waitForTimeout(7000); await foto(p, `${pre}-22-charla`); apunta(`${pre} cuenta: ${await p.evaluate(() => vistos.join(" "))}`);
    await p.waitForTimeout(6000); await foto(p, `${pre}-23-charla`);
  }
  await c.close();
}
async function resumen(t, r) {
  const c = await b.newContext(TAM[t]), p = await c.newPage(); p.on("pageerror", (e) => apunta(`${t} ${r} ERROR ${e.message}`)); p.on("response", (x) => { if (x.status() >= 400) apunta(`${t} ${r} ${x.status()} ${x.url()}`); });
  p.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") apunta(`${t} ${r} ${m.text().slice(0, 160)}`); });
  await p.goto(NUEVO + r + "/"); await p.waitForTimeout(1500); await p.screenshot({ path: `publico/${t}-${r}.jpg`, type: "jpeg", quality: 62, fullPage: true }); await c.close();
}
/** Tiempo por cuadro mientras se baja por toda la página, sin escena de la portada, en los dos builds. */
async function mide(nombre, url, t) {
  const c = await b.newContext({ ...TAM[t], locale: "es-CO" }), p = await c.newPage(); p.setDefaultTimeout(120000); await p.goto(url); await p.waitForTimeout(4000);
  const r = await p.evaluate(async () => {
    const ds = {}, ids = ["elige", "carnet", "sobre", "trayectoria", "stack", "proyecto", "contacto"];
    for (const id of ids) {
      const s = document.getElementById(id), y0 = s.getBoundingClientRect().top + scrollY, L = Math.max(s.offsetHeight - innerHeight, 300); const d = []; let a = performance.now(); const t0 = a;
      while (performance.now() - t0 < 4000) { await new Promise(requestAnimationFrame); const n = performance.now(); d.push(n - a); a = n; scrollTo({ top: y0 + L * Math.min(1, (n - t0) / 4000), behavior: "instant" }); }
      d.sort((x, y) => x - y); ds[id] = [d[d.length >> 1], d[Math.floor(d.length * 0.95)], d.at(-1)].map((v) => Math.round(v)).join("/");
    }
    return ds;
  });
  apunta(`TIEMPOS ${t} ${nombre} (mediana/p95/máx ms) ${JSON.stringify(r)}`); await c.close();
}
const seguro = async (n, f) => { try { await f(); } catch (e) { apunta(`FALLO ${n}: ${e.message.split("\n")[0]}`); } };
for (const [t, r] of [["pc", "resumen"], ["cel", "summary"]]) await seguro(`${t} ${r}`, () => resumen(t, r));
for (const [t, l] of [["pc", "en"], ["cel", "es"]]) await seguro(`${t} ${l} sin3d`, () => recorre(t, l, false));
for (const [t, l] of [["pc", "es"], ["cel", "en"]]) await seguro(`${t} ${l} 3d`, () => recorre(t, l, true));
await seguro("pie", async () => { const p = await b.newPage(); await p.goto(NUEVO); await p.getByRole("link", { name: "Ver la versión anterior" }).click(); await p.waitForSelector("#proyectos", { state: "attached", timeout: 60000 }); apunta("pie lleva a " + p.url()); });
fs.writeFileSync("publico/notas.txt", notas.join("\n"));
await b.close();
