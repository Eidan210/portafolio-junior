// El movimiento de la isla. Todo sale de un solo reloj y de muelles que guardan su velocidad: si algo cambia a mitad de camino,
// la pieza se desvía hacia lo nuevo desde donde va, sin saltos ni volver a empezar.
//
// Dos clases de contenido: las «claves» (Buddy, el nombre, la pastilla, la flecha) existen en varias caras y son siempre la
// misma cosa, que viaja de un sitio a otro; el resto son «sueltos», que brotan de la cápsula o se recogen en ella.
import { $$, clamp, muelle, quieto } from "./util.js";

const nuevo = (x) => ({ x, v: 0 });
/** Muelles [rigidez, freno]: la caja al crecer y al encogerse, y las claves; Buddy va delante y la pastilla se queda atrás. */
const CRECE = [215, 21.5], ENCOGE = [300, 27], CLAVE = { buddy: [360, 27], titulo: [320, 29], accion: [230, 26], flecha: [300, 26] };

export function crearPieza(isla, caja, alMover) {
  const W = nuevo(0), H = nuevo(52), R = nuevo(26), S = nuevo(1), meta = { w: 0, h: 52, r: 26, s: 1 };
  const claves = {}, regs = new Map(), fantasmas = new Set();
  let cara = null, anda = false, raf = 0, ant = 0, congelada = false, tipo = CRECE;

  /* ---- medidas: el sitio propio de cada elemento, contado desde el centro de arriba de la isla ---- */
  function sitio(el, r) { let x = 0, y = 0; for (let e = el; e && e !== r; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } const w = el.offsetWidth, h = el.offsetHeight; return { x: x - r.offsetWidth / 2, y, w, h, cx: x + w / 2 - r.offsetWidth / 2, cy: y + h / 2 }; }
  const enClave = (r) => $$("[data-m]", r).filter((e) => e.offsetWidth), sueltos = (r) => $$("[data-e]", r).filter((e) => e.offsetWidth);
  const reg = (el) => { let q = regs.get(el); if (!q) { q = { o: 0, s: nuevo(0.78), y: nuevo(-4), to: 0, ts: 1, ty: 0, esp: 0, n: null, k: null }; regs.set(el, q); } return q; };
  /** Dónde debe quedar una clave: el nombre se mide por su izquierda; lo demás, por su centro. */
  const ancla = (k, n) => ({ x: k === "titulo" ? n.x : n.cx, y: n.cy, w: n.w, h: n.h });
  /** De qué borde cuelga: lo que va a un lado se queda pegado a ese borde mientras la cápsula se estira. */
  const borde = (x, w) => (x < -w * 0.1 ? -0.5 : x > w * 0.1 ? 0.5 : 0);

  function apunta(el, r, vivo) {
    const q = reg(el), k = el.dataset.m, n = sitio(el, r), a = ancla(k, n); q.n = n; q.k = k; let c = claves[k]; const b = borde(a.x, r.offsetWidth); a.x -= b * r.offsetWidth; n.ancho = r.offsetWidth;
    if (c?.viva && c.b !== b) { c.x.x += (c.b - b) * W.x; c.x.v += (c.b - b) * W.v; c.b = b; }
    if (!c || !c.viva) { c = claves[k] = { b, x: nuevo(a.x), y: nuevo(a.y), w: nuevo(a.w), h: nuevo(a.h), g: nuevo(+(el.dataset.g ?? 0)), viva: true, el }; }
    else if (c.el !== el) { const v = regs.get(c.el); const igual = k === "accion" ? c.el.firstElementChild.textContent === el.firstElementChild.textContent : c.el.dataset.v === el.dataset.v; if (vivo && v) { if (igual || k !== "titulo") { q.o = Math.max(v.o, q.o); v.o = 0; if (k === "accion" && !igual) { q.eti = 0; q.sale?.remove(); const g = q.sale = c.el.firstElementChild.cloneNode(true); g.className = "letreroV"; g.setAttribute("aria-hidden", "true"); el.append(g); } } } q.s = nuevo(1); q.y = nuevo(0); c.el = el; }
    c.m = a; c.mg = +(el.dataset.g ?? 0); q.to = 1; q.ts = 1; q.ty = 0; q.esp = 0;
  }

  /** Pasa a la cara `r`. Lo común viaja, lo nuevo brota en orden y lo viejo se recoge. */
  function pasa(r, { seca = false } = {}) {
    const vieja = cara, w = r.offsetWidth, h = r.offsetHeight; tipo = w * h >= meta.w * meta.h ? CRECE : ENCOGE;
    const quedan = new Set(enClave(r).map((e) => e.dataset.m));
    if (vieja && vieja !== r) {
      const baja = vieja.scrollTop; // al moverse, el panel suelta su recorte y con él su desplazamiento: se compensa para que nada salte
      if (baja) { for (const e of enClave(vieja)) { const c = claves[e.dataset.m]; if (c?.el === e) c.y.x -= baja; } }
      for (const e of [...enClave(vieja), ...sueltos(vieja)]) { const q = reg(e); q.to = 0; q.esp = 0; if (!e.dataset.m || !quedan.has(e.dataset.m)) { q.ts = 0.8; q.ty = -8; } if (e.dataset.m && !quedan.has(e.dataset.m)) claves[e.dataset.m].viva = false; if (baja && !e.dataset.m) { q.y.x -= baja; q.ty -= baja; } }
      vieja.removeAttribute("data-si"); vieja.dataset.va = "";
    }
    cara = r; r.setAttribute("data-si", ""); r.removeAttribute("data-va"); Object.assign(meta, { w, h, r: h > 60 ? 32 : 26 });
    for (const e of enClave(r)) apunta(e, r, true);
    sueltos(r).forEach((e, i) => { const q = reg(e); q.n = Object.assign(sitio(e, r), { ancho: w, alto: h, pega: r.dataset.r === "charla" }); if (q.to < 1) q.esp = q.o > 0.05 ? 0 : h > 60 ? (q.n.cy / h) * 0.1 + Math.max(0, (q.n.cx / w + 0.5) * 0.045) : 0.03 + Math.min(i, 8) * 0.022; q.to = 1; q.ts = 1; q.ty = 0; });
    if (seca || quieto) return fija(); isla.dataset.anda = ""; pinta(); arranca();
  }
  /** La misma cara cambió de contenido o de tamaño: se vuelve a medir y lo que se movió, viaja. */
  function remide() {
    if (!cara) return; const w = cara.offsetWidth, h = cara.offsetHeight; if (w !== meta.w || h !== meta.h) { tipo = w * h >= meta.w * meta.h ? CRECE : ENCOGE; meta.w = w; meta.h = h; meta.r = h > 60 ? 32 : 26; }
    for (const e of enClave(cara)) apunta(e, cara, true); for (const e of $$("[data-e]", cara)) if (!e.offsetWidth && regs.has(e)) { regs.delete(e); e.style.transform = e.style.opacity = ""; } let i = 0; for (const e of sueltos(cara)) { const q = reg(e); q.n = Object.assign(sitio(e, cara), { ancho: w, alto: h, pega: cara.dataset.r === "charla" }); if (q.to < 1) { q.to = 1; q.ts = 1; q.ty = 0; q.esp = q.o ? 0 : i++ * 0.035; } }
    if (quieto) fija(); else { pinta(); arranca(); }
  }
  /** Cambia un texto: el viejo sube y se apaga donde estaba, el nuevo llega desde el otro lado. `dir` 1 = hacia arriba. */
  function texto(el, txt, dir = 1) {
    if (el.textContent === txt) return false; const r = el.closest(".rostro"), q = regs.get(el);
    if (!quieto && r === cara && q && q.o > 0.5 && el.offsetWidth) {
      const f = el.cloneNode(true), e = getComputedStyle(el), ancho = el.offsetWidth + 1; f.removeAttribute("id"); f.removeAttribute("data-m"); f.removeAttribute("data-e"); f.setAttribute("aria-hidden", "true"); f.className = "fantasma";
      f.style.cssText = `font:${e.font};letter-spacing:${e.letterSpacing};color:${e.color};width:${ancho}px;transform-origin:0 50%`; el.textContent = txt; const n = sitio(el, r); f.style.left = `calc(50% + ${n.x}px)`; f.style.top = `${n.y}px`;
      r.append(f); fantasmas.add(f); regs.set(f, { o: q.o, s: nuevo(1), y: nuevo(q.y.x), to: 0, ts: 0.94, ty: -13 * dir, esp: 0, n, k: el.dataset.m ?? null }); q.o = 0; q.y = nuevo(13 * dir); q.s = nuevo(0.94); q.esp = 0.03;
    }
    el.textContent = txt; el.dataset.v = txt; return true;
  }
  /** Un golpe a la pieza entera: se hunde y rebota. */
  const golpe = (f = 1) => { if (quieto) return; S.v -= 1.15 * f; const c = claves.buddy; if (c) c.y.v -= 150 * f; arranca(); };
  const aprieta = (v) => { if (meta.s === v) return; meta.s = v; if (quieto) meta.s = 1; else arranca(); };

  /* ---- un cuadro ---- */
  function paso(dt) {
    let vivo = false; const sigue = (m, a, k, eps = 0.06) => { muelle(m, a, dt, k[0], k[1]); if (Math.abs(m.x - a) > eps || Math.abs(m.v) > eps * 14) vivo = true; else { m.x = a; m.v = 0; } };
    sigue(W, meta.w, tipo); sigue(H, meta.h, [tipo[0] * 1.12, tipo[1] * 1.08]); sigue(R, meta.r, [260, 30]); sigue(S, meta.s, [420, 20], 0.0006);
    for (const k in claves) { const c = claves[k]; if (!c.m) continue; for (const e of ["x", "y", "w", "h"]) sigue(c[e], c.m[e], CLAVE[k]); sigue(c.g, c.mg, CLAVE[k], 0.3); }
    for (const [el, q] of regs) {
      if (q.esp > 0) { q.esp -= dt; vivo = true; continue; }
      q.o += (q.to - q.o) * (1 - Math.exp(-dt / (q.to ? 0.06 : 0.042))); if (Math.abs(q.o - q.to) > 0.012) vivo = true; else q.o = q.to;
      if (q.eti !== undefined) { q.eti += (1 - q.eti) * (1 - Math.exp(-dt / 0.09)); if (q.eti > 0.985) { q.eti = undefined; q.sale?.remove(); q.sale = null; } else vivo = true; }
      sigue(q.s, q.ts, [360, 24], 0.002); sigue(q.y, q.ty, [360, 26]);
      if (!q.to && !q.o && fantasmas.has(el)) { el.remove(); fantasmas.delete(el); regs.delete(el); }
    }
    return vivo;
  }
  const px = (v) => v.toFixed(2);
  function pinta() {
    isla.style.width = `${px(W.x)}px`; isla.style.height = `${px(H.x)}px`; isla.style.transform = S.x === 1 ? "" : `scale(${S.x.toFixed(4)})`; caja.style.borderRadius = `${px(Math.min(R.x, H.x / 2))}px`;
    for (const [el, q] of regs) {
      if (!q.n) continue; const s = Math.max(0.01, q.s.x), c = q.k && claves[q.k]; let tx = 0, ty = q.y.x, sx = s, sy = s, g = 0;
      if (c?.m) { const n = q.n, a = ancla(q.k, n); tx = c.x.x + c.b * W.x - a.x; sy *= c.h.x / n.h; ty += Math.min(c.y.x, H.x - (n.h * sy) / 2 - 7) - a.y; sx = q.k === "accion" ? s * (c.w.x / n.w) : sy; g = c.g.x - +(el.dataset.g ?? 0); }
      // Lo suelto se reparte con la cápsula: se despliega cuando ella crece y se junta cuando se encoge.
      else if (q.n.alto) { tx = q.n.pega ? borde(q.n.cx, q.n.ancho) * (W.x - q.n.ancho) : q.n.cx * (clamp(W.x / q.n.ancho, 0.5, 1.2) - 1); if (q.n.alto > 60 && !el.dataset.i) ty += q.n.cy * (clamp(H.x / q.n.alto, 0.25, 1.06) - 1) * 0.8; }
      const calma = Math.abs(tx) < 0.02 && Math.abs(ty) < 0.02 && Math.abs(sx - 1) < 0.0015 && Math.abs(sy - 1) < 0.0015 && !g;
      el.style.transform = calma ? "" : `translate(${px(tx)}px,${px(ty)}px)${g ? ` rotate(${px(g)}deg)` : ""} scale(${sx.toFixed(4)},${sy.toFixed(4)})`; el.style.opacity = q.o === 1 ? "" : q.o.toFixed(3);
      // La pastilla cambia de ancho sin deformar su letrero.
      if (q.k === "accion" && el.firstElementChild) { const l = el.firstElementChild.style; l.transform = calma ? "" : `scale(${(sy / sx).toFixed(4)},1)`; l.opacity = q.eti === undefined ? "" : clamp(q.eti * 1.5 - 0.5).toFixed(3); if (q.sale) { q.sale.style.transform = l.transform; q.sale.style.opacity = clamp(1 - q.eti * 1.7).toFixed(3); } }
    }
  }
  function limpia() { delete isla.dataset.anda; for (const r of $$("[data-va]", caja)) { r.removeAttribute("data-va"); } for (const [el, q] of regs) if (!q.to || !el.isConnected) { el.style.transform = el.style.opacity = ""; regs.delete(el); } }
  function cuadro(t) {
    const dt = clamp((t - ant) / 1000, 0.001, 0.05); ant = t; const vivo = paso(dt); pinta();
    if (vivo) raf = requestAnimationFrame(cuadro); else { anda = false; limpia(); alMover(false); }
  }
  function arranca() { if (anda || congelada) return; anda = true; alMover(true); ant = performance.now() - 8; raf = requestAnimationFrame(cuadro); }
  function fija() {
    W.x = meta.w; H.x = meta.h; R.x = meta.r; S.x = meta.s = 1; W.v = H.v = R.v = S.v = 0; for (const k in claves) { const c = claves[k]; if (c.m) for (const e of ["x", "y", "w", "h"]) c[e] = nuevo(c.m[e]); c.g = nuevo(c.mg ?? 0); }
    for (const q of regs.values()) { q.o = q.to; q.s = nuevo(q.ts); q.y = nuevo(q.ty); q.esp = 0; q.eti = undefined; q.sale?.remove(); q.sale = null; } pinta(); limpia();
  }
  return { pasa, remide, texto, golpe, aprieta, get cara() { return cara; }, /** Para revisar cuadro a cuadro: para el reloj y avanza a mano. */ prueba: { para() { congelada = true; cancelAnimationFrame(raf); }, avanza(ms) { let v = true; for (let i = 0; i < ms; i += 8) v = paso(0.008); pinta(); return v; }, suelta() { congelada = false; anda = false; arranca(); }, W, H, claves, regs } };
}
