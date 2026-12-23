// Cómo trabajo (texto que se ilumina al leer y un mazo de cartas), la trayectoria (tiquetes a lo largo de un camino) y la navegación.
import { tr } from "./idioma.js";
import { $, $$, clamp, muelle, quieto, esCelular, esc } from "./util.js";

export function montarSobre(d) {
  const pal = (t) => t.split(" ").map((w) => `<span>${esc(w)}</span>`).join(" ");
  $("#bio").innerHTML = d.profile.bio.map((p) => `<p class="leeP">${pal(p)}</p>`).join(""); $("#objetivo").innerHTML = pal(d.profile.objective);
  /* ---- lectura: cada palabra se enciende cuando pasa por la altura cómoda de la pantalla ---- */
  const ps = $$(".leeP"), spans = $$(".leeP span"); let pos = [];
  if (quieto) spans.forEach((s) => { s.dataset.l = ""; });
  else {
    const medir = () => { pos = []; for (const p of ps) { const r = p.getBoundingClientRect(), y0 = r.top + scrollY; for (const s of p.children) pos.push(y0 + s.offsetTop - p.offsetTop + (s.offsetLeft - p.offsetLeft) / r.width * 34); } leer(); };
    let hasta = 0; const leer = () => { const y = scrollY + innerHeight * 0.72; while (hasta < pos.length && pos[hasta] < y) spans[hasta++].dataset.l = ""; while (hasta > 0 && pos[hasta - 1] >= y) delete spans[--hasta].dataset.l; };
    new ResizeObserver(medir).observe(document.body); document.fonts?.ready.then(medir); addEventListener("scroll", leer, { passive: true });
  }

  /* ---- mazo: se lanza la de arriba y pasa al fondo ---- */
  const mazo = $("#mazo"), CARAS = ["thinking", "coding", "clawd", "sunglasses"], T = d.principles.length, GIRO = [-3, 4.5, -6.5, 7];
  mazo.innerHTML = d.principles.map((p, i) => `<article class="carta k${i % 4}"><img src="clawd/${CARAS[i] === "clawd" ? "clawd" : "clawd-" + CARAS[i]}.png" alt="" width="132" height="132" draggable="false"><small>${esc(p.area)}</small><h4>${esc(p.claim)}</h4><p>${esc(p.detail)}</p></article>`).join("");
  const C = $$(".carta", mazo).map((el, i) => ({ el, i, x: { x: (i % 2 ? 1 : -1) * 500, v: 0 }, y: { x: 120, v: 0 }, r: { x: 40, v: 0 }, s: { x: 1, v: 0 }, sale: 0 }));
  let orden = [...C], raf = 0, ant = 0, visible = false, ini = null;
  const ordena = () => { orden.forEach((c, k) => { c.el.style.zIndex = 10 - k; c.el.setAttribute("aria-hidden", k > 0); }); $("#cuentaCarta").textContent = tr("{0} de {1}", orden[0].i + 1, T); };
  const pinta = (c) => { c.el.style.transform = `translate3d(${c.x.x.toFixed(1)}px,${c.y.x.toFixed(1)}px,0) rotate(${c.r.x.toFixed(2)}deg) scale(${c.s.x.toFixed(3)})`; };
  function bucle(now) {
    const dt = ant ? Math.min(0.034, (now - ant) / 1000) : 1 / 60; ant = now; let vivo = !!ini;
    orden.forEach((c, k) => {
      const mia = ini?.mov && k === 0 && !c.sale, mx = c.sale ? c.sale * 520 : mia ? ini.dx : k * 9 * (k % 2 ? 1 : -1), my = c.sale ? -20 : mia ? ini.dy : k * 13, mr = c.sale ? c.sale * 24 : mia ? ini.dx * 0.06 : k ? GIRO[c.i] : 0, ms = c.sale || !k ? 1 : 1 - k * 0.035, f = mia ? [900, 60] : [190, 21];
      muelle(c.x, mx, dt, ...f); muelle(c.y, my, dt, ...f); muelle(c.r, mr, dt, 170, 17); muelle(c.s, ms, dt, 200, 22); pinta(c);
      if (c.sale && Math.abs(c.x.x) > 330) { c.sale = 0; orden = orden.filter((o) => o !== c).concat(c); ordena(); vivo = true; }
      if (c.sale || Math.abs(c.x.x - mx) + Math.abs(c.y.x - my) + Math.abs(c.r.x - mr) > 0.05 || Math.abs(c.x.v) > 0.5) vivo = true;
    });
    raf = vivo && visible ? requestAnimationFrame(bucle) : 0; if (!raf) ant = 0;
  }
  const anda = () => { if (!raf && visible) raf = requestAnimationFrame(bucle); };
  const pasa = (dir = 1) => { if (quieto) { orden.push(orden.shift()); ordena(); reposa(); return; } if (orden[0].sale) return; orden[0].sale = dir; anda(); };
  const reposa = () => orden.forEach((c, k) => { c.x.x = k * 9 * (k % 2 ? 1 : -1); c.y.x = k * 13; c.r.x = k ? GIRO[c.i] : 0; c.s.x = 1 - k * 0.035; pinta(c); });
  $("#otraCarta").onclick = () => pasa(1);
  mazo.addEventListener("pointerdown", (e) => { if (e.button || quieto) return; ini = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, vx: 0, t: e.timeStamp, mov: false }; });
  addEventListener("pointermove", (e) => { if (!ini || e.pointerId !== ini.id) return; const dx = e.clientX - ini.x; ini.vx = ini.vx * 0.6 + ((dx - ini.dx) / Math.max(1, e.timeStamp - ini.t)) * 0.4; ini.t = e.timeStamp; ini.dx = dx; ini.dy = (e.clientY - ini.y) * 0.6; if (!ini.mov && Math.abs(dx) > 6) { ini.mov = true; mazo.setPointerCapture?.(ini.id); } anda(); }, { passive: true });
  const suelta = (e) => { if (!ini || e.pointerId !== ini.id) return; const g = ini; ini = null; if (g.mov ? Math.abs(g.dx) > 95 || Math.abs(g.vx) > 0.55 : e.type === "pointerup" && e.target.closest?.(".carta")) pasa(Math.sign(g.mov ? (Math.abs(g.vx) > 0.55 ? g.vx : g.dx) : 1) || 1); anda(); };
  addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);
  ordena(); if (quieto) reposa(); else C.forEach(pinta);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !quieto) anda(); }, { threshold: 0.2 }).observe(mazo);
}

