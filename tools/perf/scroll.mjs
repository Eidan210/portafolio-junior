/**
 * Fluidez del scroll en Chrome real, con la CPU ralentizada 4× (CDP).
 *
 * Por cada dispositivo (escritorio 1440×900 y móvil iPhone 13) abre la página con
 * movimiento completo y sin intro, espera 1 s y durante 8 s envía una rueda de
 * 120 px cada 16 ms. El recorrido va y vuelve (abajo y arriba) para que el scroll
 * dure toda la ventana. Mide:
 *  - fotogramas: intervalos de requestAnimationFrame. Fps medio = 1000 / media del
 *    intervalo; fps p5 = 1000 / p95 del intervalo (lo que cumple el 95 % de los fotogramas);
 *  - fotogramas largos: entradas 'long-animation-frame' (o 'longtask' si el navegador
 *    no tiene LoAF) de más de 50 ms y de más de 100 ms, con su duración total.
 * Repite cada dispositivo tres veces y publica la mediana.
 *
 * Uso: node tools/perf/scroll.mjs <url-base> <salida.json>
 * Necesita Chrome instalado (`channel: "chrome"`), igual que las pruebas e2e.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Resuelve @playwright/test desde el package.json del repo, sea cual sea la carpeta desde la que se ejecute.
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium, devices } = require("@playwright/test");

const REPETICIONES = 3;
const VENTANA_MS = 8000;
const RUEDA_CADA_MS = 16;
const RUEDA_PX = 120;
const CPU_RATE = 4;
const ASENTAMIENTO_MS = 1000;
const OBJETIVO_FPS = { escritorio: 40, movil: 45 };

const DISPOSITIVOS = {
  escritorio: { viewport: { width: 1440, height: 900 } },
  // El descriptor de iPhone trae `defaultBrowserType` (solo lo usa el runner de Playwright): fuera.
  movil: (({ defaultBrowserType: _ignorado, ...opciones }) => opciones)(devices["iPhone 13"]),
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const mediana = (valores) => {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
};

/** Percentil por rango más próximo sobre una lista ya ordenada. */
const percentil = (ordenados, p) => ordenados[Math.min(ordenados.length - 1, Math.ceil(p * ordenados.length) - 1)];

/** Se ejecuta en la página: arranca el registro de fotogramas y de tareas largas. */
function iniciarMedida() {
  const tipos = PerformanceObserver.supportedEntryTypes || [];
  const api = tipos.includes("long-animation-frame") ? "long-animation-frame" : "longtask";
  const observador = new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) medida.entradas.push({ inicio: e.startTime, duracion: e.duration });
  });
  const medida = { activa: true, api, t0: performance.now(), t1: 0, fotogramas: [], entradas: [], observador };
  observador.observe({ type: api, buffered: false });
  window.__medidaScroll = medida;
  const frame = (t) => {
    if (!medida.activa) return;
    medida.fotogramas.push(t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Se ejecuta en la página: detiene el registro y devuelve los datos crudos. */
async function detenerMedida() {
  const medida = window.__medidaScroll;
  medida.activa = false;
  medida.t1 = performance.now();
  // Las entradas llegan en lotes: se recogen las pendientes y se da un margen antes de desconectar.
  for (const e of medida.observador.takeRecords()) medida.entradas.push({ inicio: e.startTime, duracion: e.duration });
  await new Promise((resolve) => setTimeout(resolve, 300));
  medida.observador.disconnect();
  return { api: medida.api, t0: medida.t0, t1: medida.t1, fotogramas: medida.fotogramas, entradas: medida.entradas };
}

/** Lee la posición de scroll y el máximo, sin efectos. */
const leerScroll = () => ({
  y: window.scrollY,
  max: document.documentElement.scrollHeight - window.innerHeight,
});

/**
 * Rueda de 120 px cada 16 ms, de ida y vuelta, durante `ventanaMs`. No se espera el acuse de cada
 * rueda: con la CPU ralentizada tarda cientos de milisegundos y el ritmo real caería a unas pocas por segundo.
 */
async function recorrer(page, ventanaMs) {
  const { width, height } = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  const enviadas = [];
  let direccion = 1;
  let ruedas = 0;
  let trayecto = 0;
  let previo = 0;
  const inicio = Date.now();
  let siguiente = inicio;
  while (Date.now() - inicio < ventanaMs) {
    // Muestreo cada 8 ruedas (~130 ms): decide cuándo dar la vuelta sin depender de cuánto mueve cada rueda.
    if (ruedas % 8 === 0) {
      const s = await page.evaluate(leerScroll);
      trayecto += Math.abs(s.y - previo);
      previo = s.y;
      if (s.y <= 2) direccion = 1;
      else if (s.y >= s.max - 2) direccion = -1;
    }
    enviadas.push(page.mouse.wheel(0, direccion * RUEDA_PX));
    ruedas++;
    siguiente += RUEDA_CADA_MS;
    const espera = siguiente - Date.now();
    if (espera > 0) await sleep(espera);
  }
  await Promise.all(enviadas);
  return { ruedas, trayecto };
}

/** Resume los datos crudos de una repetición. */
function resumir(datos, rueda) {
  const f = datos.fotogramas.filter((t) => t >= datos.t0 && t <= datos.t1);
  const intervalos = [];
  for (let i = 1; i < f.length; i++) intervalos.push(f[i] - f[i - 1]);
  const ordenados = [...intervalos].sort((a, b) => a - b);
  const media = intervalos.reduce((suma, d) => suma + d, 0) / Math.max(1, intervalos.length);
  const largos = datos.entradas.filter((e) => e.inicio >= datos.t0 && e.inicio <= datos.t1);
  const mas50 = largos.filter((e) => e.duracion > 50);
  return {
    api: datos.api,
    fotogramas: f.length,
    fpsMedio: 1000 / media,
    fpsP5: 1000 / percentil(ordenados, 0.95),
    largos50: mas50.length,
    largos100: largos.filter((e) => e.duracion > 100).length,
    duracionLargos50Ms: mas50.reduce((suma, e) => suma + e.duracion, 0),
    // Control cruzado con el propio rAF: intervalos por encima de 50 y 100 ms.
    intervalos50: intervalos.filter((d) => d > 50).length,
    intervalos100: intervalos.filter((d) => d > 100).length,
    ruedas: rueda.ruedas,
    pxRecorridos: Math.round(rueda.trayecto),
  };
}

const METRICAS = ["fpsMedio", "fpsP5", "largos50", "largos100", "duracionLargos50Ms", "intervalos50", "intervalos100", "pxRecorridos"];

/** Una repetición: página nueva, intro saltada, CPU ralentizada, 8 s de scroll. */
async function medirUna(browser, url, opciones) {
  const contexto = await browser.newContext({ ...opciones, locale: "es-CO", reducedMotion: "no-preference" });
  try {
    await contexto.addInitScript(() => {
      try {
        window.sessionStorage.setItem("portafolio.skip-intro", "1");
      } catch {
        /* sin almacenamiento: la intro se verá, pero la medida sigue siendo válida */
      }
    });
    const pagina = await contexto.newPage();
    await pagina.goto(url, { waitUntil: "load" });
    const cdp = await contexto.newCDPSession(pagina);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_RATE });
    await sleep(ASENTAMIENTO_MS);
    await pagina.evaluate(iniciarMedida);
    const rueda = await recorrer(pagina, VENTANA_MS);
    const datos = await pagina.evaluate(detenerMedida);
    return resumir(datos, rueda);
  } finally {
    await contexto.close();
  }
}

