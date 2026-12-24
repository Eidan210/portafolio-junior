// La isla: una sola cápsula que cambia de forma. Arriba es el menú; al bajar dice dónde estás y ofrece lo que ahí sirve;
// en una charla es su mando; al tocarla se abre con secciones, accesos y los proyectos; y si copias el correo, avisa ella.
import { $, $$, clamp, muelle, quieto, esc } from "./util.js";
import { COL, cara } from "./laminas.js";

/** Cada sección: su nombre, la cara de Buddy y la acción que más sirve estando ahí. */
const LUGAR = {
  inicio: ["Eidan Cuadros", "clawd", "os"], elige: ["Elige cómo verlo", "clawd-thinking", "os"], carnet: ["Carnet", "clawd-happy", "cv"],
  sobre: ["Cómo trabajo", "clawd-looking-right", "escribe"], trayectoria: ["Trayectoria", "clawd-looking-right", "linkedin"], stack: ["Stack", "clawd-coding", "charlas"],
  proyectos: ["Proyectos", "clawd-sunglasses", "telon"], proyecto: ["En obra", "clawd-exclamation-mark", "escribe"], contacto: ["Contacto", "clawd-in-love", "correo"],
};
const ACCION = { os: ["button", "Eidan OS"], cv: ["cv", "Ver CV"], escribe: ["#contacto", "Escríbeme"], linkedin: ["linkedin", "LinkedIn"], charlas: ["#proyectos", "Ver las charlas"], telon: ["button", "Abrir el telón"], vuelve: ["button", "Volver a la charla"], correo: ["button", "Copiar correo"] };

let recibe = () => {}, pideHilo = () => {};
/** Lo que la sala de Proyectos le cuenta a la isla: quién habla (o null) y cuánto lleva la charla. */
export const enIsla = { charla: (e) => recibe(e), hilo: (v) => pideHilo(v) };

/** Copia un texto; devuelve si se pudo. Sin permiso de portapapeles, prueba a la antigua. */
async function copia(t) {
  try { await Promise.race([navigator.clipboard.writeText(t), new Promise((ok, no) => setTimeout(no, 900))]); return true; } catch { /* sigue abajo */ }
  const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(a); a.select();
  let si = false; try { si = document.execCommand("copy"); } catch { /* no se pudo */ } a.remove(); return si;
}

