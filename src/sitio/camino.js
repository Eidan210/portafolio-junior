// Cómo trabajo (texto que se ilumina al leer y un mazo de cartas) y la navegación.
import { $, $$, muelle, quieto, esc } from "./util.js";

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
  const ordena = () => { orden.forEach((c, k) => { c.el.style.zIndex = 10 - k; c.el.setAttribute("aria-hidden", k > 0); }); $("#cuentaCarta").textContent = `${orden[0].i + 1} de ${T}`; };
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

export function montarNav() {
  const s = $("#saltos"), m = $("#menu"), as = $$("a", s), ab = (v) => { s.toggleAttribute("data-ab", v); m.setAttribute("aria-expanded", v); };
  m.onclick = () => ab(!s.hasAttribute("data-ab")); s.onclick = () => ab(false); addEventListener("keydown", (e) => e.key === "Escape" && ab(false)); addEventListener("pointerdown", (e) => { if (!e.target.closest(".isla")) ab(false); });
  const io = new IntersectionObserver((es) => { for (const e of es) { const a = as.find((x) => x.hash === "#" + e.target.id); if (a) e.isIntersecting ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); } }, { rootMargin: "-45% 0px -54% 0px" });
  for (const a of as) io.observe($(a.hash));
}
