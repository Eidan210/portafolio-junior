// Las láminas de la charla: una idea por pantalla, con letra enorme. Se dibujan en un canvas y se proyectan en el muro.
import { tr } from "./idioma.js";
export const COL = ["#d97757", "#6a9bcc", "#a9bd8b", "#e0b05f", "#c98bb0", "#7fb8ad"];
const CARA = { "campustech-hub": "coding", "campus-libreria": "looking-left", cafeteria: "happy", "frescura-total-proyecto-java": "thinking", carrera: "dizzy", "taller-java": "clawd", "libreria-jdbc-mvc": "looking-right", campustech: "sunglasses", gastos: "winking" };
export const cara = (p) => (CARA[p.id] === "clawd" ? "clawd" : "clawd-" + (CARA[p.id] ?? "happy"));

const DISP = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", TEXTO = "'Inter Variable', sans-serif", MONO = "ui-monospace, Menlo, Consolas, monospace";
const CREMA = "#f4efe6", TINTA = "#1c0f09", NOCHE = "#12100e";
export const W = 1280, H = 720;

/** Retratos de cada Buddy ya vestido; los dibuja la sala al arrancar. */
export const retratos = [];
const fotos = new Map();
/** Carga y deja lista la imagen; si falla, el tráiler sigue sin ella. */
export function foto(src) {
  if (!fotos.has(src)) { const im = new Image(); im.src = src; fotos.set(src, { im, lista: im.decode().then(() => im, () => null) }); fotos.get(src).lista.then((r) => { fotos.get(src).ok = !!r; }); }
  return fotos.get(src);
}

function parte(g, texto, ancho) { const out = []; let l = ""; for (const w of texto.split(" ")) { if (l && g.measureText(l + " " + w).width > ancho) { out.push(l); l = w; } else l = l ? l + " " + w : w; } if (l) out.push(l); return out; }
/** El cuerpo más grande con el que el texto cabe en `lineas` líneas. */
function encaja(g, texto, ancho, max, min, lineas, peso = 800, fam = DISP) { for (let f = max; ; f -= 4) { g.font = `${peso} ${f}px ${fam}`; const L = parte(g, texto, ancho); if (f <= min || (L.length <= lineas && L.every((l) => g.measureText(l).width <= ancho))) return { f, L }; } }


export function dibuja(g, p, i, b, av, term, sig) {
  const c = COL[i % COL.length]; g.save(); g.textBaseline = "alphabetic"; g.textAlign = "left"; g.letterSpacing = "0px"; g.imageSmoothingEnabled = true;
  ({ titulo, frase, imagen, terminal, piezas, cifra, cierre, sigue, negro: noche, pieza, orbita, revela })[b.k](g, p, c, av, term, i, b, sig); g.restore();
}
const centra = (g, L, f, x, y, alto = 1.02) => L.forEach((l, k) => g.fillText(l, x, y + (k - (L.length - 1) / 2) * f * alto + f * 0.35));

