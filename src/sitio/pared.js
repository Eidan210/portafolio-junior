// La pared de casilleros: mide dónde cae cada cosa, carga la escena cuando la sección se acerca y le pasa el ratón, el foco y los toques.
import { $, $$, quieto } from "./util.js";

export function montarPared(gpu) {
  const sec = $("#contacto"), cv = $("#casilleros"), col = $(".canales", sec), let1 = $("#letrero"), mesa = $("#mesaC"), huecos = $$(".nicho", sec); let pared = null, pidiendo = null, antes = "";
  /* El letrero ocupa casilleros enteros: su alto se redondea a la retícula, que mide un sexto de la columna. */
  function encaja() { const c = col.clientWidth / 6; col.style.setProperty("--c", `${c}px`); let1.style.minHeight = ""; let1.style.minHeight = `${Math.ceil((let1.offsetHeight - 1) / c) * c}px`; const s = sec.getBoundingClientRect(), q = col.getBoundingClientRect(); for (const [k, v] of [["--rx", q.left - s.left], ["--ry", q.top - s.top], ["--rc", c]]) sec.style.setProperty(k, `${v}px`); }
  function lee() {
    const s = sec.getBoundingClientRect(), caja = (e) => { const q = e.getBoundingClientRect(); return { x: q.left - s.left, y: q.top - s.top, w: q.width, h: q.height }; }, o = caja(col), ul = caja($("#canales"));
    return { W: Math.round(s.width), H: Math.round(s.height), c: col.clientWidth / 6, x0: o.x, y0: o.y, letrero: caja(let1), reserva: [caja(let1), ul], tapa: [caja(mesa)], canales: huecos.map(caja) };
  }
  encaja(); new ResizeObserver(() => { if (!pared) encaja(); }).observe(sec);
  if (!gpu) return { salta() {}, ola() {}, get escena() { return null; } };
  const carga = () => (pidiendo ??= Promise.all([import("./casilleros.js"), Promise.race([document.fonts.load("800 25px 'Plus Jakarta Sans Variable'").catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))])]).then(async ([m]) => {
    encaja(); antes = JSON.stringify(lee()); const p = await m.crearCasilleros(cv, lee); pared = p; sec.dataset.lista = "";
    const mide = () => { encaja(); const k = JSON.stringify(lee()); if (k !== antes) { antes = k; p.rearma(); } }; new ResizeObserver(mide).observe(sec); mide();
    new IntersectionObserver(([e]) => p.vive(e.isIntersecting)).observe(sec);
    new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { p.empieza(); ob.disconnect(); } }, { rootMargin: "0px 0px -35% 0px" }).observe(sec);
    const punto = (e) => { const s = sec.getBoundingClientRect(); return [e.clientX - s.left, e.clientY - s.top]; };
    if (matchMedia("(hover:hover)").matches && !quieto) { sec.addEventListener("pointermove", (e) => { const libre = !e.target.closest(".mesaC,.canales ul"); cv.style.cursor = p.raton(...punto(e), true) && libre ? "pointer" : ""; }, { passive: true }); sec.addEventListener("pointerleave", () => p.raton(0, 0, false)); }
    cv.addEventListener("click", (e) => p.toca(...punto(e)));
    huecos.forEach((h, i) => { const a = h.parentElement; for (const [n, v] of [["pointerenter", i], ["pointerleave", -1], ["focus", i], ["blur", -1]]) a.addEventListener(n, () => p.mira(v)); });
  }).catch((e) => console.warn("La pared no cargó:", e)));
  let suelta = 0; new IntersectionObserver(([e]) => { clearTimeout(suelta); if (e.isIntersecting) { carga(); pared?.cerca(true); } else suelta = setTimeout(() => pared?.cerca(false), 1500); }, { rootMargin: "90% 0px" }).observe(sec);
  return { salta: (i) => pared?.salta(i), ola: () => pared?.ola(), get escena() { return pared; } };
}