export function montarRuta(d) {
  const sec = $("#trayectoria"), ol = $("#tiquetes"), buddy = $("#camina"), pasos = [...d.timeline].reverse();
  const sello = (p) => (p.match(/\d{4}/g) ?? [""]).at(-1), ANTES = /Mar 2027/;
  ol.innerHTML = pasos.map((t) => `<li class="tiq"><div class="tiqP"><div class="tiqA"><small>${esc(t.org.replace(" · ", ", "))}</small><h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p></div><div class="tiqB"><span>${esc(t.period.replace(" — ", tr(" a ")))}</span></div></div><i class="sello" style="font-style:normal">${ANTES.test(t.period) ? tr("Hoy") : sello(t.period)}</i></li>`).join("");
  const tiqs = $$(".tiq", ol);
  if (quieto) { tiqs.forEach((t) => { t.dataset.v = ""; }); }
  const capas = [["#rMontes", 5, 74, 0.14], ["#rArboles", 5, 40, 0.42], ["#rPiso", 4, 29, 1]].map(([s, k, h, v]) => ({ cv: $(s), k, h, v }));
  let W = 0, L = 0, tw = 0, xs = [], antes = 0, mira = 1, cara = "";
  const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  function medir() {
    if (sec.clientWidth === W) return; W = sec.clientWidth; const cel = esCelular(); tw = tiqs[0].offsetWidth; const paso = tw + (cel ? 70 : 150), x0 = quieto ? 0 : cel ? W * 0.62 : W * 0.5;
    xs = tiqs.map((t, i) => { t.style.left = `${x0 + i * paso}px`; return x0 + i * paso + tw / 2; }); L = quieto ? 0 : xs.at(-1) - W * (cel ? 0.5 : 0.6);
    sec.style.height = quieto ? "" : `calc(100svh + ${Math.round(L * (cel ? 1.15 : 1))}px)`;
    for (const c of capas) { const n = Math.ceil((W + L * c.v) / c.k) + 2, g = c.cv.getContext("2d"); c.cv.width = n; c.cv.height = c.h; c.cv.style.width = n * c.k + "px"; c.cv.style.height = c.h * c.k + "px"; dibuja(c, g, n); }
    const p = capas[2]; capas[0].cv.style.bottom = capas[1].cv.style.bottom = p.h * p.k - 12 + "px"; mover();
  }
  function dibuja(c, g, n) {
    const r = azar(c.h * 7), R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
    if (c === capas[0]) { for (const [col, b, a, f] of [["#4a5f8a", 26, 22, 0.031], ["#3b4d74", 44, 16, 0.052]]) for (let x = 0; x < n; x++) R(col, x, b - Math.abs(Math.sin(x * f) * a + Math.sin(x * f * 2.6 + 1) * a * 0.4) + 12, 1, 99); return; }
    if (c === capas[1]) { for (let x = 3; x < n; x += 8 + r() * 22) { const h = 11 + r() * 21, w = Math.round(h * 0.42), y = 40 - h; R("#2c2430", x - 1, 36, 2, 4); for (let k = 0; k < 3; k++) for (let j = 0; j < h * 0.36; j++) { const an = Math.round(((j + 2) / (h * 0.36)) * w * (0.5 + k * 0.25)); R(j < 2 ? "#5b7d62" : "#3f5f4c", x - an / 2, y + k * h * 0.25 + j, an, 1); } } return; }
    R("#5f8a4c", 0, 0, n, 29); R("#7aa35c", 0, 0, n, 2); R("#b98d5d", 0, 7, n, 9); R("#cda573", 0, 7, n, 1); R("#8d6641", 0, 16, n, 1);
    for (let x = 0; x < n; x += 1 + r() * 4) { R(r() > 0.5 ? "#6f9b55" : "#4d7540", x, 18 + r() * 11, 2, 1); if (r() > 0.72) R("#a67d4f", x, 9 + r() * 6, 2, 1); if (r() > 0.95) { R("#f4efe6", x, 3, 2, 2); R("#ffc35c", x, 3, 1, 1); } if (r() > 0.6) R("#8db56b", x, 0, 1, 1); }
  }
  function mover() {
    if (quieto) return; const r = sec.getBoundingClientRect(), k = clamp(-r.top / Math.max(1, r.height - innerHeight)), x = k * L; if (r.bottom < -50 || r.top > innerHeight + 50) return;
    ol.style.transform = `translate3d(${-x}px,0,0)`; for (const c of capas) c.cv.style.transform = `translate3d(${-x * c.v}px,0,0)`;
    tiqs.forEach((t, i) => t.toggleAttribute("data-v", xs[i] - x < W * (esCelular() ? 0.56 : 0.64)));
    if (Math.abs(x - antes) > 1) { mira = x > antes ? 1 : -1; antes = x; }
    const q = k > 0.995 ? "hands-up" : mira > 0 ? "looking-right" : "looking-left"; if (q !== cara) { cara = q; buddy.src = `clawd/clawd-${q}.png`; }
    buddy.style.transform = `translate3d(0,${(-Math.abs(Math.sin(x / 34)) * 13).toFixed(1)}px,0) rotate(${(Math.sin(x / 34) * 4).toFixed(1)}deg)`;
  }
  medir(); new ResizeObserver(medir).observe(sec); addEventListener("scroll", mover, { passive: true });
}

export function montarNav() {
  const s = $("#saltos"), m = $("#menu"), as = $$("a", s), ab = (v) => { s.toggleAttribute("data-ab", v); m.setAttribute("aria-expanded", v); };
  m.onclick = () => ab(!s.hasAttribute("data-ab")); s.onclick = () => ab(false); addEventListener("keydown", (e) => e.key === "Escape" && ab(false)); addEventListener("pointerdown", (e) => { if (!e.target.closest(".isla")) ab(false); });
  const io = new IntersectionObserver((es) => { for (const e of es) { const a = as.find((x) => x.hash === "#" + e.target.id); if (a) e.isIntersecting ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); } }, { rootMargin: "-45% 0px -54% 0px" });
  for (const a of as) io.observe($(a.hash));
}
