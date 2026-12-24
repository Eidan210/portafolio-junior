// Eidan OS: ventanas, Dock y gestos con la física de macOS. En celular, pantalla de inicio y apps estilo iOS.
import { tr, LOC, ingles } from "./idioma.js";
import { $, $$, clamp, lerp, smooth, muelle, animar, SUAVE, VIVO, quieto, esCelular, esc } from "./util.js";
import { paintWallpaper } from "@/os/wallpapers";

const I = (d, x = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${x}>${d}</svg>`;
const GH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8a10.2 10.2 0 0 0-3.2 19.9c.5.1.7-.2.7-.5v-1.8c-2.800.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.100.6-1.4-2.2-.2-4.6-1.1-4.6-5 0-1.100.4-2 1-2.7-.1-.3-.4-1.300.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c2-1.3 2.8-1 2.8-1 .5 1.400.2 2.400.1 2.700.6.7 1 1.6 1 2.7 0 3.9-2.4 4.8-4.6 5 .4.300.7.9.7 1.9v2.7c0 .3.2.6.7.5A10.2 10.2 0 0 0 12 1.8z"/></svg>';
const CARPETA = '<svg viewBox="0 0 64 52"><path d="M4 8a5 5 0 0 1 5-5h14l6 6h26a5 5 0 0 1 5 5v30a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" fill="#6cb4f5"/><path d="M4 17a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V17Z" fill="#8fcaff"/></svg>';
export const APPS = {
  proyectos: { n: tr("Proyectos"), f: "linear-gradient(#7cc0ff,#2f8df0)", i: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2.5 2.5h7A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>', w: 860, h: 540 },
  terminal: { n: "Terminal", f: "linear-gradient(#4a4a50,#17171a)", i: I('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>'), w: 640, h: 400 },
  notas: { n: tr("Notas"), f: "linear-gradient(#ffe17a,#f5b51f)", i: I('<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>', 'style="color:#5b4310"'), w: 560, h: 480 },
  sobre: { n: tr("Sobre mí"), f: "linear-gradient(#f6c4ad,#e08a68)", i: '<img src="clawd/clawd-happy.png" alt="">', w: 660, h: 560 },
  contacto: { n: tr("Contacto"), f: "linear-gradient(#58a8ff,#1a6df0)", i: I('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>'), w: 480, h: 370 },
  ajustes: { n: tr("Ajustes"), f: "linear-gradient(#b9bdc6,#7d828d)", i: I('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'), w: 500, h: 380 },
};
export const ico = (k) => `<span class="o-ico" style="background:${APPS[k].f}">${APPS[k].i}</span>`;
const LINKS = (p) => [["GitHub", p.github, "linear-gradient(#3b3f46,#15171b)", GH], ["LinkedIn", p.linkedin, "linear-gradient(#2f8fe0,#0a5fae)", '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 9h3.5v10H5zM6.75 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM11 9h3.3v1.5c.6-1 1.7-1.8 3.2-1.8 2.9 0 3.5 1.9 3.5 4.5V19h-3.5v-5.2c0-1.3-.1-2.4-1.5-2.4s-1.5 1.1-1.5 2.3V19H11z"/></svg>'], [tr("CV"), p.cv, "linear-gradient(#ff8f86,#e8453c)", I('<path d="M6 2.5h8l5 5V21.5H6zM14 2.5v5h5M12 11v6M9.5 14.5 12 17l2.5-2.5"/>')]];

export function crearOS(raiz, d, { alSalir, alNoche }) {
  let montado = false, noche = true, fondo = "cordillera", abierto = false, reloj = 0, Z = 10;
  const wins = new Map(); // id → { el, x, y, w, h, max, min, mini }
  let lente, pant, mesa, dock, papel, velo;

  /* ---------- contenido de las apps ---------- */
  const mini = (p) => `<span class="f-min">${p.image ? `<img src="proyectos/${p.image}" alt="" loading="lazy" draggable="false">` : CARPETA}</span>`;
  const FILTROS = { [tr("Todos")]: () => true, [tr("Con demo en vivo")]: (p) => p.demoUrl, [tr("En equipo")]: (p) => /Equipo|Team/.test(p.category) || p.id === "campuscontrol", [tr("Con caso de estudio")]: (p) => p.caseStudy };
  const vistas = {
    proyectos(c) {
      const pinta = (f) => { $(".f-red", c).innerHTML = d.projects.filter(FILTROS[f]).map((p) => `<button type="button" data-p="${p.id}">${mini(p)}<span>${esc(p.title)}</span><small>${esc(p.category)}</small></button>`).join(""); };
      c.innerHTML = `<div class="f-app"><div class="f-lat">${Object.keys(FILTROS).map((f, i) => `<button type="button" aria-pressed="${!i}">${f}</button>`).join("")}</div><div class="f-red"></div></div>`;
      pinta(tr("Todos"));
      $(".f-lat", c).onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $$(".f-lat button", c).forEach((x) => x.setAttribute("aria-pressed", x === b)); pinta(b.textContent); if (!quieto) $$(".f-red button", c).forEach((x, i) => x.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: i * 18, easing: VIVO, fill: "backwards" })); };
      $(".f-red", c).onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) vistaRapida(d.projects.find((p) => p.id === b.dataset.p), $(".f-min", b)); };
    },
    terminal(c) {
      c.innerHTML = `<div class="t-app"><div></div><form><span class="k">eidan@os ~ %</span><input id="termino" aria-label="${tr("Orden")}" autocomplete="off" autocapitalize="off" spellcheck="false"></form></div>`;
      const caja = $(".t-app", c), sal = caja.firstElementChild, inp = $("input", c), p = d.profile;
      const di = (h) => { sal.insertAdjacentHTML("beforeend", `<p>${h}</p>`); caja.scrollTop = 1e6; };
      const OR = {
        ayuda: () => di(ingles ? '<span class="k">projects</span>  all 14 repositories\n<span class="k">stack</span>     technologies I use\n<span class="k">about</span>     who I am\n<span class="k">open</span> notes  open an app\n<span class="k">night</span>     switch the appearance\n<span class="k">clear</span>     empty the screen\n<span class="k">exit</span>      back to the scene' : '<span class="k">proyectos</span>  los 14 repositorios\n<span class="k">stack</span>      tecnologías que uso\n<span class="k">sobre</span>      quién soy\n<span class="k">abre</span> notas  abre una app\n<span class="k">noche</span>      cambia la apariencia\n<span class="k">limpia</span>     vacía la pantalla\n<span class="k">salir</span>      vuelve a la escena'),
        proyectos: () => d.projects.forEach((x) => di(`<span class="k">${esc(x.title)}</span>  <span class="d">${esc(x.category)}</span>`)),
        stack: () => d.skills.categories.forEach((k) => di(`<span class="k">${esc(k.label)}</span>\n  ${esc(d.skills.techs.filter((t) => t.category === k.id && t.status !== "next").map((t) => t.name).join(", "))}`)),
        sobre: () => di(`${esc(p.name)}, ${esc(p.role)}\n<span class="d">${esc(p.location)}</span>\n${esc(p.valueProp)}`),
        noche: () => alNoche(!noche), limpia: () => { sal.innerHTML = ""; }, salir: () => alSalir(),
        abre: (a) => { const k = Object.keys(APPS).find((x) => [x, APPS[x].n.toLowerCase()].some((n) => n.startsWith((a || "-").normalize("NFD").replace(/[^a-z]/g, "") || "-"))); k ? abrir(k) : di(tr("No conozco esa app. Prueba: abre notas")); },
      };
      OR.help = OR.ayuda; OR.ls = OR.proyectos; OR.clear = OR.limpia; OR.whoami = OR.sobre; OR.exit = OR.salir; OR.open = OR.abre; OR.projects = OR.proyectos; OR.about = OR.sobre; OR.night = OR.noche;
      di(tr('Eidan OS. Escribe <span class="k">ayuda</span> y pulsa Enter.'));
      $("form", c).onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); inp.value = ""; di(`<span class="d">eidan@os ~ %</span> ${esc(v)}`); if (!v) return; const [o, ...a] = v.toLowerCase().split(/\s+/); OR[o] ? OR[o](a[0]) : di(tr("{0}: orden no encontrada. Escribe ayuda.", esc(o))); };
      caja.onclick = () => { if (!getSelection().toString()) inp.focus({ preventScroll: true }); };
    },
    notas(c) { c.innerHTML = `<div class="n-app"><h3>${tr("Cómo trabajo")}</h3>${d.principles.map((x) => `<h4>${esc(x.claim)}</h4><p>${esc(x.detail)}</p>`).join("")}</div>`; },
    sobre(c) { const p = d.profile; c.innerHTML = `<div class="s-app"><div class="s-cab"><img src="img/eidan.webp" alt="Eidan Carreño" draggable="false"><div><h3>${esc(p.name)}</h3><p>${esc(p.role)}<br>${esc(p.location)}</p></div></div>${p.bio.map((b) => `<p>${esc(b)}</p>`).join("")}<ol>${d.timeline.map((t) => `<li><span>${esc(t.period)}</span><div><b>${esc(t.title)}</b><br>${esc(t.org)}</div></li>`).join("")}</ol></div>`; },
    contacto(c) { const p = d.profile; c.innerHTML = `<div class="c-app"><h3>${tr("Hablemos")}</h3><a href="mailto:${p.email}"><b>${tr("Correo")}</b><span>${esc(p.email)}</span></a><a href="${p.linkedin}" target="_blank" rel="noopener"><b>LinkedIn</b><span>Eidan Carreño</span></a><a href="${p.github}" target="_blank" rel="noopener"><b>GitHub</b><span>@${esc(p.githubUser)}</span></a></div>`; },
    ajustes(c) { c.innerHTML = `<div class="aj-app"><h3>${tr("Ajustes")}</h3><button type="button" data-n><b>${tr("Apariencia")}</b><span>${tr("Cambiar entre día y noche")}</span></button><div><b>${tr("Fondo")}</b><span class="o-fondos" style="width:210px;margin:0"></span></div></div>`; $("[data-n]", c).onclick = () => alNoche(!noche); fondos($(".o-fondos", c)); },
  };
  function fondos(c) {
    c.innerHTML = ["cordillera", "dunas", "valle"].map((f) => `<button type="button" data-f="${f}" aria-label="${tr("Fondo {0}", tr(f))}" aria-pressed="${f === fondo}"><canvas width="150" height="94"></canvas></button>`).join("");
    $$("button", c).forEach((b) => { paintWallpaper($("canvas", b).getContext("2d"), 150, 94, b.dataset.f, noche); b.onclick = () => { fondo = b.dataset.f; pintarFondo(true); $$("[data-f]", raiz).forEach((x) => x.setAttribute("aria-pressed", x.dataset.f === fondo)); }; });
  }

  /* ---------- montaje ---------- */
  function montar() {
    if (montado) return; montado = true;
    raiz.innerHTML = `<div class="o-lente"><div class="o-pant">
      <canvas class="o-papel"></canvas>
      <div class="o-iconos"><button type="button" data-app="proyectos">${CARPETA}${tr("Proyectos")}</button><button type="button" data-app="notas"><svg viewBox="0 0 48 60"><path d="M6 4a4 4 0 0 1 4-4h22l10 10v46a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#fff"/><path d="M12 18h24M12 26h24M12 34h18M12 42h22" stroke="#b9b9b9" stroke-width="2.6"/></svg>${tr("Léeme")}</button></div>
      <p class="o-mc">${tr("Elige una ventana")}</p>
      <div class="o-mesa"><div class="o-guia"></div></div>
      <div class="o-barra"><button type="button" data-lanz aria-label="Launchpad"><img src="clawd/clawd.png" alt="" width="22" height="22"></button><button type="button" id="oNombre"><b>${tr("Escritorio")}</b></button><span class="sep"></span>
        <button type="button" data-mc title="F3">${I('<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="7" y="14" width="10" height="6" rx="1.5"/>')}Mission Control</button>
        <button type="button" data-bus aria-label="${tr("Buscar")}" title="Ctrl K">${I('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>')}</button>
        <button type="button" data-cc aria-label="${tr("Centro de control")}">${I('<rect x="3" y="4" width="18" height="7" rx="3.5"/><circle cx="7" cy="7.5" r="1.5"/><rect x="3" y="14" width="18" height="7" rx="3.5"/><circle cx="17" cy="17.5" r="1.5"/>')}</button>
        <time></time><button type="button" class="o-salir" data-salir>${tr("Volver al portafolio")}</button></div>
      <nav class="o-dock" aria-label="Dock"></nav>
      <div class="o-velo"></div><div class="o-lanz" aria-label="Launchpad"></div>
      <div class="o-cc" role="group" aria-label="${tr("Centro de control")}"><button type="button" data-n aria-pressed="true"><b>${tr("Noche")}</b><small>${tr("Cielo oscuro")}</small></button><button type="button" data-mc2><b>Mission Control</b><small>${tr("Ver todo")}</small></button><div class="an"><label for="oBrillo">${tr("Brillo")}</label><input id="oBrillo" type="range" min="30" max="100" value="100"></div><div class="an"><b>${tr("Fondo")}</b><div class="o-fondos"></div></div></div>
      <div class="o-avisos" aria-live="polite"></div>
      <div class="o-cel"><div class="o-est"><time></time><button type="button" class="o-salir" data-salir>${tr("Salir")}</button></div>
        <div class="o-ini"><div class="o-tarj"><img src="clawd/clawd-happy.png" alt=""><span><b>${tr("Hola, soy Eidan")}</b>${tr("Toca una app para abrirla.")}</span></div><div class="o-rej">${Object.keys(APPS).map((k) => `<button type="button" data-app="${k}">${ico(k)}${APPS[k].n}</button>`).join("")}</div>
          <div class="o-muelle">${LINKS(d.profile).map(([n, h, f, i]) => `<a href="${h}" target="_blank" rel="noopener" aria-label="${n}"><span class="o-ico" style="background:${f}">${i}</span></a>`).join("")}</div></div>
        <div class="o-asa" role="button" tabindex="0" aria-label="${tr("Volver al inicio")}"></div></div>
      <div class="o-brillo"></div><div class="o-arranque"><img src="clawd/clawd.png" alt=""><span><i></i></span></div>
    </div></div>`;
    lente = $(".o-lente", raiz); pant = $(".o-pant", raiz); mesa = $(".o-mesa", raiz); dock = $(".o-dock", raiz); papel = $(".o-papel", raiz); velo = $(".o-velo", raiz);
    dock.innerHTML = `<button type="button" data-lanz><span class="o-ico" style="background:linear-gradient(#6b6b74,#34343b)"><svg viewBox="0 0 24 24">${["#ff6b5c", "#ffc35c", "#8fd16a", "#6ab0ff", "#d97757", "#b48cff", "#5fd6c4", "#ff9ecb", "#f5f5f7"].map((c, i) => `<rect x="${3 + (i % 3) * 6.5}" y="${3 + ((i / 3) | 0) * 6.5}" width="5" height="5" rx="1.3" fill="${c}"/>`).join("")}</svg></span><span class="rot">Launchpad</span></button>` +
      Object.keys(APPS).map((k) => `<button type="button" data-app="${k}" aria-label="${APPS[k].n}">${ico(k)}<span class="rot">${APPS[k].n}</span><i class="pt"></i></button>`).join("") + '<span class="raya"></span>' + LINKS(d.profile).map(([n, h, f, i]) => `<a href="${h}" target="_blank" rel="noopener" aria-label="${n}"><span class="o-ico" style="background:${f}">${i}</span><span class="rot">${n}</span></a>`).join("");
    $(".o-lanz", raiz).innerHTML = Object.keys(APPS).map((k) => `<button type="button" data-app="${k}">${ico(k)}${APPS[k].n}</button>`).join("");
    fondos($(".o-cc .o-fondos", raiz));
    raiz.addEventListener("click", clics); raiz.addEventListener("keydown", teclas);
    $("#oBrillo", raiz).oninput = (e) => { $(".o-brillo", raiz).style.opacity = (100 - e.target.value) / 100; };
    velo.onclick = () => { cerrarVista(); cerrarBusca(); }; mesa.addEventListener("pointerdown", bajarVentana);
    ondaDock(); gestoCelular(); pintarFondo(); hora();
    new ResizeObserver(() => { if (abierto) { pintarFondo(); for (const w of wins.values()) if (w.max) ponerCaja(w, cajaMax()); } }).observe(raiz);
  }
  function hora() { const t = new Date(); const s = $$("time", raiz); s[0].textContent = t.toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short" }) + "  " + t.toLocaleTimeString(LOC, { hour: "numeric", minute: "2-digit" }); s[1].textContent = t.toLocaleTimeString(LOC, { hour: "numeric", minute: "2-digit" }).replace(/\s?[ap].*$/i, ""); }
  function pintarFondo(suave) {
    const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H)));
    if (suave && !quieto) { const v = papel.cloneNode(); v.getContext("2d").drawImage(papel, 0, 0); papel.after(v); v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease", fill: "both" }).finished.then(() => v.remove()); }
    papel.width = Math.round(W * k); papel.height = Math.round(H * k); paintWallpaper(papel.getContext("2d"), papel.width, papel.height, fondo, noche);
  }

  function clics(e) {
    const b = e.target.closest("[data-app],[data-lanz],[data-mc],[data-mc2],[data-bus],[data-cc],[data-salir],[data-n],[data-mini]");
    const cc = $(".o-cc", raiz); if (cc.hasAttribute("data-v") && !e.target.closest(".o-cc,[data-cc]")) centro(false);
    if (raiz.hasAttribute("data-mision") && !e.target.closest(".o-win")) return void mission(false);
    if (!b) { if (e.target.closest(".o-lanz")) lanz(false); return; }
    if (b.dataset.mini) return void restaurar(b.dataset.mini);
    if (b.dataset.app) { const L = $(".o-lanz", raiz).hasAttribute("data-v"); if (L) lanz(false); return void (esCelular() ? abrirCel(b.dataset.app, $(".o-ico", b)) : abrir(b.dataset.app, L ? b : dock.querySelector(`[data-app=${b.dataset.app}]`))); }
    if ("lanz" in b.dataset) lanz(!$(".o-lanz", raiz).hasAttribute("data-v")); else if ("mc" in b.dataset || "mc2" in b.dataset) { centro(false); mission(true); } else if ("bus" in b.dataset) buscar(); else if ("cc" in b.dataset) centro(!cc.hasAttribute("data-v")); else if ("salir" in b.dataset) alSalir(); else if ("n" in b.dataset && b.closest(".o-cc")) alNoche(!noche);
  }
  function teclas(e) {
    if (e.key === "F3") { e.preventDefault(); mission(!raiz.hasAttribute("data-mision")); }
    if (e.key === "F4") { e.preventDefault(); lanz(!$(".o-lanz", raiz).hasAttribute("data-v")); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); buscar(); }
    if (e.key === "Escape") { if (vista) cerrarVista(); else if (busca) cerrarBusca(); else if (raiz.hasAttribute("data-mision")) mission(false); else if ($(".o-lanz", raiz).hasAttribute("data-v")) lanz(false); else if (raiz.hasAttribute("data-enapp")) cerrarCel(); else alSalir(); }
  }

  /* ---------- Dock: ola de aumento con muelles ---------- */
  let dockCajas = [], dx = -1, dRaf = 0, dAnt = 0;
  const medirDock = () => { dockCajas = [...dock.children].map((el) => ({ el, c: el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth, fijo: el.classList.contains("raya"), s: { x: 1, v: 0 } })); };
  function ondaDock() {
    medirDock();
    dock.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; dx = e.clientX - dock.getBoundingClientRect().left; if (!dRaf) { dAnt = 0; dRaf = requestAnimationFrame(ola); } });
    dock.addEventListener("pointerleave", () => { dx = -1; });
  }
  function ola(now) {
    const dt = dAnt ? Math.min(0.033, (now - dAnt) / 1000) : 1 / 60; dAnt = now; let vivo = dx >= 0, extra = 0; const RAD = 150, MAX = 0.62;
    for (const b of dockCajas) { const u = dx < 0 ? 0 : Math.max(0, 1 - Math.abs(dx - b.c) / RAD), meta = b.fijo ? 1 : 1 + MAX * (0.5 - 0.5 * Math.cos(u * Math.PI)); muelle(b.s, meta, dt, 520, 40); if (Math.abs(b.s.x - meta) > 0.002 || Math.abs(b.s.v) > 0.01) vivo = true; extra += b.w * (b.s.x - 1); }
    let ac = -extra / 2;
    // Cada icono empuja a los vecinos: el que está bajo el puntero no se mueve de su sitio.
    for (const b of dockCajas) { const cre = b.w * (b.s.x - 1); b.el.style.transform = `translate3d(${(ac + cre / 2).toFixed(2)}px,0,0) scale(${b.s.x.toFixed(4)})`; b.el.style.setProperty("--s", b.s.x.toFixed(3)); ac += cre; }
    dock.style.setProperty("--ex", extra.toFixed(1) + "px");
    dRaf = vivo ? requestAnimationFrame(ola) : 0;
  }
  const rebote = (k) => { const i = dock.querySelector(`[data-app=${k}] .o-ico`); if (i && !quieto) i.animate([{ transform: "none", easing: "cubic-bezier(.2,.6,.4,1)" }, { transform: "translateY(-26px)", easing: "cubic-bezier(.6,0,.8,.4)" }, { transform: "none", easing: "cubic-bezier(.2,.6,.4,1)" }, { transform: "translateY(-10px)", easing: "cubic-bezier(.6,0,.8,.4)" }, { transform: "none" }], { duration: 780 }); };

  /* ---------- ventanas ---------- */
  const cajaMax = () => ({ x: 8, y: 38, w: innerWidth - 16, h: innerHeight - 38 - 92 });
  function ponerCaja(w, c) { Object.assign(w, c); w.el.style.width = c.w + "px"; w.el.style.height = c.h + "px"; w.el.style.transform = `translate3d(${c.x}px,${c.y}px,0)`; }
  function alFrente(id) { const w = wins.get(id); if (!w) return; w.el.style.zIndex = ++Z; for (const [k, v] of wins) v.el.toggleAttribute("data-atras", k !== id); $("#oNombre", raiz).firstChild.textContent = APPS[id].n; }
  const frente = () => { const v = [...wins].filter(([, w]) => !w.min).sort((a, b) => b[1].el.style.zIndex - a[1].el.style.zIndex)[0]; if (v) alFrente(v[0]); else $("#oNombre", raiz).firstChild.textContent = "Escritorio"; };
  function abrir(id, desde) {
    if (esCelular()) return abrirCel(id);
    const ya = wins.get(id); if (ya) { if (ya.min) restaurar(id); else { alFrente(id); if (!quieto) ya.el.animate([{ scale: 1 }, { scale: 1.012 }, { scale: 1 }], { duration: 260, easing: "ease-out" }); } return; }
    const a = APPS[id], el = document.createElement("section"), W = innerWidth, H = innerHeight, n = wins.size, w = Math.min(a.w, W - 150), h = Math.min(a.h, H - 150);
    el.className = "o-win"; el.dataset.id = id; el.setAttribute("role", "group"); el.setAttribute("aria-label", a.n);
    el.innerHTML = `<div class="o-tit"><span class="o-sem"><button type="button" class="r" aria-label="${tr("Cerrar")}"><svg viewBox="0 0 10 10"><path d="m2.5 2.5 5 5m0-5-5 5"/></svg></button><button type="button" class="a" aria-label="${tr("Minimizar")}"><svg viewBox="0 0 10 10"><path d="M2 5h6"/></svg></button><button type="button" class="v" aria-label="${tr("Ampliar")}"><svg viewBox="0 0 10 10"><path d="M5 2v6M2 5h6"/></svg></button></span>${a.n}</div><div class="o-cont"></div><i class="asa"></i>`;
    vistas[id]($(".o-cont", el)); mesa.append(el);
    const win = { el, max: false, min: false }; wins.set(id, win);
    ponerCaja(win, { x: Math.round((W - w) / 2 + ((n * 34) % 170) - 40), y: Math.round(Math.max(40, (H - h) / 2 - 34 + ((n * 28) % 112))), w, h });
    alFrente(id); dock.querySelector(`[data-app=${id}]`)?.setAttribute("data-viva", ""); if (desde) rebote(id);
    const o = desde?.getBoundingClientRect(), f = `translate3d(${win.x}px,${win.y}px,0)`;
    // Nace del icono: arranca en su sitio y su tamaño, y un muelle la lleva a su lugar.
    animar(el, [{ transform: o ? `translate3d(${o.x}px,${o.y}px,0) scale(${o.width / w},${o.height / h})` : `translate3d(${win.x + w * 0.05}px,${win.y + h * 0.05}px,0) scale(.9)`, opacity: 0 }, { opacity: 1, offset: 0.22 }, { transform: f, opacity: 1 }], { duration: 560, easing: SUAVE }).then((x) => x.cancel());
    if (id === "terminal") setTimeout(() => $("input", el)?.focus({ preventScroll: true }), 600);
  }
  function cerrar(id) {
    const w = wins.get(id); if (!w) return; wins.delete(id); w.el.style.pointerEvents = "none"; dock.querySelector(`[data-app=${id}]`)?.removeAttribute("data-viva");
    animar(w.el, [{ transform: `translate3d(${w.x}px,${w.y}px,0)`, opacity: 1 }, { transform: `translate3d(${w.x + w.w * 0.04}px,${w.y + w.h * 0.04}px,0) scale(.92)`, opacity: 0 }], { duration: 190, easing: "cubic-bezier(.4,0,.8,.6)" }).then(() => w.el.remove()); frente();
  }
  function ampliar(id) {
    const w = wins.get(id), a = { x: w.x, y: w.y, w: w.w, h: w.h }, b = w.max ? w.antes : cajaMax(); if (!w.max) w.antes = a; w.max = !w.max; mover(w, a, b);
  }
  /** Cambia de caja con el contenido recolocándose en cada cuadro, como macOS (no estira la imagen). */
  function mover(w, a, b) {
    ponerCaja(w, b); if (quieto) return;
    const k = (c) => ({ transform: `translate3d(${c.x}px,${c.y}px,0)`, width: c.w + "px", height: c.h + "px" });
    w.el.animate([k(a), k(b)], { duration: 480, easing: SUAVE });
  }

  /* ---------- efecto genio: la ventana se cuela en el Dock por tiras ---------- */
  function genio(w, dest, volver) {
    const N = 30, W = w.w, H = w.h, caja = document.createElement("div"), PASOS = 26, dur = 620;
    caja.style.cssText = "position:absolute;inset:0;z-index:410;pointer-events:none"; const base = w.el.cloneNode(true); base.removeAttribute("data-id"); $$("input", base).forEach((x) => x.removeAttribute("id"));
    base.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:none;box-shadow:none;visibility:visible;opacity:1`; const sc = $(".o-cont", w.el)?.scrollTop || 0;
    const hh = H / N, lista = [];
    const y0 = w.y, yT = dest.y + dest.height / 2;
    for (let i = 0; i < N; i++) {
      const t = document.createElement("div"); t.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${hh + 1}px;overflow:hidden;transform-origin:0 0;will-change:transform`;
      const c = base.cloneNode(true); c.style.top = -i * hh + "px"; t.append(c); caja.append(t); const cu = [];
      for (let j = 0; j <= PASOS; j++) {
        const p = j / PASOS, dobla = smooth(0, 0.5, p), baja = Math.pow(smooth(0.16, 1, p), 1.25);
        const lado = (Y) => { const u = smooth(0, 1, (Y - y0) / Math.max(1, yT - y0)) * dobla; return [lerp(w.x, dest.x, u), lerp(w.x + W, dest.x + dest.width, u)]; };
        const Y1 = lerp(y0 + i * hh, yT, baja), Y2 = lerp(y0 + (i + 1) * hh, yT, baja), yy1 = Math.min(Y1 + baja * 0, yT), [l, r] = lado((Y1 + Y2) / 2);
        cu.push({ transform: `translate3d(${l.toFixed(2)}px,${yy1.toFixed(2)}px,0) scale(${((r - l) / W).toFixed(4)},${Math.max(0.001, (Y2 - Y1) / hh + 0.02).toFixed(4)})`, opacity: p > 0.93 ? (1 - p) / 0.07 : 1 });
      }
      lista.push([t, volver ? cu.reverse() : cu]);
    }
    pant.append(caja); $$(".o-cont", caja).forEach((x) => { x.scrollTop = sc; });
    return Promise.all(lista.map(([t, cu]) => t.animate(cu, { duration: dur, easing: volver ? "cubic-bezier(.2,.5,.3,1)" : "cubic-bezier(.45,.1,.6,.9)", fill: "both" }).finished)).then(() => caja.remove());
  }
  async function minimizar(id) {
    const w = wins.get(id); if (!w || w.min) return; w.min = true;
    const m = document.createElement("button"); m.type = "button"; m.className = "o-mini"; m.dataset.mini = id; m.setAttribute("aria-label", "Restaurar " + APPS[id].n);
    const k = 54 / Math.max(w.w, w.h), c = w.el.cloneNode(true); c.style.cssText = `position:absolute;left:0;top:0;width:${w.w}px;height:${w.h}px;transform:none;border-radius:0`; c.removeAttribute("data-id"); $$("[id]", c).forEach((x) => x.removeAttribute("id"));
    const d2 = document.createElement("div"); d2.style.transform = `translate(${(54 - w.w * k) / 2}px,${(54 - w.h * k) / 2}px) scale(${k})`; d2.append(c); d2.inert = true; m.append(d2);
    m.insertAdjacentHTML("beforeend", ""); const links = dock.querySelector("a"); links.before(m); w.mini = m;
    medirDock(); const dest = m.getBoundingClientRect();
    if (!quieto) {
      m.animate([{ width: "0px", marginRight: "-10px" }, { width: "54px", marginRight: "0px" }], { duration: 320, easing: SUAVE }); d2.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], { duration: 640 });
      const p = genio(w, dest, false); w.el.style.visibility = "hidden"; await p;
    } else w.el.style.visibility = "hidden";
    frente(); medirDock();
  }
  async function restaurar(id) {
    const w = wins.get(id); if (!w?.min) return; w.min = false; alFrente(id);
    const r = w.mini.getBoundingClientRect(); w.mini.style.visibility = "hidden";
    if (!quieto) await genio(w, r, true); w.el.style.visibility = "";
    const m = w.mini; w.mini = null; if (!quieto) await m.animate([{ width: "54px", marginRight: "0px" }, { width: "0px", marginRight: "-10px" }], { duration: 240, easing: "ease-out" }).finished; m.remove(); medirDock();
  }

  /* ---------- arrastrar, acoplar a los bordes y cambiar de tamaño ---------- */
  function zonaDe(x, y) { const W = innerWidth, H = innerHeight, m = cajaMax(); if (y < 34) return m; if (x < 10) return { ...m, w: m.w / 2 - 4 }; if (x > W - 10) return { ...m, x: W / 2 + 4, w: m.w / 2 - 4 }; return null; }
  function bajarVentana(e) {
    const el = e.target.closest(".o-win"); if (!el || e.button) return; const id = el.dataset.id, w = wins.get(id);
    if (raiz.hasAttribute("data-mision")) { alFrente(id); mission(false); return; }
    alFrente(id); const s = e.target.closest(".o-sem button");
    if (s) { s.onclick = () => (s.classList.contains("r") ? cerrar(id) : s.classList.contains("a") ? minimizar(id) : ampliar(id)); return; }
    const asa = e.target.closest(".asa"), tit = e.target.closest(".o-tit"); if (!asa && !tit) return;
    if (tit && e.detail === 2) return void ampliar(id);
    const x0 = e.clientX, y0 = e.clientY, c = { x: w.x, y: w.y, w: w.w, h: w.h }, guia = $(".o-guia", raiz); let z = null, movio = false; const quien = asa || tit; quien.setPointerCapture(e.pointerId);
    quien.onpointermove = (v) => {
      const dx = v.clientX - x0, dy = v.clientY - y0; if (!movio && Math.hypot(dx, dy) < 4) return; movio = true;
      if (asa) return ponerCaja(w, { ...c, w: Math.max(320, c.w + dx), h: Math.max(220, c.h + dy) });
      if (w.max) { w.max = false; const a = w.antes; c.x = v.clientX - a.w * ((x0 - c.x) / c.w) - dx; c.w = a.w; c.h = a.h; mover(w, { x: w.x, y: w.y, w: w.w, h: w.h }, { x: c.x + dx, y: c.y + dy, w: a.w, h: a.h }); }
      ponerCaja(w, { ...c, x: c.x + dx, y: Math.max(30, c.y + dy) }); z = zonaDe(v.clientX, v.clientY); guia.style.opacity = z ? 1 : 0;
      const q = z || w; Object.assign(guia.style, { left: q.x + "px", top: q.y + "px", width: q.w + "px", height: q.h + "px" });
    };
    quien.onpointerup = quien.onpointercancel = () => { quien.onpointermove = quien.onpointerup = quien.onpointercancel = null; guia.style.opacity = 0; if (z) { const a = { x: w.x, y: w.y, w: w.w, h: w.h }; w.antes = c; w.max = true; mover(w, a, z); } };
  }

  /* ---------- Mission Control ---------- */
  function mission(on) {
    if (esCelular() || on === raiz.hasAttribute("data-mision")) return; const v = [...wins.values()].filter((w) => !w.min); if (on && !v.length) { avisar("proyectos", "Mission Control", tr("Abre un par de ventanas y vuelve a probar.")); return; }
    raiz.toggleAttribute("data-mision", on); papel.classList.toggle("mc", on);
    const n = v.length, col = Math.ceil(Math.sqrt(n * 1.25)), fil = Math.ceil(n / col), W = innerWidth, H = innerHeight - 170, cw = (W - 80) / col, ch = H / fil;
    v.sort((a, b) => a.x - b.x).forEach((w, i) => {
      const f = (i / col) | 0, enFila = Math.min(col, n - f * col), k = Math.min(1, (cw - 36) / w.w, (ch - 36) / w.h), cx = W / 2 + ((i % col) - (enFila - 1) / 2) * cw, cy = 80 + ch * (f + 0.5);
      const casa = `translate3d(${w.x}px,${w.y}px,0)`, sitio = `translate3d(${cx - (w.w * k) / 2}px,${cy - (w.h * k) / 2}px,0) scale(${k})`; const de = getComputedStyle(w.el).transform;
      w.mc?.cancel(); w.mc = w.el.animate([{ transform: de }, { transform: on ? sitio : casa }], { duration: quieto ? 1 : 520, easing: SUAVE, fill: "both" }); if (!on) w.mc.finished.then((a) => a.cancel()).catch(() => {});
    });
  }

  /* ---------- Launchpad, búsqueda, centro de control, avisos y vista rápida ---------- */
  function lanz(on) {
    const L = $(".o-lanz", raiz); if (on === L.hasAttribute("data-v")) return; if (on) L.setAttribute("data-v", "");
    animar(L, on ? [{ opacity: 0, transform: "scale(1.14)" }, { opacity: 1, transform: "none" }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.1)" }], { duration: on ? 420 : 240, easing: on ? SUAVE : "ease-in" }).then((a) => { if (!on) { L.removeAttribute("data-v"); a.cancel(); } });
    if (on && !quieto) [...L.children].forEach((b, i) => b.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 30 + i * 28, easing: VIVO, fill: "backwards" }));
  }
  function centro(on) { const c = $(".o-cc", raiz); if (on === c.hasAttribute("data-v")) return; if (on) c.setAttribute("data-v", ""); animar(c, on ? [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }] : [{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }], { duration: on ? 420 : 160, easing: on ? VIVO : "ease-in" }).then((a) => { if (!on) { c.removeAttribute("data-v"); a.cancel(); } }); }
  let busca = null;
  function buscar() {
    if (busca) return cerrarBusca(); busca = document.createElement("div"); busca.className = "o-bus"; busca.innerHTML = `<input id="oBusca" placeholder="${tr("Buscar en Eidan OS")}" aria-label="${tr("Buscar")}" autocomplete="off"><ul></ul>`; pant.append(busca); velo.dataset.v = "";
    const inp = $("input", busca), ul = $("ul", busca); let sel = 0, res = [];
    const pon = () => { const q = inp.value.trim().toLowerCase(); res = [...Object.keys(APPS).map((k) => ({ n: APPS[k].n, t: "App", i: ico(k), f: () => abrir(k, dock.querySelector(`[data-app=${k}]`)) })), ...d.projects.map((p) => ({ n: p.title, t: p.category, s: p.stack.join(" "), i: ico("proyectos"), f: () => vistaRapida(p) }))].filter((x) => !q || (x.n + x.t + (x.s || "")).toLowerCase().includes(q)).slice(0, 6); sel = 0; ul.innerHTML = res.map((x, i) => `<li><button type="button" ${i ? "" : "data-on"} data-i="${i}">${x.i}<b>${esc(x.n)}</b><small>${esc(x.t)}</small></button></li>`).join("") || `<li style="padding:10px">${tr("Nada con ese nombre. Prueba con una tecnología, como Java.")}</li>`; };
    const va = (i) => { const r = res[i]; cerrarBusca(); r?.f(); };
    inp.oninput = pon; ul.onclick = (e) => { const b = e.target.closest("button"); if (b) va(+b.dataset.i); };
    inp.onkeydown = (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = clamp(sel + (e.key === "ArrowDown" ? 1 : -1), 0, res.length - 1); $$("button", ul).forEach((b, i) => b.toggleAttribute("data-on", i === sel)); } if (e.key === "Enter") va(sel); };
    pon(); animar(busca, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: VIVO }); inp.focus();
  }
  function cerrarBusca() { if (!busca) return; const b = busca; busca = null; if (!vista) delete velo.dataset.v; animar(b, [{ opacity: 1 }, { opacity: 0, transform: "scale(.97)" }], { duration: 140, easing: "ease-in" }).then(() => b.remove()); }
  function avisar(k, t, x) {
    if (esCelular()) return; const a = document.createElement("button"); a.type = "button"; a.className = "o-aviso"; a.innerHTML = `${ico(k)}<span><b>${t}</b>${x}</span>`; $(".o-avisos", raiz).append(a);
    animar(a, [{ transform: "translateX(110%)" }, { transform: "none" }], { duration: 620, easing: SUAVE }); const fuera = () => animar(a, [{ transform: "none", opacity: 1 }, { transform: "translateX(110%)", opacity: 0.4 }], { duration: 280, easing: "ease-in" }).then(() => a.remove()); a.onclick = () => { fuera(); if (k === "terminal") abrir(k, dock.querySelector("[data-app=terminal]")); }; setTimeout(() => a.isConnected && fuera(), 6500);
  }
  let vista = null;
  function vistaRapida(p, desde) {
    if (vista) return; const W = innerWidth, H = innerHeight, cel = W < 760, w = Math.min(cel ? W - 20 : 700, W - 20), h = Math.min(cel ? H - 110 : 640, H - 90), x = (W - w) / 2, y = cel ? 58 : (H - h) / 2 - 8, r = desde?.getBoundingClientRect();
    const v = document.createElement("article"); v.className = "o-vista"; v.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    v.innerHTML = `<div class="o-tit">${esc(p.title)}<button type="button">${tr("Cerrar")}</button></div><div class="o-cont"><div class="p-hoja">${mini(p)}<h3>${esc(p.title)}</h3><p class="cat">${esc(p.category)}</p><p>${esc(p.summary)}</p><div class="p-cif">${p.metrics.map((m) => `<div><b>${esc(m.value)}</b><span>${esc(m.label)}</span></div>`).join("")}</div>${p.role ? `<h4>${tr("Mi parte")}</h4><p>${esc(p.role)}</p>` : ""}${p.buddy ? `<h4>${tr("El reto")}</h4><p>${esc(p.buddy.challenge)}</p><h4>${tr("Lo que aprendí")}</h4><p>${esc(p.buddy.takeaway)}</p>` : ""}<div class="p-tec">${p.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</div><div class="p-bot"><a href="${p.repoUrl}" target="_blank" rel="noopener">${tr("Ver repositorio")}</a>${p.demoUrl ? `<a href="${p.demoUrl}" target="_blank" rel="noopener">${tr("Abrir demo")}</a>` : ""}</div></div></div>`;
    pant.append(v); velo.dataset.v = ""; const o = r ? `translate(${r.x - x}px,${r.y - y}px) scale(${r.width / w},${r.height / h})` : "translate(4%,4%) scale(.92)"; vista = { v, o, desde }; if (desde) desde.style.visibility = "hidden";
    animar(v, [{ transform: o, opacity: r ? 1 : 0, borderRadius: r ? "60px" : "16px" }, { transform: "none", opacity: 1, borderRadius: cel ? "24px" : "16px" }], { duration: 520, easing: SUAVE }); $("button", v).onclick = cerrarVista; $("button", v).focus({ preventScroll: true });
  }
  function cerrarVista() { if (!vista) return; const { v, o, desde } = vista; vista = null; delete velo.dataset.v; animar(v, [{ transform: "none", opacity: 1 }, { opacity: desde ? 1 : 0, offset: 0.8 }, { transform: o, opacity: 0 }], { duration: 340, easing: "cubic-bezier(.3,.2,.2,1)" }).then(() => { v.remove(); if (desde) desde.style.visibility = ""; }); }

  /* ---------- celular: abrir desde el icono y cerrar deslizando hacia arriba ---------- */
  let app = null;
  const cajaCel = (r) => `translate3d(${r.x}px,${r.y}px,0) scale(${r.width / innerWidth},${r.height / innerHeight})`;
  function abrirCel(id, icono) {
    if (app) return; icono ||= $(`.o-rej [data-app=${id}] .o-ico`, raiz); const el = document.createElement("section"); el.className = "o-app"; el.innerHTML = `<time class="o-est2"></time><h2>${APPS[id].n}</h2><div class="o-cont"></div>`; $(".o-est2", el).textContent = $$("time", raiz)[1].textContent; vistas[id]($(".o-cont", el)); $(".o-cel", raiz).insertBefore(el, $(".o-asa", raiz)); app = { el, icono, id };
    raiz.dataset.enapp = ""; const r = icono.getBoundingClientRect(); icono.style.visibility = "hidden"; const ini = $(".o-ini", raiz);
    animar(el, [{ transform: cajaCel(r), borderRadius: "90px", opacity: 0.2 }, { opacity: 1, offset: 0.16 }, { transform: "translate3d(0,0,0) scale(1)", borderRadius: "0px", opacity: 1 }], { duration: 560, easing: SUAVE }).then((a) => { if (app?.el === el) { a.cancel(); el.style.transform = ""; } });
    animar(ini, [{ transform: "none", opacity: 1 }, { transform: "scale(.9)", opacity: 0.35 }], { duration: 460, easing: SUAVE });
  }
  function cerrarCel(tr = "translate3d(0,0,0) scale(1)", rad = "0px") {
    if (!app) return; const { el, icono } = app; app = null; delete raiz.dataset.enapp; icono.style.visibility = "hidden"; const r = icono.getBoundingClientRect(), k = $(".o-ini", raiz); el.style.transform = ""; el.style.borderRadius = "";
    animar(k, [{ transform: "scale(.94)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 480, easing: SUAVE }).then((a) => a.cancel());
    animar(el, [{ transform: tr, borderRadius: rad, opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: cajaCel(r), borderRadius: "110px", opacity: 0 }], { duration: 480, easing: SUAVE }).then(() => { el.remove(); icono.style.visibility = ""; if (!quieto) icono.animate([{ transform: "scale(1.08)" }, { transform: "none" }], { duration: 300, easing: VIVO }); });
  }
  function gestoCelular() {
    const asa = $(".o-asa", raiz); let y0 = 0, x0 = 0, act = false, tr = "", rad = "", vy = 0, uy = 0, ut = 0;
    // Con una ficha abierta, el velo tapa la barra de inicio: el mismo gesto hacia arriba la cierra.
    let yv = null; velo.addEventListener("pointerdown", (e) => { yv = e.clientY; velo.setPointerCapture?.(e.pointerId); }); velo.addEventListener("pointerup", (e) => { if (yv !== null && yv - e.clientY > 30) cerrarVista(); yv = null; });
    asa.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") cerrarCel(); };
    let vista0 = null;
    asa.onpointerdown = (e) => { vista0 = $(".o-vista", raiz); if (vista0) { y0 = e.clientY; asa.setPointerCapture(e.pointerId); return; } if (!app) return; act = true; x0 = e.clientX; y0 = uy = e.clientY; ut = e.timeStamp; vy = 0; tr = "translate3d(0,0,0) scale(1)"; rad = "0px"; asa.setPointerCapture(e.pointerId); app.el.getAnimations().forEach((a) => a.finish()); };
    asa.onpointermove = (e) => { if (!act || !app) return; const dy = Math.min(0, e.clientY - y0), W = innerWidth, H = innerHeight, k = Math.max(0.36, 1 + (dy / H) * 0.95); vy = (e.clientY - uy) / Math.max(1, e.timeStamp - ut); uy = e.clientY; ut = e.timeStamp;
      tr = `translate3d(${(W * (1 - k)) / 2 + (e.clientX - x0) * 0.8}px,${H * (1 - k) * 0.62 + dy * 0.18}px,0) scale(${k})`; rad = `${Math.min(52, -dy * 0.6) / k}px`; app.el.style.transform = tr; app.el.style.borderRadius = rad; };
    asa.onpointerup = asa.onpointercancel = (e) => { if (vista0) { if (y0 - e.clientY > 30) $(".o-tit button", vista0)?.click(); vista0 = null; return; } if (!act) return; act = false; if (!app) return; const dy = e.clientY - y0; if (dy < -innerHeight * 0.13 || vy < -0.45) cerrarCel(tr, rad); else { const el = app.el; animar(el, [{ transform: tr, borderRadius: rad }, { transform: "translate3d(0,0,0) scale(1)", borderRadius: "0px" }], { duration: 420, easing: SUAVE }).then((a) => { a.cancel(); el.style.transform = ""; el.style.borderRadius = ""; }); } };
  }

  /* ---------- entrar y salir ---------- */
  return {
    prepara() { montar(); raiz.hidden = false; raiz.inert = true; const a = $(".o-arranque", raiz); a.style.display = ""; a.getAnimations({ subtree: true }).forEach((x) => x.cancel()); a.style.opacity = 1; lente.style.opacity = 0; },
    /** Sigue la pantalla 3D durante el vuelo: el sistema se ve dentro del monitor. */
    portal(r, op) { const k = Math.max(r.w / innerWidth, r.h / innerHeight), w = innerWidth * k, h = innerHeight * k; lente.style.transform = `translate3d(${r.x + (r.w - w) / 2}px,${r.y + (r.h - h) / 2}px,0) scale(${k})`; const mx = Math.max(0, (w - r.w) / 2 / k), my = Math.max(0, (h - r.h) / 2 / k); lente.style.clipPath = `inset(${my}px ${mx}px)`; lente.style.opacity = op; },
    abre(id, directo) {
      montar(); raiz.hidden = false; raiz.inert = false; abierto = true; lente.style.cssText = ""; hora(); clearInterval(reloj); reloj = setInterval(hora, 15000); medirDock();
      const a = $(".o-arranque", raiz), b = $("i", a), t = quieto ? 1 : directo ? 500 : 780; a.style.display = ""; a.style.opacity = 1;
      const entra = () => {
        animar(a, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease" }).then(() => { a.style.display = "none"; });
        if (!quieto) { papel.animate([{ transform: "scale(1.09)" }, { transform: "none" }], { duration: 1100, easing: "cubic-bezier(.16,1,.3,1)" }); dock.animate([{ transform: "translateY(110px)" }, { transform: "none" }], { duration: 720, delay: 120, easing: VIVO, fill: "backwards" }); $(".o-barra", raiz).animate([{ transform: "translateY(-32px)" }, { transform: "none" }], { duration: 480, delay: 120, easing: SUAVE, fill: "backwards" }); $$(".o-rej button,.o-muelle a,.o-tarj", raiz).forEach((x, i) => x.animate([{ opacity: 0, transform: "scale(.5) translateY(30px)" }, { opacity: 1, transform: "none" }], { duration: 640, delay: 60 + i * 34, easing: VIVO, fill: "backwards" })); }
        if (!esCelular() && !wins.size) setTimeout(() => abierto && abrir(id, dock.querySelector(`[data-app=${id}]`)), quieto ? 0 : 620);
        if (!esCelular()) setTimeout(() => abierto && avisar("terminal", "Terminal", tr("Hola. Ábreme y escribe ayuda.")), 2600);
      };
      b.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(.7)", offset: 0.5 }, { transform: "scaleX(1)" }], { duration: t, easing: "ease-in-out", fill: "both" }).finished.then(entra).catch(entra);
      raiz.tabIndex = -1; raiz.focus({ preventScroll: true });
    },
    cierra(vuelo) { abierto = false; clearInterval(reloj); if (raiz.hasAttribute("data-mision")) mission(false); if (vuelo) { raiz.inert = true; return; } raiz.hidden = true; if (lente) lente.style.cssText = ""; },
    setNoche(n) { noche = n; raiz.toggleAttribute("data-noche", n); if (montado) { pintarFondo(abierto); $(".o-cc [data-n]", raiz).setAttribute("aria-pressed", n); $$(".o-fondos", raiz).forEach(fondos); } },
  };
}
