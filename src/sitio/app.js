// Portada: carga la escena 3D, el gesto de girar, la noche, el vuelo hacia Eidan OS y lo que hay al bajar.
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/silkscreen";
import "./estilos.css";
import "./secciones.css";
import "./carnet.css";
import "./ruta.css";
import "./charla.css";
import "./os.css";
import "./isla.css";
import { datos, extra } from "./datos";
import { escena3d } from "./escena3d.js";
import { tr, traducir, ingles } from "./idioma.js";
import { switchLang } from "@/i18n/lang";
import { $, $$, clamp, quieto, esCelular } from "./util.js";
import { montarCarnet } from "./carnet.js";
import { montarObra } from "./obra.js";
import { crearOS } from "./os.js";
import { montarEleccion } from "./eleccion.js";
import { montarSobre } from "./camino.js";
import { montarRuta } from "./ruta.js";
import { montarTorres } from "./torres.js";
import { montarContacto } from "./contacto.js";
import { montarIsla } from "./isla.js";

const raiz = document.documentElement, portada = $("#inicio"), lienzo = $("#escena");
traducir(document.body);
if (ingles) document.title = tr(document.title);
document.documentElement.dataset.texto = "";
/* El idioma se decide al cargar (los datos lo eligen al importarse): cambiarlo recarga en la misma sección. */
for (const b of $$("[data-idioma]", $("#isla"))) {
  if (ingles) { b.textContent = "ES"; b.lang = "es"; b.setAttribute("aria-label", "Leerlo en español"); }
  b.onclick = () => switchLang(ingles ? "es" : "en", $$("main > section[id]").find((x) => x.getBoundingClientRect().bottom > innerHeight * 0.4)?.id ?? "inicio");
}
if (ingles) for (const a of $$("[data-resumen]")) a.href = "./summary/";
for (const el of $$("[data-t]")) el.textContent = datos.profile[el.dataset.t] ?? "";
$("#aLinkedin").href = datos.profile.linkedin;

/* ---------- escena ---------- */
const gpu = escena3d();
let mundo = null, noche = true, visible = true, volando = false, tapada = false, cede = false;
const zonas = { monitor: $("#zMonitor"), tablet: $("#zTablet") };
const movil = esCelular() || matchMedia("(pointer:coarse)").matches;
$("#pista").textContent = movil ? tr("Gira la escena con el dedo. Toca el monitor para entrar.") : tr("Arrastra para girar la escena. Pulsa el monitor para entrar.");
const ETAPA = { sprites: tr("Llamando a Buddy"), world: tr("Sembrando el prado"), desk: tr("Montando el escritorio"), ready: tr("Encendiendo las luces") };
const activar = () => { mundo?.setActive(visible && !document.hidden && (volando || (!tapada && !cede))); mide3d(); };
/* Cuánto tarda de verdad cada cuadro con la escena a la vista. Si el equipo va justo, la escena espera quieta el medio segundo
   que la isla tarda en cambiar de forma: así la isla nunca va a tirones. Con un equipo holgado no se detiene nada. */
let tardanza = 16, antes3d = 0, mide = 0;
function mide3d() { if (mide || !mundo || !visible || cede) return; antes3d = 0; mide = requestAnimationFrame(function m(t) { if (antes3d) tardanza += (Math.min(t - antes3d, 600) - tardanza) * 0.15; antes3d = t; mide = mundo && visible && !cede && !document.hidden ? requestAnimationFrame(m) : 0; }); }
const alMover = (v) => { const c = v && tardanza > 30; if (c !== cede) { cede = c; activar(); } };

async function cargarEscena() {
  if (!gpu) return sinEscena("");
  const { createWorld } = await import("./mundo");
  const mes = new Date().getMonth(), navidad = mes === 10 || mes === 11;
  mundo = await createWorld({
    canvas: lienzo, base: "./", quality: "alta", movil, xmas: navidad, hat: navidad ? "santa-hat" : null, still: quieto, night: noche,
    onProgress: (p, e) => { $("#cargaBarra").style.transform = `scaleX(${p})`; $("#cargaTexto").textContent = ETAPA[e] ?? ""; },
    onProject: (pts) => { for (const id in zonas) zonas[id].style.transform = `translate(${pts[id].x.toFixed(1)}px,${pts[id].y.toFixed(1)}px) translate(-50%,-50%)`; },
  });
  mundo.resize();
  activar();
  portada.dataset.lista = "";
  setTimeout(() => { const r = mundo.clawdRect(); if (r) $("#zClawd").style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; }, 2800);
  new ResizeObserver(() => mundo.resize()).observe(portada);
}
/** Sin GPU, con ahorro de datos o si WebGL falla: Buddy en pixel art y todo lo demás igual. */
function sinEscena(aviso) {
  mundo = null; portada.dataset.lista = ""; raiz.classList.add("sin3d"); $("#pista").textContent = aviso; $("#plano").hidden = false;
  for (const el of [$("#noche"), zonas.monitor, zonas.tablet, $("#zClawd")]) el.hidden = true;
}
cargarEscena().catch((e) => { console.warn("escena", e); sinEscena(tr("Este navegador no pudo abrir la escena 3D.")); });