/** El cuerpo más grande que cabe en ese alto. Abajo queda libre: ahí asoma quien habla. */
function cabe(g, t, ancho, max, min, alto) { for (let n = 1; n < 5; n++) { const r = encaja(g, t, ancho, Math.min(max, alto / n), min, n); if (r.L.length <= n && r.f * r.L.length <= alto) { const q = encaja(g, t, ancho, Math.min(max, alto / (n + 1)), min, n + 1); return q.f > r.f * 1.12 && q.L.length <= n + 1 && q.f * q.L.length <= alto ? q : r; } } return encaja(g, t, ancho, min, min, 5); }
/* Una idea por lámina: fondo limpio y letra enorme. */
function titulo(g, p, c, av, term, i) {
  g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = TINTA; g.textAlign = "center"; g.letterSpacing = "-6px"; const { f, L } = cabe(g, p.title, 1130, 230, 96, 420); centra(g, L, f, W / 2, 328, 0.96);
  g.letterSpacing = "-.5px"; g.font = `600 36px ${TEXTO}`; g.fillText(p.category.replaceAll(" · ", ", "), W / 2, 92);
}
function negro(g, c) { g.fillStyle = "#050505"; g.fillRect(0, 0, W, H); const d = g.createRadialGradient(W / 2, H * 1.15, 40, W / 2, H * 1.15, H * 1.1); d.addColorStop(0, c + "55"); d.addColorStop(1, c + "00"); g.fillStyle = d; g.fillRect(0, 0, W, H); }
function frase(g, p, c, av, term, i, b) { negro(g, c); g.fillStyle = "#fff"; g.textAlign = "center"; g.letterSpacing = "-4px"; const { f, L } = cabe(g, b.t, 1130, 176, 80, 500); centra(g, L, f, W / 2, 310, 1.04); }
function cierre(g, p, c, av, term, i, b) { g.fillStyle = "#f7f4ee"; g.fillRect(0, 0, W, H); g.fillStyle = "#0d0c0b"; g.textAlign = "center"; g.letterSpacing = "-4px"; const { f, L } = cabe(g, b.t, 1130, 170, 80, 500); centra(g, L, f, W / 2, 310, 1.04); }
function cifra(g, p, c, av, term, i, b) {
  negro(g, c); const m = p.metrics[b.i]; g.textAlign = "center"; g.fillStyle = c; g.letterSpacing = "-14px"; let f = 430; do { f -= 10; g.font = `800 ${f}px ${DISP}`; } while (g.measureText(m.value).width > 1120); g.fillText(m.value, W / 2 - 6, 238 + f * 0.36);
  g.fillStyle = "#fff"; g.letterSpacing = "-1px"; const r = encaja(g, m.label, 1080, 64, 40, 2, 600, TEXTO); centra(g, r.L, r.f, W / 2, H - 226, 1.12);
}
/* Las láminas del estreno: casi todo negro, para que mande lo que flota delante. */
function noche(g) { g.fillStyle = "#020202"; g.fillRect(0, 0, W, H); }
function pieza(g, p, c, av, term, i, b) { noche(g); const x = b.lado > 0 ? 880 : 400; g.fillStyle = "#fff"; g.textAlign = "center"; g.letterSpacing = "-5px"; const { f, L } = encaja(g, b.t, 700, 170, 80, 1); centra(g, L, f, x, 282); }
function orbita(g) { noche(g); g.textAlign = "center"; g.letterSpacing = "-3px"; g.font = `800 92px ${DISP}`; g.fillStyle = "#2b2926"; [tr("Reservas"), tr("Préstamos"), tr("Incidencias")].forEach((t, k) => g.fillText(t, W / 2, 190 + k * 118)); }
function revela(g, p) { noche(g); g.fillStyle = "#fff"; g.textAlign = "center"; g.letterSpacing = "-5px"; const { f, L } = encaja(g, p.title, 1180, 150, 80, 1); centra(g, L, f, W / 2, 92); }
function piezas(g, p, c) { negro(g, c); g.textAlign = "center"; g.letterSpacing = "-2px"; const N = p.stack.slice(0, 6), f = Math.min(104, 590 / N.length / 1.1); N.forEach((t, k) => { g.font = `800 ${f}px ${DISP}`; g.fillStyle = k % 2 ? c : "#fff"; g.fillText(t, W / 2, H / 2 + (k - (N.length - 1) / 2) * f * 1.12 + f * 0.35); }); }
/** Quién sigue: su nombre y su silueta, todavía a oscuras. */
function sigue(g, p, c, av, term, i, b, sig) {
  const q = sig.p, cq = COL[sig.i % COL.length]; g.fillStyle = "#050505"; g.fillRect(0, 0, W, H); g.fillStyle = cq; g.beginPath(); g.arc(1000, 390, 250, 0, 7); g.fill();
  if (retratos[sig.i]) { const l = 460, t = document.createElement("canvas"); t.width = t.height = l; const x = t.getContext("2d"); x.drawImage(retratos[sig.i], 0, 0, l, l); x.globalCompositeOperation = "source-in"; x.fillStyle = "#0a0908"; x.fillRect(0, 0, l, l); g.drawImage(t, 1000 - l / 2, 390 - l / 2); }
  g.fillStyle = "#b9b3a8"; g.font = `600 44px ${TEXTO}`; g.fillText(tr("Ahora sigue"), 74, 150); g.fillStyle = "#fff"; g.letterSpacing = "-4px"; const { f, L } = encaja(g, q.title, 640, 130, 66, 4); L.forEach((l, k) => g.fillText(l, 70, 190 + f * (0.86 + k * 1.02)));
}
function imagen(g, p, c, av, term, i) {
  g.fillStyle = NOCHE; g.fillRect(0, 0, W, H); const f = foto(`proyectos/${p.image}`); if (!f.ok) { piezas(g, p, c); return; }
  const im = f.im, e = Math.max(W / im.width, H / im.height), w = im.width * e, h = im.height * e; g.drawImage(im, (W - w) / 2, h - H > 160 ? 0 : (H - h) / 2, w, h);
}
function terminal(g, p, c, av, term) {
  const s = term[p.id]; g.fillStyle = "#100f0d"; g.fillRect(0, 0, W, H); g.fillStyle = c; g.fillRect(0, 0, W, 10);
  const ancho = Math.max(...s.lines.map((l) => (l.out + (l.input ?? "")).length)), f = Math.min(40, Math.max(23, 1130 / (Math.max(ancho, 30) * 0.605))), alto = f * 1.45, caben = Math.floor((H - 100) / alto);
  g.font = `500 ${f}px ${MONO}`; const n = Math.max(1, Math.round(av * s.lines.length)), vis = s.lines.slice(0, n).slice(-caben);
  vis.forEach((l, k) => { const y = 84 + k * alto; g.fillStyle = l.out.startsWith("#") ? "#968f83" : "#e6dfd2"; g.fillText(l.out, 72, y); if (l.input) { g.fillStyle = c; g.fillText(l.input, 72 + g.measureText(l.out).width, y); } });
}
function buddy(g, p, i, x, y, l) { if (retratos[i]) { g.drawImage(retratos[i], x - l / 2, y - l / 2, l, l); return; } const b = foto(`clawd/${cara(p)}.png`); if (b.ok) { g.imageSmoothingEnabled = false; g.drawImage(b.im, x - l * 0.37, y - l * 0.35, l * 0.74, l * 0.74); } }
/** La tarjeta de la presentación: nombre grande y su Buddy. */
export function tarjeta(g, p, i, w, h) {
  const c = COL[i % COL.length]; g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,250,240,.86)"; g.beginPath(); g.arc(w - 98, h - 92, 104, 0, 7); g.fill(); buddy(g, p, i, w - 98, h - 96, 200);
  g.fillStyle = TINTA; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.letterSpacing = "-1px"; const { f, L } = encaja(g, p.title, 304, 62, 30, 4); L.forEach((l, k) => g.fillText(l, 26, 30 + f * 0.8 + k * f));
}
/** La cuenta atrás de las películas: aguja que barre y número. `v` baja de 3 a 0. */
export function cuenta(g, v) {
  const n = Math.max(1, Math.ceil(v)), a = (1 - (v - Math.floor(v || 0))) * Math.PI * 2; g.save(); g.fillStyle = "#d8cfbd"; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(28,15,9,.2)"; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 900, -Math.PI / 2, -Math.PI / 2 + a); g.fill();
  g.strokeStyle = TINTA; g.lineWidth = 5; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.lineWidth = 10; for (const r of [250, 290]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); }
  g.fillStyle = TINTA; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 400px ${DISP}`; g.fillText(n, W / 2, H / 2 + 26); g.restore();
}
