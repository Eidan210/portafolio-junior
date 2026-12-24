// La isla: una sola cápsula que cambia de forma. Arriba es el menú; al bajar dice dónde estás y ofrece lo que ahí sirve;
// en una charla es su mando; al tocarla se abre con secciones, accesos y los proyectos; y si copias el correo, avisa ella.
import { $, $$, clamp, muelle, quieto, esc } from "./util.js";
import { tr } from "./idioma.js";
import { crearPieza } from "./pieza.js";
import { COL, cara } from "./laminas.js";

/** Cada sección: su nombre, la cara de Buddy y la acción que más sirve estando ahí. */
const LUGAR = {
  inicio: ["Eidan Cuadros", "clawd", "os"], elige: [tr("Elige cómo verlo"), "clawd-thinking", "os"], carnet: [tr("Carnet"), "clawd-happy", "cv"],
  sobre: [tr("Cómo trabajo"), "clawd-looking-right", "escribe"], trayectoria: [tr("Trayectoria"), "clawd-looking-right", "linkedin"], stack: ["Stack", "clawd-coding", "charlas"],
  proyectos: [tr("Proyectos"), "clawd-sunglasses", "telon"], proyecto: [tr("En obra"), "clawd-exclamation-mark", "escribe"], contacto: [tr("Contacto"), "clawd-in-love", "correo"],
};
const ACCION = { os: ["button", "Eidan OS"], cv: ["cv", tr("Ver CV")], escribe: ["#contacto", tr("Escríbeme")], linkedin: ["linkedin", "LinkedIn"], charlas: ["#proyectos", tr("Ver las charlas")], telon: ["button", tr("Abrir el telón")], vuelve: ["button", tr("Volver a la charla")], correo: ["button", tr("Copiar correo")] };

let recibe = () => {}, pideHilo = () => {};
/** Lo que la sala de Proyectos le cuenta a la isla: quién habla (o null) y cuánto lleva la charla. */
export const enIsla = { charla: (e) => recibe(e), hilo: (v) => pideHilo(v) };

/** Copia un texto; devuelve si se pudo. Sin permiso de portapapeles, prueba a la antigua. */
async function copia(t) {
  try { await Promise.race([navigator.clipboard.writeText(t), new Promise((ok, no) => setTimeout(no, 900))]); return true; } catch { /* sigue abajo */ }
  const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(a); a.select();
  let si = false; try { si = document.execCommand("copy"); } catch { /* no se pudo */ } a.remove(); return si;
}