let soltar = 0;
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting; activar();
  clearTimeout(soltar);
  // Lejos de la portada el lienzo suelta su memoria de vídeo (lo que cerraba la pestaña en iPhone).
  if (visible) mundo?.setNear(true); else soltar = setTimeout(() => mundo?.setNear(false), 1500);
}, { rootMargin: "20% 0px" }).observe(portada);
document.addEventListener("visibilitychange", activar);
addEventListener("scroll", () => { if (visible) mundo?.setScroll(scrollY / innerHeight); }, { passive: true });

$("#noche").onclick = (e) => {
  noche = !noche;
  e.currentTarget.setAttribute("aria-pressed", noche);
  portada.toggleAttribute("data-dia", !noche);
  mundo?.setNight(noche);
  os.setNoche(noche);
};

/* Girar: un solo gesto para ratón y dedo. En vertical manda el desplazamiento de la página (touch-action: pan-y). */
let g = null;
const enCaja = (x, y, r, extra = 0) => r && x > r.left - extra && x < r.left + r.width + extra && y > r.top - extra && y < r.top + r.height + extra;
lienzo.addEventListener("pointerdown", (e) => { if (e.button) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), vx: 0, vy: 0, mov: false }; });
addEventListener("pointermove", (e) => {
  if (!g || e.pointerId !== g.id) {
    if (e.pointerType === "mouse" && visible && !volando && !tapada) {
      mundo?.pointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
      if (e.target === lienzo) apuntar(e.clientX, e.clientY);
    }
    return;
  }
  const dx = e.clientX - g.x, dy = e.clientY - g.y, t = performance.now(), dt = Math.max(1, t - g.t);
  if (!g.mov && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return;
  if (!g.mov) { g.mov = true; portada.dataset.gira = ""; }
  g.vx = g.vx * 0.6 + (dx / dt) * 400; g.vy = g.vy * 0.6 + (dy / dt) * 400;
  g.x = e.clientX; g.y = e.clientY; g.t = t;
  mundo?.drag(dx, e.pointerType === "mouse" ? dy : 0);
}, { passive: true });
const fin = (e) => {
  if (!g || e.pointerId !== g.id) return;
  const era = g; g = null; delete portada.dataset.gira;
  if (era.mov) { const quietoAntes = performance.now() - era.t > 90; mundo?.release(quietoAntes ? 0 : era.vx, quietoAntes || e.pointerType !== "mouse" ? 0 : era.vy); return; }
  if (e.type === "pointercancel") return;
  const z = queHay(e.clientX, e.clientY);
  if (z === "clawd") saludar(); else if (z) entrar(z);
};
addEventListener("pointerup", fin); addEventListener("pointercancel", fin);

function queHay(x, y) {
  if (!mundo) return null;
  const c = lienzo.getBoundingClientRect();
  for (const id of ["monitor", "tablet"]) {
    const r = zonas[id].getBoundingClientRect();
    if (enCaja(x, y, r, movil ? 10 : 0)) return id;
  }
  const r = mundo.clawdRect();
  return r && enCaja(x - c.left, y - c.top, r) ? "clawd" : null;
}
let sobre = null;
function apuntar(x, y) {
  const z = queHay(x, y);
  if (z === sobre) return;
  sobre = z; lienzo.style.cursor = z ? "pointer" : "";
  mundo.hover(z === "monitor" || z === "tablet" ? z : null);
}
let calma = 0;
function saludar() {
  mundo?.poke(); mundo?.setFrame("clawd-hands-up");
  clearTimeout(calma); calma = setTimeout(() => mundo?.setFrame("clawd-coding"), 1700);
}
$("#zClawd").onclick = saludar;
for (const id in zonas) zonas[id].onclick = () => entrar(id);

/* ---------- Eidan OS ---------- */
const os = crearOS($("#os"), datos, { alSalir: salir, alNoche: (n) => { if (n !== noche) $("#noche").click(); } });
os.setNoche(noche);

async function entrar(id = "monitor") {
  if (volando || tapada) return;
  volando = true;
  scrollTo({ top: 0, behavior: "instant" });
  portada.dataset.vuela = "";
  raiz.dataset.os = "";
  if (mundo && !quieto) {
    visible = true; mundo.setNear(true); activar();
    os.prepara();
    const marco = lienzo.getBoundingClientRect();
    await mundo.fly({ id, inside: true }, movil ? 1500 : 1650, (r, t) => os.portal({ x: r.x + marco.left, y: r.y + marco.top, w: r.w, h: r.h }, clamp((t - 420) / 420)));
  }
  tapada = true; volando = false; activar();
  raiz.style.overflow = "hidden";
  os.abre(id === "tablet" ? "sobre" : "proyectos", !mundo || quieto);
}
/** Desde la elección no hay vuelo 3D: el sistema crece desde la pantalla pequeña y al salir vuelve a ella. */
let origen = null;
const tramoOS = (r, ida) => new Promise((ok) => {
  const F = { x: 0, y: 0, w: innerWidth, h: innerHeight }, D = 620, t0 = performance.now();
  (function paso(t) { const k = clamp((t - t0) / D), e = ida ? 1 - (1 - k) ** 4 : 1 - k * k * (3 - 2 * k), m = (a, b) => a + (b - a) * e; os.portal({ x: m(r.left, F.x), y: m(r.top, F.y), w: m(r.width, F.w), h: m(r.height, F.h) }, ida ? clamp(k * 5) : clamp((1 - k) * 5)); k < 1 ? requestAnimationFrame(paso) : ok(); })(t0);
});
async function entrarDesde(el) {
  if (volando || tapada) return;
  origen = el; volando = true; raiz.dataset.os = "";
  if (!quieto) { os.prepara(); await tramoOS(el.getBoundingClientRect(), true); }
  volando = false; tapada = true; activar(); raiz.style.overflow = "hidden"; os.abre("proyectos", true);
}
async function salir() {
  if (origen) {
    const el = origen; origen = null; raiz.style.overflow = "";
    if (!quieto) { os.cierra(true); await tramoOS(el.getBoundingClientRect(), false); }
    os.cierra(); tapada = false; delete raiz.dataset.os; activar(); $("#irOS").focus({ preventScroll: true }); return;
  }
  raiz.style.overflow = "";
  volando = true; tapada = false; activar();
  if (mundo && !quieto) {
    os.cierra(true);
    const marco = lienzo.getBoundingClientRect();
    await mundo.fly(null, 1350, (r, t) => os.portal({ x: r.x + marco.left, y: r.y + marco.top, w: r.w, h: r.h }, 1 - clamp((t - 200) / 380)));
  }
  os.cierra();
  volando = false; delete portada.dataset.vuela; delete raiz.dataset.os; activar();
}
for (const b of $$("[data-abrir-os]")) b.onclick = () => entrar("monitor");

/* ---------- lo que hay al bajar ---------- */
montarEleccion(datos, entrarDesde);
const carnet = montarCarnet(datos, gpu);
montarSobre(datos);
const ruta = montarRuta(datos, gpu);
/* La sala de Proyectos es otra escena 3D: su código y su lienzo llegan cuando la sección se acerca. */
const sala = $("#proyectos"), todo = { ...datos, ...extra };
if (!gpu) sala.dataset.plana = "";
$("#proyP").textContent = tr("{0} proyectos, cada uno con su charla. El primero ya está detrás del telón.", datos.projects.length);
let funcion = null;
/** Las láminas se dibujan en lienzos: esperan a sus dos letras (con tope, por si no llegan). */
const letras = () => Promise.race([Promise.all(["800 40px 'Plus Jakarta Sans Variable'", "600 30px 'Inter Variable'"].map((f) => document.fonts.load(f))).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
const abreSala = () => (funcion ??= Promise.all([import("./funcion.js"), letras()]).then(([m]) => m.montarFuncion(todo, gpu)).catch((e) => { funcion = null; throw e; }));
async function verCharla(id) { if (!funcion) sala.scrollIntoView({ behavior: "instant" }); (await abreSala()).proyecta(id); }
$("#telon").onclick = () => abreSala().then(() => $("#telon").click());
new IntersectionObserver((q, o) => { if (q.at(-1).isIntersecting) abreSala().then(() => o.disconnect(), (e) => console.warn("La sala no cargó:", e)); }, { rootMargin: "120% 0px" }).observe(sala);
const torres = montarTorres(todo, verCharla, gpu, letras), obra = montarObra(gpu);
// `?diag=1` deja las dos escenas a mano para medirlas, como en la portada anterior.
if (new URLSearchParams(location.search).get("diag") === "1") window.__sitio = { sala: () => funcion, torres, obra, carnet, ruta, get pieza() { return pieza.prueba; }, get tardanza() { return tardanza; } };
const pared = montarContacto(datos, gpu); if (window.__sitio) window.__sitio.pared = pared;
const pieza = montarIsla(datos, { entrar, verCharla, alMover });
/* Enlaces con #: los de ahora, los de la versión anterior (#sobre-mi, #proyecto-…) y #eidan-os. */
const destino = decodeURIComponent(location.hash.slice(1)), cual = destino.startsWith("proyecto-") && datos.projects.find((p) => p.id === destino.slice(9));
if (cual) verCharla(cual.id);
else if (destino === "eidan-os") entrar();
else if (destino) document.getElementById(destino === "sobre-mi" ? "carnet" : destino)?.scrollIntoView({ behavior: "instant" });
