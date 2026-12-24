// El carnet: cuelga de una cinta con física (Verlet), se arrastra con el dedo o el ratón y gira al tocarlo.
import { tr } from "./idioma.js";
import { $, clamp, lerp, muelle, quieto, esCelular, esc } from "./util.js";
import { crearNombre } from "./nombre.js";

const HUECO = 34; // px entre el final de la cinta y el borde del carnet (el gancho)

export function montarCarnet(d, gpu = false) {
  const sec = $("#carnet"), caja = $("#cuelga"), tarjeta = $("#tarjeta"), brillo = $(".brillo i"), lienzo = $("#cinta"), g = lienzo.getContext("2d"), nombre = crearNombre($("#nombre"), gpu) ?? crearNombre($("#nombre").parentNode.insertBefore(Object.assign(document.createElement("canvas"), { className: "nombreG" }), $("#nombre")), false);
  const f = Object.fromEntries(d.ficha.map((x) => [x.key, x.value]));
  $("#datos").innerHTML = [[f.repos, tr("repositorios públicos")], [f.contribuciones, tr("contribuciones en el último año")], [tr("4 de 4"), tr("módulos de Campuslands al 100 %")], ["98", tr("sobre 100 en la sustentación de Spring Boot")]].map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join("");
  $("#fichaT").innerHTML = d.ficha.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value === true ? tr("Sí") : x.value)}</dd></div>`).join("");
  const B = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2, 2, 3, 1];
  let bx = 0; const rects = B.map((w, i) => { const r = i % 2 ? "" : `<rect x="${bx}" width="${w}" height="14"/>`; bx += w + 1.2; return r; }).join("");
  $("#barras").setAttribute("viewBox", `0 0 ${bx} 14`); $("#barras").setAttribute("preserveAspectRatio", "none"); $("#barras").innerHTML = rects;

  const N = 11;
  let W = 0, cw = 0, ch = 0, cx = 0, descansoY = 0, tramo = 0, brazo = 0, dpr = 1, altoLienzo = 0;
  const p = Array.from({ length: N + 1 }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  const q = { x: 0, y: 0, px: 0, py: 0 };          // centro de masa del carnet
  const giro = { x: 0, v: 0 }, incl = { x: 0, v: 0 }, vira = { x: 0, v: 0 };
  let cerca = true, vuelta = false, coge = null, visible = false, raf = 0, ant = 0, t = 0, estrenado = false, punt = { x: 0, y: 0 };

  function medir() {
    W = sec.clientWidth; const cel = esCelular(), H = sec.clientHeight;
    cw = caja.offsetWidth; ch = caja.offsetHeight; cx = W / 2;
    descansoY = cel ? 150 : Math.max(118, (H - ch) / 2 - 6);
    // El nombre va seguido y centrado detrás del carnet. En celular el carnet casi llena el ancho: el nombre asoma por debajo.
    const plan = { carnet: [cw, ch], textos, ...(cel ? { grupos: [{ txt: "EIDAN", x0: 18, x1: W - 18, pega: "" }], alto: 220, radio: 170, base: (a) => descansoY + ch + a * 0.8 }
      : { grupos: [{ txt: "EIDAN", x0: W * 0.04, x1: W * 0.96, pega: "" }], alto: Math.min(innerWidth * 0.31, innerHeight * 0.54) * 0.71, radio: W * 0.16, base: (a, fs = a / 0.71) => H / 2 + fs * 0.408 }) };
    tramo = (descansoY - HUECO + 30) / N; brazo = HUECO + ch * 0.46;
    dpr = Math.min(devicePixelRatio || 1, 2); altoLienzo = Math.min(sec.clientHeight, descansoY + 260);
    lienzo.width = W * dpr; lienzo.height = altoLienzo * dpr; lienzo.style.width = W + "px"; lienzo.style.height = altoLienzo + "px";
    caja.style.transformOrigin = `50% ${-HUECO}px`;
    nombre.mide(W, plan, cx, descansoY + ch * 0.46, (base) => sec.style.setProperty("--escena", `${Math.round(base + 40)}px`)); colocar(0);
  }
  /** Dónde están los textos que el nombre cruza por detrás. */
  function textos() {
    const o = sec.getBoundingClientRect(), r = document.createRange();
    return [$("#carnetT"), $(".carnetPista"), ...$("#datos").querySelectorAll("b,span")].map((e) => { r.selectNodeContents(e); const q = r.getBoundingClientRect(); return { x: q.x - o.x + q.width / 2, y: q.y - o.y + q.height / 2, w: q.width / 2, h: q.height / 2 }; });
  }
  /** Pone la cinta recta; `alto` la recoge hacia arriba (así cae al entrar en pantalla). */
  function colocar(alto) {
    p.forEach((a, i) => { a.x = a.px = cx + alto * i * 7; a.y = a.py = -30 + tramo * i * (1 - alto); });
    q.x = q.px = p[N].x + alto * 60; q.y = q.py = p[N].y + brazo * (1 - alto * 0.4);
    pintar();
  }

  function paso(h) {
    const G = 2600, roce = 0.992;
    const viento = Math.sin(t * 0.9) * 26 + Math.sin(t * 0.37 + 1) * 18;
    for (const a of [...p.slice(1), q]) {
      const vx = (a.x - a.px) * roce, vy = (a.y - a.py) * roce;
      a.px = a.x; a.py = a.y; a.x += vx + viento * h * h; a.y += vy + G * h * h;
    }
    if (coge) { q.x = lerp(q.x, coge.x, 0.5); q.y = lerp(q.y, coge.y, 0.5); }
    for (let k = 0; k < 14; k++) {
      p[0].x = cx; p[0].y = -30;
      for (let i = 0; i < N; i++) une(p[i], p[i + 1], tramo, i ? 0.5 : 0, 0.5 + (i ? 0 : 0.5));
      une(p[N], q, brazo, coge ? 1 : 0.86, coge ? 0 : 0.14);
    }
  }
  function une(a, b, l, ka, kb) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, e = (d - l) / d;
    a.x += dx * e * ka; a.y += dy * e * ka; b.x -= dx * e * kb; b.y -= dy * e * kb;
  }

  function pintar() {
    const e = p[N], ang = Math.atan2(q.x - e.x, q.y - e.y);
    caja.style.transform = `translate3d(${(e.x - cw / 2).toFixed(2)}px,${(e.y + HUECO).toFixed(2)}px,0) rotate(${(-ang).toFixed(4)}rad)`;
    tarjeta.style.transform = `rotateX(${incl.x.toFixed(2)}deg) rotateY(${(giro.x + vira.x).toFixed(2)}deg)`;
    brillo.style.transform = `translate3d(${((vira.x * 1.5 + ang * 70 + ((giro.x % 180) - 0) * 0.6)).toFixed(1)}%,${(incl.x * 1.2).toFixed(1)}%,0)`;
    cinta(ang);
  }
  const TEXTO = "EIDAN CUADROS  </DEV>  ";
  function cinta(ang) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, altoLienzo);
    const ancho = clamp(cw * 0.075, 19, 27);
    for (const lado of [-1, 1]) {
      const pts = p.map((a, i) => ({ x: a.x + lado * (1 - i / N) ** 1.4 * cw * 0.2, y: a.y }));
      const via = () => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < N; i++) g.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2); g.lineTo(pts[N].x, pts[N].y); };
      g.lineCap = "butt"; g.lineJoin = "round";
      via(); g.lineWidth = ancho; g.strokeStyle = lado < 0 ? "#a34f33" : "#d97757"; g.stroke();
      via(); g.lineWidth = ancho - 5; g.strokeStyle = lado < 0 ? "#b1583a" : "#e08562"; g.stroke();
      via(); g.lineWidth = ancho - 7; g.strokeStyle = lado < 0 ? "#a34f33" : "#d97757"; g.stroke();
      // El nombre va tejido en la cinta: cada letra sigue la curva.
      g.fillStyle = lado < 0 ? "#f0c0aa" : "#fff1e8"; g.font = `400 ${ancho * 0.52}px Silkscreen, monospace`; g.textAlign = "center"; g.textBaseline = "middle";
      let i = 0, resto = 16, n = 0; const av = ancho * 0.47;
      while (i < N) {
        const a = pts[i], b = pts[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y);
        while (resto < l) {
          const k = resto / l, c = TEXTO[n++ % TEXTO.length];
          if (c !== " ") { g.save(); g.translate(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.fillText(c, 0, 0); g.restore(); }
          resto += av;
        }
        resto -= l; i++;
      }
    }
    // Remate y gancho metálico.
    const e = p[N]; g.save(); g.translate(e.x, e.y); g.rotate(-ang);
    g.fillStyle = "#2a211d"; red(-ancho * 0.62, -15, ancho * 1.24, 19, 4);
    const m = g.createLinearGradient(-9, 0, 9, 0); m.addColorStop(0, "#8f8a82"); m.addColorStop(0.45, "#f3efe8"); m.addColorStop(1, "#7d776f");
    g.fillStyle = m; red(-5, 3, 10, 10, 2); g.lineWidth = 4.5; g.strokeStyle = m; g.beginPath(); g.ellipse(0, 28, 9, 17, 0, 0, 7); g.stroke();
    g.restore();
  }
  function red(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }

  function bucle(now) {
    raf = visible ? requestAnimationFrame(bucle) : 0;
    const dt = ant ? Math.min(0.034, (now - ant) / 1000) : 1 / 60; ant = now; t += dt;
    const n = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < n; i++) paso(1 / 120);
    const vx = (q.x - q.px) * 120, vy = (q.y - q.py) * 120;
    muelle(giro, vuelta ? 180 : 0, dt, 62, 9.5);
    muelle(vira, clamp(vx * 0.035, -38, 38) + punt.x * 13, dt, 70, 11);
    muelle(incl, clamp(-vy * 0.018, -24, 24) - punt.y * 10, dt, 70, 11);
    pintar(); nombre.cuadro(q.x, q.y, dt);
  }

  const girar = () => {
    vuelta = !vuelta;
    $("#girar").setAttribute("aria-pressed", vuelta); $("#cFrente").setAttribute("aria-hidden", vuelta); $("#cDorso").setAttribute("aria-hidden", !vuelta);
    $("#cDorso").inert = !vuelta;
    if (quieto) { giro.x = vuelta ? 180 : 0; pintar(); } else { incl.v += 90; nombre.onda(); }
  };
  $("#cDorso").inert = true; $("#girar").onclick = girar;

  /* Arrastrar: en celular, el gesto horizontal mueve el carnet y el vertical sigue desplazando la página. */
  let ini = null;
  const local = (e) => { const r = sec.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  caja.addEventListener("pointerdown", (e) => { if (e.button || e.target.closest("a")) return; const l = local(e); ini = { id: e.pointerId, ...l, dx: q.x - l.x, dy: q.y - l.y, mov: false }; });
  addEventListener("pointermove", (e) => {
    if (ini && e.pointerId === ini.id && !quieto) {
      const l = local(e);
      if (!ini.mov && Math.hypot(l.x - ini.x, l.y - ini.y) > 6) { ini.mov = true; caja.dataset.coge = ""; caja.setPointerCapture?.(ini.id); }
      if (ini.mov) coge = { x: l.x + ini.dx, y: l.y + ini.dy };
    } else if (visible && e.pointerType === "mouse") {
      const l = local(e); punt.x = clamp((l.x - q.x) / 420, -1, 1); punt.y = clamp((l.y - q.y) / 420, -1, 1);
    }
  }, { passive: true });
  const suelta = (e) => { if (!ini || e.pointerId !== ini.id) return; const m = ini.mov; ini = null; coge = null; delete caja.dataset.coge; if (!m && e.type === "pointerup") girar(); };
  addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);

  medir(); caja.dataset.listo = "";
  new ResizeObserver(medir).observe(sec);
  document.fonts?.ready.then(pintar);
  const prueba = { nombre, para() { visible = false; cancelAnimationFrame(raf); raf = 0; }, cae() { nombre.apaga(); colocar(0.92); giro.x = -160; nombre.enciende(); }, avanza(ms) { for (let i = 0; i < ms; i += 16) { ant = 1; bucle(17); } }, jala(x, y) { coge = x === null ? null : { x, y }; } };
  if (quieto) return prueba;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible !== cerca) { cerca = visible; nombre.cerca(visible); }
    if (visible && !raf) { ant = 0; raf = requestAnimationFrame(bucle); }
  }).observe(sec);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting && !estrenado) { estrenado = true; o.disconnect(); colocar(0.92); giro.x = -160; nombre.enciende(); } }, { threshold: 0.25 }).observe(sec);
  return prueba;
}