const [, , urlBase, salida] = process.argv;
if (!urlBase || !salida) {
  console.error("Uso: node tools/perf/scroll.mjs <url-base> <salida.json>");
  process.exit(1);
}

const navegador = await chromium.launch({ channel: "chrome" });
const resultados = {};
try {
  for (const [nombre, opciones] of Object.entries(DISPOSITIVOS)) {
    const repeticiones = [];
    for (let i = 1; i <= REPETICIONES; i++) {
      const r = await medirUna(navegador, urlBase, opciones);
      repeticiones.push(r);
      console.log(`${nombre} ${i}/${REPETICIONES}: ${r.fpsMedio.toFixed(1)} fps medio, ${r.largos100} fotogramas >100 ms`);
    }
    const medianas = Object.fromEntries(METRICAS.map((m) => [m, mediana(repeticiones.map((r) => r[m]))]));
    resultados[nombre] = { repeticiones, mediana: medianas };
  }
} finally {
  await navegador.close();
}

const informe = {
  fecha: new Date().toISOString(),
  url: urlBase,
  configuracion: { ventanaMs: VENTANA_MS, ruedaCadaMs: RUEDA_CADA_MS, ruedaPx: RUEDA_PX, cpuRate: CPU_RATE, repeticiones: REPETICIONES },
  dispositivos: resultados,
};
await mkdir(dirname(salida), { recursive: true });
await writeFile(salida, `${JSON.stringify(informe, null, 2)}\n`);

// Tabla de consola: medianas y objetivo (escritorio ≥ 40 fps, móvil ≥ 45 fps, ningún fotograma > 100 ms).
const celda = (n, d = 1) => n.toFixed(d).padStart(7);
console.log("");
console.log("dispositivo  fps medio  fps p5  >50 ms  >100 ms  dur. >50 ms  objetivo");
for (const [nombre, { mediana: m }] of Object.entries(resultados)) {
  const cumple = m.fpsMedio >= OBJETIVO_FPS[nombre] && m.largos100 === 0;
  console.log(
    `${nombre.padEnd(11)}  ${celda(m.fpsMedio)}  ${celda(m.fpsP5)}  ${celda(m.largos50, 0)}  ${celda(m.largos100, 0)}  ${celda(m.duracionLargos50Ms, 0)} ms  ${cumple ? "cumple" : "no cumple"}`,
  );
}
console.log(`API de fotogramas largos: ${Object.values(resultados)[0].repeticiones[0].api}. JSON: ${salida}`);
