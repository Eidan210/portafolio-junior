// La trayectoria: Buddy camina de noche con un farol, el año de cada paso sale por detrás de las montañas y al llegar a hoy amanece.
import { $, $$, clamp, smooth, quieto, esCelular, esc } from "./util.js";
import { crearPaisaje } from "./paisaje.js";
import { tr } from "./idioma.js";

export function montarRuta(d, gpu = false) {
  const sec = $("#trayectoria"), fija = $("#rutaFija"), ol = $("#tiquetes"), buddy = $("#camina"), img = $("#caminaB"), tit = $(".rutaTit"), pasos = [...d.timeline].reverse(), N = pasos.length;
  const ANTES = /Mar 2027/, hoy = (p) => ANTES.test(p), anios = pasos.map((t) => (hoy(t.period) ? tr("Hoy") : t.period.match(/\d{4}/)?.[0] ?? ""));
  ol.innerHTML = pasos.map((t) => `<li class="tiq"><div class="tiqP"><div class="tiqA"><small>${esc(t.org.replace(" · ", ", "))}</small><h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p></div><div class="tiqB"><span>${t.period.split(" — ").map(esc).join(` <br>${tr("a")} `)}</span></div></div><i class="sello" aria-hidden="true">${hoy(t.period) ? `<b>${tr("Hoy")}</b>` : `<svg viewBox="0 0 16 11" shape-rendering="crispEdges"><path fill="currentColor" d="M2 0h12v4h2v2h-2v3h-1v2h-1V9h-1v2h-1V9H6v2H5V9H4v2H3V9H2V6H0V4h2zM4 2v2h1V2zM11 2v2h1V2z" fill-rule="evenodd"/></svg>`}</i></li>`).join("");
  const tiqs = $$(".tiq", ol), lienzo = $("#paisaje"), paisaje = gpu ? crearPaisaje(lienzo) : null; sec.toggleAttribute("data-plana", !paisaje);
  if (quieto) tiqs.forEach((t) => { t.dataset.v = ""; });
  const capas = paisaje ? [] : [["#rMontes", 5, 74, 0.14], ["#rArboles", 5, 40, 0.42], ["#rPiso", 4, 29, 1]].map(([s, k, h, v]) => ({ cv: $(s), k, h, v }));
  let W = 0, H = 0, paso = 0, foco = 0, tw = 0, bx = 0, s = 0, cam = 0, antes = 0, mira = 1, cara = "", visible = false, raf = 0, t = 0, ant = 0, listo = false, actual = -1;
  const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  function medir() {
    if (sec.clientWidth === W && fija.clientHeight === H) return; W = sec.clientWidth; H = fija.clientHeight; const cel = esCelular(); tw = tiqs[0].offsetWidth;
    foco = cel ? W * 0.54 : W * 0.6; bx = cel ? 58 : Math.max(W * 0.06 + 52, foco - tw / 2 - 118); paso = cel ? tw + 90 : Math.max(tw + 190, W * 0.52);
    if (!quieto) sec.style.height = `calc(100svh + ${Math.round(paso * N * (cel ? 1.1 : 0.86))}px)`;
    buddy.style.left = `${bx - buddy.offsetWidth / 2}px`; ol.style.setProperty("--foco", `${foco}px`);
    if (paisaje) {
      const p = cel ? 4 : 5, tb = tit.offsetTop + tit.offsetHeight, alto = cel ? H * 0.15 : Math.min(H * 0.31, 320), pie = cel ? tb + 26 + alto : Math.max(H * 0.125, 104) + alto;
      paisaje.mide(W, H, p, { alto, ancho: cel ? W - 52 : W * 0.52, cx: cel ? W / 2 : W * 0.645, pie }, pie - alto * 0.08, [...new Set(anios)]).then(() => { listo = true; mover(); pinta(); });
    } else {
      const L = paso * N; for (const c of capas) { const n = Math.ceil((W + L * c.v) / c.k) + 2, g = c.cv.getContext("2d"); c.cv.width = n; c.cv.height = c.h; c.cv.style.width = n * c.k + "px"; c.cv.style.height = c.h * c.k + "px"; dibuja(c, g, n); }
      const p = capas[2]; capas[0].cv.style.bottom = capas[1].cv.style.bottom = p.h * p.k - 12 + "px";
    }
    mover();
  }
  function dibuja(c, g, n) {
    const r = azar(c.h * 7), R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
    if (c === capas[0]) { for (const [col, b, a, f] of [["#4a5f8a", 26, 22, 0.031], ["#3b4d74", 44, 16, 0.052]]) for (let x = 0; x < n; x++) R(col, x, b - Math.abs(Math.sin(x * f) * a + Math.sin(x * f * 2.6 + 1) * a * 0.4) + 12, 1, 99); return; }
    if (c === capas[1]) { for (let x = 3; x < n; x += 8 + r() * 22) { const h = 11 + r() * 21, w = Math.round(h * 0.42), y = 40 - h; R("#2c2430", x - 1, 36, 2, 4); for (let k = 0; k < 3; k++) for (let j = 0; j < h * 0.36; j++) { const an = Math.round(((j + 2) / (h * 0.36)) * w * (0.5 + k * 0.25)); R(j < 2 ? "#5b7d62" : "#3f5f4c", x - an / 2, y + k * h * 0.25 + j, an, 1); } } return; }
    R("#5f8a4c", 0, 0, n, 29); R("#7aa35c", 0, 0, n, 2); R("#b98d5d", 0, 7, n, 9); R("#cda573", 0, 7, n, 1); R("#8d6641", 0, 16, n, 1);
    for (let x = 0; x < n; x += 1 + r() * 4) { R(r() > 0.5 ? "#6f9b55" : "#4d7540", x, 18 + r() * 11, 2, 1); if (r() > 0.72) R("#a67d4f", x, 9 + r() * 6, 2, 1); if (r() > 0.95) { R("#f4efe6", x, 3, 2, 2); R("#ffc35c", x, 3, 1, 1); } if (r() > 0.6) R("#8db56b", x, 0, 1, 1); }
  }
  /** De cuánto se ha bajado sale en qué paso va; se demora un poco en cada uno para que se pueda leer. */
  function mover() {
    if (quieto) return; const r = sec.getBoundingClientRect(); if (r.bottom < -50 || r.top > innerHeight + 50) return;
    const k = clamp(-r.top / Math.max(1, r.height - innerHeight)), q = clamp(k * (N - 1 + 0.45) - 0.25, -0.25, N - 1), i = Math.floor(q), f = q - i; s = i + f - Math.sin(f * Math.PI * 2) / (Math.PI * 2) * 0.8; cam = s * paso;
    for (const c of capas) c.cv.style.transform = `translate3d(${-(cam + paso * 0.3) * c.v}px,0,0)`;
    tiqs.forEach((el, j) => { const l = Math.abs(s - j), c = 1 - clamp(l * 1.25); el.style.transform = `translate3d(${((j - s) * paso + foco - tw / 2).toFixed(1)}px,0,0) scale(${(0.9 + 0.1 * smooth(0, 1, c)).toFixed(4)})`; el.style.setProperty("--l", (0.62 * (1 - smooth(0, 0.8, c)) * (1 - 0.78 * dia())).toFixed(3)); el.toggleAttribute("data-v", s > j - 0.1); });
    const va = Math.round(s); if (Math.abs(s - va) < 0.1 && va !== actual) { actual = va; buddy.classList.remove("salta"); void buddy.offsetWidth; buddy.classList.add("salta"); } else if (Math.abs(s - va) > 0.3) actual = -1;
    if (Math.abs(cam - antes) > 1) { mira = cam > antes ? 1 : -1; antes = cam; }
    const x = s > N - 1.04 ? "hands-up" : mira > 0 ? "looking-right" : "looking-left"; if (x !== cara) { cara = x; img.src = `clawd/clawd-${x}.png`; buddy.dataset.mira = mira > 0 ? "der" : "izq"; }
    img.style.transform = `translate3d(0,${(-Math.abs(Math.sin(cam / 34)) * 12).toFixed(1)}px,0) rotate(${(Math.sin(cam / 34) * 4).toFixed(1)}deg)`; buddy.style.setProperty("--farol", (1 - smooth(0.5, 0.95, dia())).toFixed(3));
    fija.style.setProperty("--dia", dia().toFixed(3)); if (!raf) pinta();
  }
  const dia = () => clamp(s / (N - 1)) ** 1.5;
  function pinta() {
    if (!paisaje || !listo) return; const va = clamp(Math.round(s), 0, N - 1), l = Math.abs(s - va), otro = clamp(s > va ? va + 1 : va - 1, 0, N - 1), alza = quieto ? 0 : anios[otro] === anios[va] && otro !== va ? 1 : 1 - smooth(0.14, 0.5, l), y = H - 62, late = 0.94 + 0.06 * Math.sin(t * 7) * Math.sin(t * 3.1);
    paisaje.pinta({ x: quieto ? 900 : cam + paso * 0.3, dia: quieto ? 1 : dia(), alza, texto: anios[va], t, farol: quieto ? 0 : (1 - smooth(0.5, 0.95, dia())) * late, buddy: { x: bx, y: H - (esCelular() ? 60 : 68), r: esCelular() ? 34 : 44, fx: bx + mira * (esCelular() ? 44 : 56), fy: y - 26 } });
  }
  function bucle(now) { raf = visible ? requestAnimationFrame(bucle) : 0; t += ant ? Math.min(0.05, (now - ant) / 1000) : 0; ant = now; pinta(); }
  medir(); new ResizeObserver(medir).observe(fija); addEventListener("scroll", mover, { passive: true });
  if (paisaje && !quieto) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { ant = 0; mover(); raf = requestAnimationFrame(bucle); } }).observe(fija);
  return { get estado() { return { s, cam, listo, W, H }; } };
}
