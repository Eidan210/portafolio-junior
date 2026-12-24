// La función: el scroll abre el telón y sube el primero. Cada Buddy da la charla de su proyecto y anuncia a quien sigue.
import { tr } from "./idioma.js";
import { $, $$, clamp, quieto, esCelular, esc, animar } from "./util.js";
import { COL, cara, foto, dibuja, tarjeta, retratos, cuenta, W, H } from "./laminas.js";
import { GUION, ANUNCIO, ESTELAR, ESTRENO } from "./guiones.js";
import { andar } from "./andares.js";
import { crearCine } from "./cine.js";
import * as son from "./sonido.js";
import { enIsla } from "./isla.js";

const GRANDES = ["estallido", "vortice", "caida"], LETRAS = "ABCDEFGHJKLMNPRSTUVXYZ0123456789<>/{}[]=+*";

/** `gpu` es falso sin aceleración 3D o con ahorro de datos: la misma charla, proyectada en un lienzo plano. */
export async function montarFuncion(d, gpu) {
  const P = d.projects, N = P.length, sec = $("#proyectos"), fija = $("#fija"), lienzo = $("#cine"), rollo = $("#rollo"), info = $("#infoP"), dlg = $("#estudio"), barras = $("#tomas"), sub = $("#sub"), cel = esCelular();
  let act = 0, b = 0, L = [], reloj = 0, av = 1, turno = 0, nCambio = 0, pausa = quieto, visible = false, dentro = false, listo = false, numero = -1, ultima = -1, vozFin = true, clicT = 0;
  $("#proyP").textContent = tr("{0} proyectos, cada uno con su charla. El primero ya está detrás del telón.", N);

  /* Sin WebGL queda la misma proyección en un canvas plano, con la charla en subtítulos. */
  let cine; try { if (!gpu) throw new Error("sin 3D"); cine = await crearCine(lienzo, cel, P.map((p) => p.id)); retratos.push(...await cine.retratos()); cine.monta((g, i, w, h) => tarjeta(g, P[i], i, w, h)); } catch (e) { if (gpu) console.warn("La sala 3D no arrancó:", e); const c = document.createElement("canvas"); c.width = W; c.height = H; c.id = "plana"; lienzo.replaceWith(c); const g = c.getContext("2d"), nada = () => {}; sec.dataset.plana = ""; cine = { mide: (w, h, r) => { c.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; }, pasa: (f) => { f(g); return Promise.resolve(); }, presenta: (i, f) => { f(g); return Promise.resolve(); }, apunta: () => false, refresca: (f) => f(g), salta: nada, actua: nada, plano: nada, orador: nada, aplauso: nada, estreno: nada, apura: nada, acerca: nada, color: nada, entra: nada, puntero: nada, activa: nada, pide: nada, ocupado: false }; }

  /** Pone el retrato 3D de `i` en lugar de la imagen de pixel art, que queda si no hay sala. Es una copia del lienzo: convertirlo a imagen frenaba la carga. */
  function retrata(img, i) { const o = retratos[i]; if (!o || !img) return; const c = document.createElement("canvas"); c.width = c.height = o.width; c.getContext("2d").drawImage(o, 0, 0); c.setAttribute("aria-hidden", "true"); img.replaceWith(c); }

  /* ---- programa: los catorce que hablan, en orden ---- */
  rollo.innerHTML = P.map((p, i) => `<button type="button" class="quien"${p.id === ESTELAR ? " data-estelar" : ""} style="--c:${COL[i % COL.length]}" data-i="${i}" aria-pressed="false"><span><img src="clawd/${cara(p)}.png" alt="" draggable="false"></span><b>${esc(p.title)}</b></button>`).join(""); $$("img", rollo).forEach(retrata);

  /* ---- medidas: la página decide dónde va la pantalla y la sala se encuadra a ella ---- */
  let vw = 0, vh = 0;
  function mide() {
    const w = fija.clientWidth, h = fija.clientHeight; if (w === vw && h === vh) return; vw = w; vh = h; const movil = innerWidth < 760;
    const alto = movil ? Math.max(54, h * 0.075) : Math.max(30, h * 0.05), y = Math.max(alto, 76), /* bajo la isla; lo que baja lo cede en tamaño y el piso queda donde estaba */ ph = (movil ? Math.min(((w - 20) * 9) / 16, h * 0.31) : Math.min(h * 0.475, (w * 0.62 * 9) / 16)) - (y - alto) / 1.33, pw = (ph * 16) / 9, R = { x: (w - pw) / 2, y, w: pw, h: ph };
    const D = (9 * h) / ph / (2 * Math.tan((18 * Math.PI) / 180)), pies = y + ph / 2 + 6.25 * (ph / 9) * (D / (D - (movil ? 13.4 : 4.9))); fija.style.setProperty("--pies", `${pies.toFixed(1)}px`);
    for (const [k, v] of Object.entries(R)) fija.style.setProperty("--p" + k, `${v.toFixed(1)}px`); cine.mide(w, h, R);
  }
  new ResizeObserver(mide).observe(fija); mide();

  /* ---- ficha y caso de estudio ---- */
  function escribe(p) {
    info.innerHTML = `<div><h3>${esc(p.title)}</h3><p class="cat">${esc(p.category.replaceAll(" · ", ", "))}</p></div><div class="bot">${p.demoUrl ? `<a class="b1" href="${esc(p.demoUrl)}" target="_blank" rel="noopener">${tr("Ver la demo")}</a>` : ""}<button type="button" class="${p.demoUrl ? "b2" : "b1"}" id="abreE">${p.caseStudy ? tr("Caso de estudio") : tr("Cómo está hecho")}</button><a class="b2" href="${esc(p.repoUrl)}" target="_blank" rel="noopener">${tr("Código")}</a></div>`;
    $("#abreE").onclick = () => estudio(p);
  }
  function estudio(p) {
    const c = p.caseStudy, q = p.buddy, li = (t, l) => (l?.length ? `<h4>${t}</h4><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
    $("#estudioB").innerHTML = `<header><h3 id="estudioT">${esc(p.title)}</h3><button type="button" class="b2 bT" id="cierraE">${tr("Cerrar")}</button></header><p class="dato">${esc(p.stack.join(", "))}</p><p>${esc(p.summary)}</p>${p.role ? `<h4>${tr("Mi parte")}</h4><p>${esc(p.role)}</p>` : ""}${c ? `<h4>${tr("El problema")}</h4><p>${esc(c.problem)}</p><h4>${tr("La solución")}</h4><p>${esc(c.solution)}</p>${li(tr("Decisiones técnicas"), c.decisions)}${li(tr("Resultados"), c.results)}${li(tr("Aprendizajes"), c.learnings)}` : ""}
      <div class="dijo"><img src="clawd/clawd-happy.png" alt="" width="96" height="96"><div><h4>${tr("El reto, según Buddy")}</h4><p>${esc(q.challenge)}</p><h4>${tr("Cómo está hecho")}</h4><p>${esc(q.architecture)}</p><h4>${tr("Lo que queda")}</h4><p>${esc(q.takeaway)}</p></div></div>`;
    retrata($(".dijo img", dlg), P.indexOf(p)); son.calla(); dlg.showModal(); dlg.scrollTop = 0; document.documentElement.style.overflow = "hidden"; $("#cierraE").onclick = () => dlg.close();
  }
  dlg.addEventListener("close", () => { document.documentElement.style.overflow = ""; vozFin = true; }); dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /** Le cuenta a la isla quién está en escena; `luz` es el que alumbra la presentación mientras se elige. */
  const cuentaIsla = (luz) => { const i = luz ?? act; enIsla.charla(!dentro ? null : { sala: "funcion" in document.documentElement.dataset, lista: listo, i, titulo: P[i].title, dice: !listo ? tr("Ya casi") : luz !== undefined ? tr("¿Quién sigue?") : "cambia" in fija.dataset ? tr("Que pase") : L[b]?.n ?? "", cambia: !listo || "cambia" in fija.dataset, color: COL[i % COL.length], cara: retratos[i] ?? null, img: cara(P[i]) }); };

  /* ---- el guion de una charla: título, gancho, qué es, una cifra, cierre y quién sigue ---- */
  function charla(i) {
    const p = P[i], g = GUION[p.id], j = (i + 1) % N, dura = (v) => 1.5 + v.split(" ").length * 0.34, x = cel ? 1 : 1.35;
    const S = i === 0 ? tr("Bienvenidos. Arrancamos con {0}.", p.title) : tr(["Gracias. Yo vengo a hablarles de {0}.", "Hola a todos. Lo mío es {0}.", "Buenas. En estos segundos les cuento {0}."][i % 3], p.title), X = andar(p.id).x, lado = (k) => (X[k] < -0.3 ? 1 : X[k] > 0.3 ? -1 : 0);
    const Q = [{ k: "titulo", n: tr("Presentación"), v: S, gesto: "abre", plano: {} }, { k: "frase", n: tr("El problema"), t: g.g[0], v: g.g[1], plano: { ang: 0.17 * lado(1), cerca: 0.7 } }, { k: p.image ? "imagen" : d.term[p.id] ? "terminal" : "piezas", n: tr("Qué es"), v: g.q, gesto: "pantalla", mira: 1, plano: { cerca: 1 } }, { k: "cifra", n: tr("Una cifra"), i: g.c[0], v: g.c[1], plano: { ang: 0.17 * lado(3), cerca: 0.7 } }, { k: "cierre", n: tr("Con qué quedarse"), t: g.f[0], v: g.f[1], gesto: "abre", plano: { ang: 0.08 * (lado(4) || 1), cerca: 0.3 } }, { k: "sigue", n: tr("Quién sigue"), v: ANUNCIO[i % ANUNCIO.length](P[j].title), gesto: "pantalla", plano: { ang: -0.1, cerca: 0.5 }, j }].map((q, k) => ({ ...q, x: X[k] * x, s: dura(q.v) }));
    if (p.id !== ESTELAR || "plana" in sec.dataset) return Q; // sin 3D no hay piezas que girar: da la charla normal
    // El estreno: tres piezas a oscuras, el giro, la caída del aparato y recién ahí la app en pantalla.
    return [...ESTRENO.map((q) => ({ ...q, x: q.x * x, s: dura(q.v) + (q.mas ?? 0), sob: q.p === 6 ? 0.55 : 1, gala: q.p < 6, plano: q.k === "pieza" ? { ang: 0.13 * q.lado, cerca: 0.5 } : q.k === "orbita" ? { cerca: 0.9 } : q.k === "revela" ? { cerca: 0.6 } : { ang: 0.05, cerca: 0.3 } })), ...Q.slice(2).map((q) => ({ ...q, p: q.k === "imagen" ? 7 : 0, sob: q.k === "sigue" ? 0 : 0.35 }))];
  }
  const pinta = (g) => dibuja(g, P[act], act, L[b], quieto ? 1 : L[b].k === "terminal" ? av : 1, d.term, L[b].k === "sigue" ? { p: P[L[b].j], i: L[b].j } : null);

  /* ---- subtítulos: las palabras se encienden a medida que las dice ---- */
  let palabras = [];
  function subtitula(v) { sub.innerHTML = v.split(" ").map((w) => `<span>${esc(w)}</span>`).join(" "); palabras = [...sub.children]; if (quieto) palabras.forEach((w) => (w.className = "ya")); }
  function ponBarras() { barras.innerHTML = L.map((q, i) => `<button type="button" data-t="${i}" aria-label="${q.n}"><i></i></button>`).join(""); ponPausa(); avance(); }
  function avance() { [...barras.children].forEach((e, i) => { e.firstElementChild.style.transform = `scaleX(${i < b ? 1 : i > b ? 0 : quieto ? 1 : clamp(reloj / L[b].s)})`; if (i === b) e.setAttribute("aria-current", "true"); else e.removeAttribute("aria-current"); }); enIsla.hilo("cambia" in fija.dataset ? 0 : (b + (quieto ? 1 : clamp(reloj / L[b].s))) / L.length); }
  function ponPausa() { const e = $("#pausa"); e.hidden = quieto; e.setAttribute("aria-label", pausa ? tr("Seguir la charla") : tr("Pausar la charla")); e.dataset.p = pausa ? "1" : ""; }

  /** Pasa a la lámina `n` de la charla: aprieta el mando, cambia la pantalla y empieza a hablar. */
  function lamina(n, seca) {
    if (cine.ocupado) return;
    const antes = L[b]?.p; b = clamp(n, 0, L.length - 1); reloj = 0; av = 0; ultima = -1; const q = L[b], yo = ++turno; avance(); cuentaIsla(); subtitula(q.v); cine.plano(q.plano); cine.acerca(1); vozFin = true; son.calla();
    if (q.gala || q.k === "revela") fija.dataset.gala = q.gala ? "1" : "2"; else fija.removeAttribute("data-gala"); if (q.k === "sigue") { fija.style.setProperty("--s", COL[q.j % COL.length]); [...rollo.children].forEach((e, k) => e.toggleAttribute("data-sigue", k === q.j)); } else [...rollo.children].forEach((e) => e.removeAttribute("data-sigue"));
    const aire = () => cine.estreno(q.p ?? 0, q.sob ?? 0, P[act].id === ESTELAR ? foto(`proyectos/${P[act].image}`).im : null);
    if (seca || quieto) { aire(); cine.orador({ x: quieto ? 0 : q.x, habla: quieto ? 0 : 1, gesto: q.gesto ?? "", mira: 0 }); if (quieto) cine.pasa(pinta, "corte"); if (!quieto) habla(q, yo); return; }
    cine.orador({ gesto: "clic", habla: 0, mira: 0 }); clearTimeout(clicT); clicT = setTimeout(() => { if (yo !== turno) return; if (q.k === "revela") { son.estreno(); aire(); cine.orador({ x: q.x, habla: 0, gesto: "", mira: 0 }); setTimeout(() => { if (yo === turno) cine.pasa(pinta, "corte"); }, 850); setTimeout(() => { if (yo !== turno) return; cine.aplauso(5.5); son.aplausos(5); cine.orador({ habla: 1, gesto: q.gesto }); habla(q, yo); }, 1500); return; }
      aire(); son.clic(); if (q.k === "imagen" && antes === 6) setTimeout(() => { if (yo === turno) cine.pasa(pinta, "corte"); }, 640); else { if (q.k === "imagen") cine.acerca(1.05); cine.pasa(pinta, "toma", 0.75, 1); } cine.orador({ x: q.x, habla: 1, gesto: q.gesto ?? "", mira: q.mira ?? 0 }); if (q.mira) setTimeout(() => { if (yo === turno) cine.orador({ mira: 0 }); }, 1500); if (q.k === "cierre") setTimeout(() => { if (yo === turno && !pausa) { cine.aplauso(1.8); son.aplausos(1.8); } }, q.s * 780); habla(q, yo); }, 260);
  }
  function habla(q, yo) { const v = son.dice(q.v); if (v) { vozFin = false; v.then(() => { if (yo === turno) vozFin = true; }); } }

  /* ---- la cuenta atrás: va por tiempo, así se ve igual con la rueda, el dedo o el botón ---- */
  let cta = 0, alCero = null;
  /** Cuenta 3, 2, 1 en la pantalla y sigue con `fin`. */
  function cuentaAtras(espera, fin) { cta = 3 + espera; alCero = fin; numero = -1; pintaCuenta(); }
  function pintaCuenta() { const v = clamp(cta, 0.01, 3), q = Math.ceil(v * 14), n = Math.ceil(v); if (q === numero) return; if (fija.dataset.cuenta !== `${n}`) { fija.dataset.cuenta = n; son.clic(); } numero = q; cine.refresca((g) => cuenta(g, v)); }
  function finCuenta(sigue) { const f = alCero; cta = 0; alCero = null; delete fija.dataset.cuenta; if (sigue) f?.(); }

  /* ---- el paso al siguiente: apagón, luces, los catorce y entra el que toca ---- */
  const anuncio = $("#anuncio"), voz = $("#voz"); let letras = 0, cambio = 0;
  function descifra(txt, ms) { cancelAnimationFrame(letras); const t0 = performance.now(), paso = (t) => { const k = clamp((t - t0) / ms), n = Math.floor(k * txt.length); anuncio.textContent = txt.slice(0, n) + [...txt.slice(n, n + 5)].map((c) => (c === " " ? " " : LETRAS[Math.floor(Math.random() * LETRAS.length)])).join(""); if (k < 1) letras = requestAnimationFrame(paso); else anuncio.textContent = txt; }; paso(t0); }
  function avisa(q, elegido) { if (q < 0) return; cuentaIsla(elegido ? undefined : q); const p = P[q]; anuncio.style.setProperty("--c", COL[q % COL.length]); anuncio.toggleAttribute("data-elegido", elegido); [...rollo.children].forEach((e, k) => e.toggleAttribute("data-luz", k === q && !elegido)); if (elegido) { cine.color(COL[q % COL.length]); descifra(p.id === ESTELAR ? tr("El gran estreno") : p.title, 320); son.golpe(); if (p.id === ESTELAR) { const c = cambio; setTimeout(() => { if (c === cambio && act === q) animar(anuncio, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "none" }).then(() => { if (c === cambio && act === q) anuncio.textContent = ""; }); }, 1500); } } else anuncio.textContent = p.title; }
  function alinea(i, seca) { [...rollo.children].forEach((e, k) => e.setAttribute("aria-pressed", k === i)); const e = rollo.children[i]; rollo.scrollTo({ left: e.offsetLeft - (rollo.clientWidth - e.offsetWidth) / 2, behavior: quieto || seca ? "instant" : "smooth" }); fija.style.setProperty("--c", COL[i % COL.length]); const j = (i + 1) % N; $("#cuentaP").textContent = tr("{0} de {1}", i + 1, N); $("#sigueP").innerHTML = `<img src="clawd/${cara(P[j])}.png" alt=""><span>${tr("Que pase")}</span><b>${esc(P[j].title)}</b>`; retrata($("#sigueP img"), j); $("#sigueP").style.setProperty("--s", COL[j % COL.length]); }
  async function pon(i, seca) {
    i = (i + N) % N; if (i === act && listo && !seca) { if (cine.ocupado || cta > 0) salta(); else lamina(0); return; }
    const p = P[i], enCurso = cine.ocupado, previa = seca !== "apertura" ? (g) => cuenta(g, 3) : pinta; finCuenta(false); act = i; L = charla(i); b = 0; reloj = 0; av = 0; turno++; clearTimeout(clicT); son.calla(); alinea(i, seca === true);
    if (enCurso && cine.apunta(i, previa)) return; // sigue el mismo cambio, con otro elegido
    const yo = ++cambio; await Promise.race([p.image ? foto(`proyectos/${p.image}`).lista : null, new Promise((ok) => setTimeout(ok, 700))]); if (yo !== cambio) return; cine.acerca(1);
    if (quieto || seca === true) { cine.actua(i); cine.color(COL[i % COL.length]); cine.pasa(pinta, "corte"); escribe(p); ponBarras(); lamina(0, true); return; }
    fija.dataset.cambia = ""; anuncio.textContent = ""; $("#saltar").hidden = false; cuentaIsla(); enIsla.hilo(0); [...rollo.children].forEach((e) => e.removeAttribute("data-sigue")); cine.orador({ habla: 0, gesto: "", mira: 0 }); cine.estreno(0, 0); cine.aplauso(1.2); son.aplausos(3);
    await cine.presenta(i, previa, GRANDES[nCambio++ % GRANDES.length], seca === "apertura" ? 0.13 : 0.07, avisa); if (yo !== cambio) return;
    anuncio.textContent = ""; if (seca !== "apertura") { await new Promise((ok) => cuentaAtras(0, ok)); if (yo !== cambio) return; cine.pasa(pinta, "toma", 0.75); }
    $("#saltar").hidden = true; [...rollo.children].forEach((e) => e.removeAttribute("data-luz")); escribe(P[act]); voz.textContent = tr("{0}, charla {1} de {2}", P[act].title, act + 1, N); ponBarras(); delete fija.dataset.cambia; lamina(0, true);
    [...info.children].forEach((e, k) => animar(e, [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: k * 60, easing: "cubic-bezier(.22,1.1,.36,1)" }));
  }
  function salta() { if (cta > 0) finCuenta(true); else cine.salta(); }
  $("#saltar").onclick = salta;

  /* ---- reloj de la charla ---- */
  let ant = 0, tarda = 16, cedida = false;
  /** Si la sala va justa, su dibujo espera mientras la isla cambia de forma; la charla sigue contando. */
  enIsla.cede = (v) => { const c = v && visible && tarda > 34; if (c !== cedida) { cedida = c; cine.activa(visible && !c); } };
  function tic(ms) {
    if (!visible) return; requestAnimationFrame(tic); const dt = Math.min(0.1, (ms - ant) / 1000); if (!cedida) tarda += (Math.min(ms - ant, 600) - tarda) * 0.12; ant = ms; if (cta > 0 && !document.hidden) { cta -= dt / 0.62; if (cta > 0) pintaCuenta(); else finCuenta(true); return; } if (!listo || pausa || quieto || cine.ocupado || "cambia" in fija.dataset || dlg.open || document.hidden || !L.length) return;
    reloj += dt; const q = L[b], n = Math.floor(clamp((reloj - 0.25) / (q.s - 1.1)) * palabras.length); palabras.forEach((w, i) => { if (i < n && !w.className) w.className = "ya"; }); if (n >= palabras.length && vozFin) cine.orador({ habla: 0 });
    if (q.k === "terminal") { const m = d.term[P[act].id].lines.length; av = clamp((reloj - 0.7) / (q.s - 2)); const l = Math.max(1, Math.round(av * m)); if (l !== ultima && reloj > 1.1) { ultima = l; cine.refresca(pinta); } }
    if (reloj >= q.s && (vozFin || reloj > q.s * 2.4)) { if (b < L.length - 1) lamina(b + 1); else pon(act + 1); } avance();
  }
  const sigue = (s) => { if (cine.ocupado || cta > 0) { if (s > 0) salta(); return; } if (s > 0 && b === L.length - 1) pon(act + 1); else if (s < 0 && b === 0) pon(act - 1); else lamina(b + s); };
  barras.addEventListener("click", (e) => { const q = e.target.closest("button"); if (q) lamina(+q.dataset.t); });
  $("#pausa").onclick = () => { pausa = !pausa; ponPausa(); if (pausa) { son.calla(); cine.orador({ habla: 0 }); } else { cine.orador({ habla: 1 }); if (son.sonido.si) lamina(b); } };
  $("#sonido").onclick = () => { const v = !son.sonido.si; son.activa(v); const e = $("#sonido"); e.setAttribute("aria-pressed", v); if (v && listo && !cine.ocupado && !cta && !pausa) lamina(b); else vozFin = true; };

  /* ---- entrada: al bajar se asoma el telón; pasado un tercio se abre solo, cuenta 3, 2, 1 y sube el primero.
     Lo que queda de recorrido es de la función: se puede seguir bajando sin que la sala se vaya enseguida. ---- */
  const ABRE = 0.34, CIERRA = 0.2, largo = () => sec.offsetHeight - fija.offsetHeight;
  function empieza() { listo = true; delete fija.dataset.espera; $("#panel").inert = false; pausa = quieto; cine.entra(1, quieto); pon(act, quieto ? true : "apertura"); }
  /** De vuelta al telón: se corta lo que hubiera en marcha y la próxima entrada empieza de cero. */
  function recoge() {
    dentro = listo = false; cambio++; turno++; clearTimeout(clicT); finCuenta(false); cine.apura(); son.calla(); fija.dataset.espera = ""; delete fija.dataset.cambia; fija.removeAttribute("data-gala"); $("#panel").inert = true; $("#saltar").hidden = true; anuncio.textContent = "";
    [...rollo.children].forEach((e) => { e.removeAttribute("data-luz"); e.removeAttribute("data-sigue"); }); cine.orador({ habla: 0, gesto: "", mira: 0, x: 0 }); cine.estreno(0, 0); cine.plano({}); cine.refresca((g) => cuenta(g, 3)); cuentaIsla();
  }
  function scroll() {
    const fijo = largo() < 40, y = -sec.getBoundingClientRect().top, k = quieto ? 1 : fijo ? (y > -innerHeight * 0.45 ? 1 : dentro ? ABRE : 0) : clamp(y / largo());
    if (dentro && k < CIERRA) recoge();
    if (!dentro && k >= ABRE) { dentro = true; if (quieto) empieza(); else { cine.entra(0.7); cuentaAtras(fijo ? 0 : 0.6, empieza); } }
    if (!dentro) cine.entra(k); const v = dentro ? 1 : clamp((k * 1.1) / ABRE), c = $("#cartelera"); c.style.opacity = 1 - v; c.style.transform = `translateY(${-v * 40}px)`; c.inert = v > 0.6; c.style.visibility = v >= 1 ? "hidden" : "";
  }
  /** Con el telón abierto la sala es toda la pantalla: la isla pasa a ser el mando de la charla y vuelve al salir. */
  let enSala = null;
  function aparta() { const q = fija.getBoundingClientRect(), v = dentro && q.top < 40 && q.bottom > innerHeight * 0.6; if (v === enSala) return; enSala = v; document.documentElement.toggleAttribute("data-funcion", v); cuentaIsla(); }
  addEventListener("scroll", () => { scroll(); aparta(); }, { passive: true }); addEventListener("resize", () => { scroll(); aparta(); });
  $("#telon").onclick = () => scrollTo({ top: sec.offsetTop + largo() * 0.55, behavior: quieto ? "instant" : "smooth" });

  /* ---- mandos ---- */
  $("#antes").onclick = () => sigue(-1); $("#despues").onclick = () => sigue(1); $("#sigueP").onclick = () => pon(act + 1);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && (cine.ocupado || cta > 0)) salta(); if (!listo || !visible || dlg.open || "os" in document.documentElement.dataset || e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft") || e.target.closest?.("input,select,textarea,#torres,#legenda")) return; if (fija.getBoundingClientRect().bottom < innerHeight * 0.6) return; e.preventDefault(); if (e.shiftKey) pon(act + (e.key === "ArrowRight" ? 1 : -1)); else sigue(e.key === "ArrowRight" ? 1 : -1); });
  let g = null, arr = false; rollo.addEventListener("pointerdown", (e) => { arr = false; if (e.pointerType === "mouse" && !e.button) g = { x: e.clientX, s: rollo.scrollLeft }; });
  addEventListener("pointermove", (e) => { if (g) { const dx = e.clientX - g.x; if (!arr && Math.abs(dx) > 6) { arr = true; rollo.dataset.arr = ""; } if (arr) rollo.scrollLeft = g.s - dx; } if (e.pointerType === "mouse" && visible) cine.puntero((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }, { passive: true });
  addEventListener("pointerup", () => { g = null; delete rollo.dataset.arr; });
  rollo.addEventListener("click", (e) => { if (arr) { arr = false; return; } const q = e.target.closest(".quien"); if (q) pon(+q.dataset.i); });
  let s0 = null; const area = $("#toca"); area.addEventListener("pointerdown", (e) => { s0 = e.clientX; }); area.addEventListener("pointercancel", () => { s0 = null; }); area.addEventListener("pointerup", (e) => { if (s0 === null) return; const dx = e.clientX - s0; s0 = null; if (listo) sigue(dx > 40 ? -1 : 1); });
  new IntersectionObserver((es) => { const v = es.at(-1).isIntersecting; if (v === visible) return; visible = v; cine.activa(v); if (v) { ant = performance.now(); requestAnimationFrame(tic); } else son.calla(); }).observe(fija);

  alinea(0, true); cine.color(COL[0]); L = charla(0); escribe(P[0]); ponBarras(); subtitula(L[0].v); fija.dataset.espera = ""; $("#panel").inert = true;
  Promise.all([foto(`proyectos/${P[0].image}`).lista, document.fonts?.load?.("800 40px 'Plus Jakarta Sans Variable'").catch(() => {})]).then(() => { cine.refresca((q) => cuenta(q, 3)); scroll(); aparta(); sec.dataset.lista = ""; });
  return { cine, pon, lamina, sonido: son, /** Vuelve a la sala y pasa ese proyecto. */ proyecta(id) { const i = P.findIndex((p) => p.id === id), ya = listo; if (!ya) { act = i; alinea(i, true); } scrollTo({ top: sec.offsetTop + largo() * 0.55, behavior: quieto || !ya ? "instant" : "smooth" }); if (ya) setTimeout(() => pon(i), quieto ? 0 : 650); } };
}
