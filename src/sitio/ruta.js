// La trayectoria: Buddy sube en chiva una montaña en 3D. Lo que se baja en la página es lo que sube la chiva; en cada parada sale su
// tiquete, se sella y se carga algo en el techo. Sin 3D o sin movimiento quedan los tiquetes, uno tras otro.
import { $, $$, clamp, quieto, esCelular, esc } from "./util.js";
import { tr } from "./idioma.js";

const BUDDY = '<svg viewBox="0 0 16 11" shape-rendering="crispEdges"><path fill="currentColor" d="M2 0h12v4h2v2h-2v3h-1v2h-1V9h-1v2h-1V9H6v2H5V9H4v2H3V9H2V6H0V4h2zM4 2v2h1V2zM11 2v2h1V2z" fill-rule="evenodd"/></svg>';

export function montarRuta(d, gpu = false) {
  const sec = $("#trayectoria"), fija = $("#rutaFija"), ol = $("#tiquetes"), nav = $("#paradas"), lienzo = $("#subida"), pasos = [...d.timeline].reverse(), N = pasos.length, hoy = (p) => /Mar 2027/.test(p);
  const anios = pasos.map((t) => (hoy(t.period) ? tr("Hoy") : t.period.match(/\d{4}/)?.[0] ?? ""));
  ol.innerHTML = pasos.map((t) => `<li class="tiq"><div class="tiqP"><div class="tiqA"><small>${esc(t.org.replace(" · ", ", "))}</small><h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p></div><div class="tiqB"><span>${t.period.split(" — ").map(esc).join(` <br>${tr("a")} `)}</span></div></div><i class="sello" aria-hidden="true">${hoy(t.period) ? `<b>${tr("Hoy")}</b>` : BUDDY}</i></li>`).join("");
  nav.innerHTML = `<i aria-hidden="true"></i>` + pasos.map((t, i) => `<button type="button" data-i="${i}" aria-label="${esc(`${anios[i]}: ${t.title}`)}"><span>${esc(hoy(t.period) ? tr("Hoy") : t.period.split(" — ")[0])}</span></button>`).join("");
  const tiqs = $$(".tiq", ol), bot = $$("button", nav), viva = gpu && !quieto; sec.toggleAttribute("data-lista-sola", !viva); if (!viva) tiqs.forEach((t) => { t.dataset.est = "ahora"; });

  let escena = null, pidiendo = null, W = 0, H = 0, meta = -1, s = -1, visible = false, raf = 0, ant = 0, cual = -2, tardo = 0;
  const foco = () => (esCelular() || W < H * 1.05 ? [0.56, 0.42] : [W < 1200 ? 0.69 : 0.655, 0.53]);
  function medir() { if (fija.clientWidth === W && fija.clientHeight === H) return; W = fija.clientWidth; H = fija.clientHeight; escena?.mide(W, H, foco()); mover(); if (escena) escena.pinta(s, 0); }
  /** La página dice hasta dónde: una vista de la montaña, las paradas (se demora en cada una) y la vista de arriba. */
  function mover() {
    if (!viva) return; const r = sec.getBoundingClientRect(), k = clamp(-r.top / Math.max(1, r.height - innerHeight)), q = -1 + k * (N + 0.75), i = Math.floor(q), f = q - i;
    meta = q >= N - 1 ? Math.min(N - 0.4, N - 1 + Math.max(0, q - (N - 1) - 0.3) * 1.35) : i + f - (Math.sin(f * Math.PI * 2) / (Math.PI * 2)) * 0.86;
  }
  function cartas() {
    const v = Math.round(s), va = s > -0.3 && Math.abs(s - clamp(v, 0, N - 1)) < (s > N - 1 ? 9 : 0.3) ? clamp(v, 0, N - 1) : -1; nav.style.setProperty("--p", (clamp(s, 0, N - 1) / (N - 1)).toFixed(4)); sec.toggleAttribute("data-dia", s > 2.3); sec.toggleAttribute("data-lejos", s < -0.35);
    if (va === cual) return; cual = va; tiqs.forEach((t, i) => { t.dataset.est = i === va ? "ahora" : i < (va < 0 ? s : va) ? "antes" : "luego"; }); bot.forEach((b, i) => { if (i === va) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
  }
  function bucle(now) { raf = visible ? requestAnimationFrame(bucle) : 0; const dt = ant ? Math.min(0.05, (now - ant) / 1000) : 1 / 60; ant = now; s += (meta - s) * (1 - Math.exp(-(Math.abs(meta - s) > 1.6 ? 4.2 : 7.5) * dt)); cartas(); escena?.pinta(s, dt); }
  const iry = (i) => { const r = sec.getBoundingClientRect(); return scrollY + r.top + ((i + 1) / (N + 0.75)) * (r.height - innerHeight); };
  bot.forEach((b, i) => b.addEventListener("click", () => scrollTo({ top: iry(i) + 2, behavior: "smooth" })));
  if (!viva) return { get estado() { return { s: 0, listo: false }; } };

  const carga = () => (pidiendo ??= Promise.all([import("./subida3d.js"), Promise.race([document.fonts.load("800 90px 'Plus Jakarta Sans Variable'").catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))])]).then(async ([m]) => { const t0 = performance.now(), e = await m.crearSubida({ lienzo, anios, cel: esCelular() }); W = fija.clientWidth; H = fija.clientHeight; e.mide(W, H, foco()); mover(); s = meta; e.pinta(s, 0); escena = e; tardo = performance.now() - t0; cartas(); sec.dataset.lista = ""; }).catch((e) => { console.warn("La subida no cargó:", e); sec.toggleAttribute("data-lista-sola", true); tiqs.forEach((t) => { t.dataset.est = "ahora"; }); }));
  medir(); new ResizeObserver(medir).observe(fija); addEventListener("scroll", mover, { passive: true });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { ant = 0; mover(); if (Math.abs(meta - s) > 2.2) s = meta; raf = requestAnimationFrame(bucle); } }).observe(fija);
  let suelta = 0, chica = false; new IntersectionObserver(([e]) => { clearTimeout(suelta); if (e.isIntersecting) { carga(); if (chica && escena) { chica = false; escena.mide(W, H, foco()); escena.pinta(s, 0); } } else suelta = setTimeout(() => { if (escena) { chica = true; escena.encoge(); } }, 2500); }, { rootMargin: "130% 0px" }).observe(sec);
  return { get estado() { return { s, meta, listo: !!escena, W, H, tardo }; }, get escena() { return escena; } };
}
