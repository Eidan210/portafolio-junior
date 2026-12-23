// Utilidades compartidas del sitio: muelles, tiempo y preferencia de movimiento.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const esCelular = () => innerWidth < 760;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Un paso de muelle (semi-implícito, estable): `s` = {x, v}. */
export function muelle(s, meta, dt, k = 170, c = 22) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (-k * (s.x - meta) - c * s.v) * h; s.x += s.v * h; }
  return s.x;
}

/** Curva CSS `linear()` de un muelle real: la misma física en animaciones que corren fuera del hilo principal. */
export function curva(k = 260, c = 26, dur = 0.6) {
  const s = { x: 0, v: 0 }, pts = ["0"], N = 36;
  for (let i = 1; i <= N; i++) { muelle(s, 1, dur / N, k, c); pts.push((i === N ? 1 : s.x).toFixed(4)); }
  const css = `linear(${pts.join(",")})`;
  return CSS.supports?.("transition-timing-function", css) ? css : "cubic-bezier(.22,1,.36,1)";
}
export const SUAVE = curva(210, 26, 0.62);
export const VIVO = curva(330, 23, 0.62);

/** Anima y deja el estado final puesto; con movimiento reducido, salta al final. */
export function animar(el, cuadros, op) {
  const a = el.animate(cuadros, { fill: "both", ...op, duration: quieto ? 1 : op.duration, delay: quieto ? 0 : op.delay || 0 });
  return a.finished.catch(() => {}).then(() => a);
}

let tramo = 0;
/** Suelta el hilo hasta el próximo cuadro si ya van unos milisegundos: lo pesado se monta por tramos y la página sigue bajando sin tirones. */
export const respiro = () => performance.now() - tramo < 7 ? null : new Promise((ok) => { const sigue = () => { tramo = performance.now(); ok(); }, tope = setTimeout(sigue, 80); requestAnimationFrame(() => { clearTimeout(tope); setTimeout(sigue); }); });