/** `alMover(true|false)`: la isla empezó o terminó de moverse, para que la página le ceda el paso si va justa. */
export function montarIsla(d, { entrar, verCharla, alMover = () => {} }) {
  const isla = $("#isla"), via = $("#via"), viajero = $("#viajero"), hilo = $("#hilo"), panel = $("#panelI"), ancha = matchMedia("(min-width:1100px)"), rostros = Object.fromEntries($$(".rostro", isla).map((r) => [r.dataset.r, r]));
  let lugar = "inicio", forma = "", abierta = "", aviso = false, sala = null, leido = 0, enCharla = 0, yAbre = 0, espera = 0, tAviso = 0, vuelta = null, calma = false, raton = null, dir = 1, tTitulo = 0, encima = false;
  const pieza = crearPieza(isla, $(".islaC", isla), (v) => { alMover(v || encima); enIsla.cede?.(v); });

  /* ---- la forma: qué cara enseña; el viaje de una a otra lo hace `pieza.js` ---- */
  function ponForma(seca) {
    const f = abierta ? "panel" : aviso ? "aviso" : sala?.sala ? "charla" : lugar === "inicio" && ancha.matches ? "menu" : "viva";
    if (f === forma) return pieza.remide();
    const foco = rostros[forma]?.contains(document.activeElement); forma = isla.dataset.forma = f; for (const k in rostros) rostros[k].inert = k !== f;
    if (foco && f !== "panel") (f === "aviso" ? null : rostros[f].querySelector("[data-abre-isla]"))?.focus({ preventScroll: true });
    ponHilo(); pieza.pasa(rostros[f], { seca: seca === true });
  }
  const ro = new ResizeObserver((es) => { if (es.some((e) => e.target === pieza.cara)) pieza.remide(); }); for (const k in rostros) ro.observe(rostros[k]);

  /* ---- abrir y cerrar ---- */
  function abre(como, desde) {
    clearTimeout(espera); if (abierta) { abierta = como; return; } abierta = como; yAbre = scrollY; vuelta = desde; panel.scrollTop = 0;
    for (const b of $$("[data-abre-isla]", isla)) b.setAttribute("aria-expanded", true); ponForma();
    if (como !== "raton") panel.focus({ preventScroll: true });
    const e = $("[data-habla]", panel), q = $("#pFila"); if (e) q.scrollLeft = e.offsetLeft - (q.clientWidth - e.offsetWidth) / 2;
  }
  function cierra(devuelve) {
    clearTimeout(espera); if (!abierta) return; const dentro = panel.contains(document.activeElement); abierta = ""; calma = true;
    for (const b of $$("[data-abre-isla]", isla)) b.setAttribute("aria-expanded", false); ponForma();
    if (devuelve || dentro) { const b = rostros[forma].contains(vuelta) ? vuelta : rostros[forma].querySelector("[data-abre-isla]"); b?.focus({ preventScroll: true }); }
  }
  for (const b of $$("[data-abre-isla]", isla)) b.onclick = () => abre("toque", b);
  $("#cierraI").onclick = () => cierra(true);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && abierta) { e.stopImmediatePropagation(); cierra(true); } }, true);
  addEventListener("pointerdown", (e) => { if (abierta && !isla.contains(e.target)) cierra(); });
  isla.addEventListener("focusout", (e) => { if (abierta && abierta !== "raton" && e.relatedTarget && !isla.contains(e.relatedTarget)) cierra(); });
  /* Con ratón basta posarse en el nombre; al apartarse se recoge. Un toque o un clic la dejan abierta. */
  $(".aqui", rostros.viva).addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || abierta || calma || raton) return; raton = setTimeout(() => { raton = null; if (!abierta && forma === "viva") abre("raton", $(".aqui", rostros.viva)); }, 130); });
  $(".aqui", rostros.viva).addEventListener("pointerleave", () => { clearTimeout(raton); raton = null; });
  isla.addEventListener("pointerleave", (e) => { if (e.pointerType !== "mouse") return; calma = encima = false; pieza.golpe(0); if (abierta === "raton") espera = setTimeout(() => cierra(), 260); });
  isla.addEventListener("pointerenter", (e) => { clearTimeout(espera); encima = e.pointerType === "mouse"; if (encima && !abierta) pieza.aprieta(1.025); });
  /* Al pulsar, la cápsula entera cede bajo el dedo y vuelve. */
  isla.addEventListener("pointerdown", () => { if (!abierta) pieza.aprieta(0.955); }); for (const q of ["pointerup", "pointercancel", "pointerleave"]) isla.addEventListener(q, () => pieza.aprieta(1));
  panel.addEventListener("click", (e) => { if (e.target.closest("a,[data-abrir-os]")) cierra(); });

  /* ---- avisos: la isla lo dice y vuelve a lo suyo ---- */
  function di(txt) { cierra(); clearTimeout(tAviso); $("#aT").textContent = $("#aT").dataset.v = txt; $("#avisoI").textContent = txt; aviso = true; ponForma(); pieza.golpe(-1.4); tAviso = setTimeout(() => { aviso = false; $("#avisoI").textContent = ""; ponForma(); }, 2400); }
  const correo = async () => di((await copia(d.profile.email)) ? tr("Correo copiado") : d.profile.email);

  /* ---- dónde estás ---- */
  const cv = $(".pAcc .fuerte", panel).getAttribute("href");
  function ponAccion() {
    const id = sala?.lista && lugar === "proyecto" ? "vuelve" : LUGAR[lugar][2], [a, t] = ACCION[id], v = $("#vA"); if (v.dataset.a === id) return; v.dataset.a = id;
    v.innerHTML = a === "button" ? `<button type="button" class="hace" data-m="accion"><span>${t}</span></button>` : `<a class="hace" ${a[0] === "#" ? `href="${a}"` : `href="${a === "cv" ? cv : d.profile.linkedin}" target="_blank" rel="noopener"`} data-m="accion"><span>${t}</span></a>`;
    if (id === "os") v.firstChild.onclick = () => entrar("monitor"); if (id === "correo") v.firstChild.onclick = correo; if (id === "telon" || id === "vuelve") v.firstChild.onclick = () => $("#telon").click();
  }
  function ponLugar(id) {
    if (!LUGAR[id]) return; const cambia = id !== lugar; lugar = id; $("#idiomaV").hidden = id !== "inicio"; const [t, img] = LUGAR[id]; pieza.texto($("#vT"), t, dir); $("#vImg").src = `clawd/${img}.png`; ponAccion();
    for (const a of $$(".saltos a,.pSec a", isla)) { const si = a.hash === "#" + id; if (si) { a.setAttribute("aria-current", "true"); a.dataset.visto = ""; } else a.removeAttribute("aria-current"); }
    ponForma(); if (cambia && forma === "viva") pieza.golpe(0.8);
  }
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) ponLugar(e.target.id); }, { rootMargin: "-45% 0px -54% 0px" });
  for (const id in LUGAR) io.observe($("#" + id));

  /* ---- el mando de la charla ---- */
  let cual = -1;
  recibe = (e) => {
    sala = e; if (e) {
      // Mientras la presentación recorre a todos, los nombres pasan de golpe; cuando hay uno elegido, entra con su salto.
      const T = $("#cT"), ya = performance.now(), veloz = ya - tTitulo < 220; if (T.textContent !== e.titulo) { tTitulo = ya; if (veloz || forma !== "charla") T.textContent = T.dataset.v = e.titulo; else pieza.texto(T, e.titulo); }
      if (forma === "charla") { if (pieza.texto($("#cS"), e.dice) && e.dice === tr("Que pase")) pieza.golpe(1.2); } else $("#cS").textContent = e.dice; isla.style.setProperty("--c", e.color); rostros.charla.toggleAttribute("data-cambia", e.cambia);
      if (e.i !== cual) { cual = e.i; const q = $("#cImg"); if (e.cara) { const c = document.createElement("canvas"); c.width = c.height = 96; c.getContext("2d").drawImage(e.cara, 0, 0, 96, 96); q.replaceChildren(c); } else q.innerHTML = `<img src="clawd/${e.img}.png" alt="">`; [...$("#pFila").children].forEach((b, i) => b.toggleAttribute("data-habla", i === e.i)); }
    } else { cual = -1; for (const b of $("#pFila").children) b.removeAttribute("data-habla"); }
    ponAccion(); ponForma();
  };
  pideHilo = (v) => { enCharla = v; if (forma === "charla") ponHilo(); };

  /* ---- los proyectos, a un toque ---- */
  $("#pFila").innerHTML = d.projects.map((p, i) => `<button type="button" data-e data-i="${i}" style="--c:${COL[i % COL.length]}"><span><img src="clawd/${cara(p)}.png" alt="" loading="lazy"></span><b>${esc(p.title)}</b></button>`).join("");
  $("#pFila").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; cierra(); verCharla(d.projects[+b.dataset.i].id); };
  $("#iLinkedin").href = d.profile.linkedin; $("#copiaI").onclick = correo;

  /* ---- la tirolesa: el borde de abajo se llena con lo leído y Buddy viaja colgado, balanceándose ---- */
  const pen = { x: 0, v: 0 }; let y0 = scrollY, t0 = 0, vel = 0, anda = false;
  function ponHilo() { const v = forma === "charla" ? enCharla : leido; hilo.style.transform = `translateX(${((v - 1) * 100).toFixed(2)}%)`; via.style.transform = `translateX(${(leido * 100).toFixed(2)}%)`; }
  function paso(t) {
    const dt = clamp((t - t0) / 1000, 0.001, 0.05); t0 = t; vel += ((scrollY - y0) / dt - vel) * 0.3; y0 = scrollY;
    const x = muelle(pen, clamp(vel / 95, -26, 26), dt, 140, 7); viajero.style.rotate = `${x.toFixed(1)}deg`;
    if (Math.abs(x) + Math.abs(pen.v) > 0.3 || Math.abs(vel) > 4) requestAnimationFrame(paso); else { anda = false; viajero.style.rotate = ""; }
  }
  function alBajar() {
    leido = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); isla.toggleAttribute("data-viaja", leido > 0.02 && leido < 0.985); isla.toggleAttribute("data-llego", leido >= 0.985); ponHilo();
    if (scrollY !== y0) dir = scrollY > y0 ? 1 : -1; if (abierta && Math.abs(scrollY - yAbre) > 90) cierra(); if (!anda && !quieto) { anda = true; t0 = performance.now(); y0 = scrollY; vel = 0; requestAnimationFrame(paso); }
  }
  addEventListener("scroll", alBajar, { passive: true }); addEventListener("resize", () => { alBajar(); ponForma(); }); ancha.addEventListener("change", ponForma);
  ponAccion(); ponForma(true); ponLugar("inicio"); alBajar(); document.fonts?.ready.then(() => pieza.remide());
  return pieza;
}