export function montarIsla(d, { entrar, verCharla }) {
  const isla = $("#isla"), via = $("#via"), viajero = $("#viajero"), hilo = $("#hilo"), panel = $("#panelI"), ancha = matchMedia("(min-width:1100px)"), rostros = Object.fromEntries($$(".rostro", isla).map((r) => [r.dataset.r, r]));
  let lugar = "inicio", forma = "", abierta = "", aviso = false, sala = null, leido = 0, enCharla = 0, yAbre = 0, espera = 0, tAviso = 0, vuelta = null, calma = false, raton = null;

  /* ---- la forma: qué cara enseña y cuánto mide; el cambio lo hace el muelle de la hoja de estilos ---- */
  function ponForma() {
    const f = abierta ? "panel" : aviso ? "aviso" : sala?.sala ? "charla" : lugar === "inicio" && ancha.matches ? "menu" : "viva";
    if (f !== forma) {
      const antes = rostros[forma], foco = antes?.contains(document.activeElement); forma = isla.dataset.forma = f;
      for (const k in rostros) { const si = k === f; rostros[k].toggleAttribute("data-si", si); rostros[k].inert = !si; }
      if (foco && f !== "panel") (f === "aviso" ? null : rostros[f].querySelector("[data-abre-isla]"))?.focus({ preventScroll: true });
      ponHilo();
    }
    mide();
  }
  function mide() { const r = rostros[forma]; if (!r) return; isla.style.setProperty("--w", `${r.offsetWidth}px`); isla.style.setProperty("--h", `${r.offsetHeight}px`); }
  const ro = new ResizeObserver(mide); for (const k in rostros) ro.observe(rostros[k]);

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
  isla.addEventListener("pointerleave", (e) => { if (e.pointerType !== "mouse") return; calma = false; if (abierta === "raton") espera = setTimeout(() => cierra(), 260); });
  isla.addEventListener("pointerenter", () => clearTimeout(espera));
  panel.addEventListener("click", (e) => { if (e.target.closest("a,[data-abrir-os]")) cierra(); });

  /* ---- avisos: la isla lo dice y vuelve a lo suyo ---- */
  function di(txt) { cierra(); clearTimeout(tAviso); $("#aT").textContent = txt; $("#avisoI").textContent = txt; aviso = true; ponForma(); tAviso = setTimeout(() => { aviso = false; $("#avisoI").textContent = ""; ponForma(); }, 2400); }
  const correo = async () => di((await copia(d.profile.email)) ? "Correo copiado" : d.profile.email);

  /* ---- dónde estás ---- */
  const cv = $(".pAcc .fuerte", panel).getAttribute("href");
  function ponAccion() {
    const id = sala?.lista && lugar === "proyecto" ? "vuelve" : LUGAR[lugar][2], [a, t] = ACCION[id], v = $("#vA"); if (v.dataset.a === id) return; v.dataset.a = id;
    v.innerHTML = a === "button" ? `<button type="button" class="hace">${t}</button>` : `<a class="hace" ${a[0] === "#" ? `href="${a}"` : `href="${a === "cv" ? cv : d.profile.linkedin}" target="_blank" rel="noopener"`}>${t}</a>`;
    if (id === "os") v.firstChild.onclick = () => entrar("monitor"); if (id === "correo") v.firstChild.onclick = correo; if (id === "telon" || id === "vuelve") v.firstChild.onclick = () => $("#telon").click();
  }
  function ponLugar(id) {
    if (!LUGAR[id]) return; const cambia = id !== lugar; lugar = id; const [t, img] = LUGAR[id]; $("#vT").textContent = t; $("#vImg").src = `clawd/${img}.png`; ponAccion();
    for (const a of $$(".saltos a,.pSec a", isla)) { const si = a.hash === "#" + id; if (si) { a.setAttribute("aria-current", "true"); a.dataset.visto = ""; } else a.removeAttribute("aria-current"); }
    ponForma(); if (cambia && forma === "viva" && !quieto) isla.animate([{ scale: "1" }, { scale: ".965", offset: 0.28 }, { scale: "1.015", offset: 0.62 }, { scale: "1" }], { duration: 560, easing: "cubic-bezier(.32,.72,0,1)" });
  }
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) ponLugar(e.target.id); }, { rootMargin: "-45% 0px -54% 0px" });
  for (const id in LUGAR) io.observe($("#" + id));

  /* ---- el mando de la charla ---- */
  let cual = -1;
  recibe = (e) => {
    sala = e; if (e) {
      $("#cT").textContent = e.titulo; $("#cS").textContent = e.dice; isla.style.setProperty("--c", e.color); rostros.charla.toggleAttribute("data-cambia", e.cambia);
      if (e.i !== cual) { cual = e.i; const q = $("#cImg"); if (e.cara) { const c = document.createElement("canvas"); c.width = c.height = 96; c.getContext("2d").drawImage(e.cara, 0, 0, 96, 96); q.replaceChildren(c); } else q.innerHTML = `<img src="clawd/${e.img}.png" alt="">`; [...$("#pFila").children].forEach((b, i) => b.toggleAttribute("data-habla", i === e.i)); }
    } else { cual = -1; for (const b of $("#pFila").children) b.removeAttribute("data-habla"); }
    ponAccion(); ponForma();
  };
  pideHilo = (v) => { enCharla = v; if (forma === "charla") ponHilo(); };

  /* ---- los proyectos, a un toque ---- */
  $("#pFila").innerHTML = d.projects.map((p, i) => `<button type="button" data-i="${i}" style="--c:${COL[i % COL.length]}"><span><img src="clawd/${cara(p)}.png" alt="" loading="lazy"></span><b>${esc(p.title)}</b></button>`).join("");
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
    if (abierta && Math.abs(scrollY - yAbre) > 90) cierra(); if (!anda && !quieto) { anda = true; t0 = performance.now(); y0 = scrollY; vel = 0; requestAnimationFrame(paso); }
  }
  addEventListener("scroll", alBajar, { passive: true }); addEventListener("resize", () => { alBajar(); ponForma(); }); ancha.addEventListener("change", ponForma);
  ponLugar("inicio"); alBajar(); document.fonts?.ready.then(mide); requestAnimationFrame(() => requestAnimationFrame(() => isla.setAttribute("data-viva", "")));
}
