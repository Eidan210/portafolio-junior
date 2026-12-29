// El stack: una torre por herramienta y un cubo por cada proyecto que la usa. Aquí van la lista, el visor con el código de cada cubo y los filtros; la maqueta 3D (`maqueta.js`) llega cuando la sección se acerca.
import { tr, ingles } from "./idioma.js";
import { $, $$, quieto, esCelular, esc, animar } from "./util.js";
import { COL } from "./laminas.js";
import { trozos } from "./codigo.js";

export const TAPA = { lenguajes: ["#fffaf0", "#1d1a17"], datos: ["#8fb7dc", "#0e1c2a"], automatizacion: ["#b3c795", "#182010"], workflow: ["#2f2b26", "#f4efe6"] };

/** `verCharla(id)` lleva a la sala y pasa ese proyecto. Sin `gpu` quedan la lista y el visor, que dicen lo mismo. */
export function montarTorres(d, verCharla, gpu, letras) {
  const { techs, categories, capacities, learning } = d.skills, P = d.projects, uso = d.usos, cel = esCelular(), panel = $("#visor"), ley = $("#legenda"), sel = $("#conQue");
  const cat = (id) => categories.find((c) => c.id === id), ico = (t, s = 24) => { const i = d.iconos[t.id]; return `<svg viewBox="${i.v}" width="${s}" height="${s}" aria-hidden="true"${i.d ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'}>${i.d ? `<path d="${i.d}"${i.e ? ' fill-rule="evenodd"' : ""}/>` : i.h}</svg>`; };
  const cuantos = (t) => uso[t.id]?.length ?? 0, orden = [...techs].sort((a, b) => cuantos(b) - cuantos(a) || (a.status === "next") - (b.status === "next")), color = (id) => COL[P.findIndex((q) => q.id === id) % COL.length];
  const E = { elegida: null, proyecto: null, grupo: null, lente: null }; let maqueta = null; // lo elegido, compartido con la maqueta

  /* ---- las pruebas: un trozo de código real por cubo, sacado de sus repos (scripts/evidencia.mjs) ---- */
  let pruebas = null, pedidas = null; const prueba = (t, p) => pruebas?.[t]?.[p] ?? null;
  const trae = () => (pedidas ??= import("./evidencia.json").then((m) => { pruebas = m.default; if (E.elegida) { escribe(false); maqueta?.pon(); } }).catch((e) => { pedidas = null; console.warn("No llegaron las pruebas:", e); }));

  /* ---- leyenda: la lista accesible de todas, por familias ---- */
  ley.innerHTML = categories.map((c) => `<div style="--t:${TAPA[c.id][0]}"><button type="button" class="fam" data-g="${c.id}" aria-pressed="false"><i></i>${esc(c.label)}</button><ul>${techs.filter((t) => t.category === c.id).map((t) => `<li><button type="button" class="her" data-t="${t.id}" aria-pressed="false">${ico(t, 20)}<span>${esc(t.name)}</span>${cuantos(t) ? `<b>${cuantos(t)}</b>` : t.status === "next" ? `<em>${tr("próxima")}</em>` : `<em>${tr("a diario")}</em>`}</button></li>`).join("")}</ul></div>`).join("");
  sel.insertAdjacentHTML("beforeend", P.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join(""));
  $("#capas").innerHTML = `<p><b>${tr("También manejo")}</b> ${esc(capacities.join(", ").toLowerCase().replace("dom", "DOM"))}.</p><p><b>${tr("En consolidación")}</b> ${esc(learning.join(", ").toLowerCase().replace(/ingl[ée]s c1|c1 english/, (x) => x.replace("c1", "C1").replace("english", "English")))}.</p>`;

  /* ---- visor ---- */
  const usadas = techs.filter(cuantos), nota = $("#visorNota");
  const editor = (e, c) => { const l = e.l === "log" ? 0 : String(e.n + e.c.length - 1).length; return `<figure class="prueba" style="--c:${c};--d:${l}"><figcaption><i></i><b translate="no">${esc(e.a.split("/").pop())}</b><a href="${esc(e.u)}" target="_blank" rel="noopener">${tr("Ver en GitHub")}<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2h6v6M10 2 2.5 9.5"/></svg></a></figcaption><pre tabindex="0" translate="no" aria-label="${tr("Código de {0}", e.a.split("/").pop())}"><code>${e.c.map((x, i) => `<span class="ln${e.k.includes(e.n + i) ? " cl" : ""}"${l ? ` data-n="${e.n + i}"` : ""}>${trozos(x, e.l).map(([k, s]) => (k ? `<i class="${k}">${esc(s)}</i>` : esc(s))).join("") || " "}</span>`).join("")}</code></pre><p>${esc(ingles ? e.en : e.es)}</p></figure>`; };
  function escribe(anima = true, soloPrueba = false) {
    const t = E.elegida, p = E.lente && P.find((q) => q.id === E.lente); let h;
    if (t) {
      const u = uso[t.id] ?? [], id = E.proyecto, e = u.length ? prueba(t.id, id) : prueba(t.id, "_");
      const zona = u.length ? `${e ? editor(e, color(id)) : ""}<div class="bot"><button type="button" class="b1" data-p="${id}">${tr("Ver su charla")}</button><button type="button" class="b2 bT todas">${tr("Ver todas las torres")}</button></div>` : `${e ? editor(e, "#efe6d6") : ""}<p class="cuan">${t.status === "next" ? tr("Todavía sin cubos: aquí caerá el primero.") : esc(t.note ? t.note + "." : tr("La uso a diario, en todos los proyectos."))}</p><button type="button" class="b2 bT todas">${tr("Ver todas las torres")}</button>`;
      if (soloPrueba && $(".muestra", panel)) { const z = $(".muestra", panel); z.innerHTML = zona; $$(".cubos button", panel).forEach((b) => b.setAttribute("aria-pressed", b.dataset.q === id)); centraCubo(); if (!quieto) animar($(".prueba", z) ?? z, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.22,1.1,.36,1)" }); return; }
      h = `<div class="cab">${ico(t, 46)}<div><h3>${esc(t.name)}</h3><p>${esc(t.role)}.</p></div></div>${u.length ? `<ul class="cubos" aria-label="${tr("Proyectos con {0}", t.name)}">${u.map((q) => `<li><button type="button" data-q="${q}" aria-pressed="${q === id}" style="--c:${color(q)}"><i></i>${esc(P.find((r) => r.id === q).title)}</button></li>`).join("")}</ul>` : ""}<div class="muestra">${zona}</div>`;
    } else if (p) { const T = usadas.filter((q) => uso[q.id].includes(p.id)); h = `<h3>${esc(p.title)}</h3><p class="rol">${tr(T.length > 1 ? "Estos son sus cubos: {0} herramientas de la maqueta." : "Estos son sus cubos: {0} herramienta de la maqueta.", T.length)} ${tr("Toca uno y mira su código.")}</p><ul class="pasa">${T.map((q) => `<li><button type="button" data-h="${q.id}" data-con="${p.id}" style="--c:${color(p.id)}">${ico(q, 20)}${esc(q.name)}</button></li>`).join("")}</ul><div class="bot"><button type="button" class="b1" data-p="${p.id}">${tr("Ver su charla")}</button><button type="button" class="b2 bT todas">${tr("Ver todas las torres")}</button></div>`; }
    else { const n = usadas.reduce((a, q) => a + cuantos(q), 0); h = `<h3>${tr(gpu ? "Toca una torre" : "Elige una herramienta")}</h3><p class="rol">${tr(gpu ? "Buddy la abre con la grúa y cada cubo te muestra su código, con el enlace al repo. Son {0} cubos de {1} proyectos." : "Cada proyecto te muestra su código, con el enlace al repo. Son {0} pruebas de {1} proyectos.", n, P.length)}</p><ul class="pasa alto">${orden.slice(0, 4).map((q) => `<li><button type="button" data-h="${q.id}">${ico(q, 22)}${esc(q.name)}<b style="--n:${cuantos(q) / cuantos(orden[0])}">${cuantos(q)}</b></button></li>`).join("")}</ul>`; }
    panel.toggleAttribute("data-abierta", !!t && (cuantos(t) > 0 || !!prueba(t.id, "_"))); panel.innerHTML = h; centraCubo(); if (anima && !quieto) [...panel.children].forEach((e, i) => animar(e, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: i * 45, easing: "cubic-bezier(.22,1.1,.36,1)" }));
  }
  /** En el celular los proyectos van en una fila que se desliza: el elegido queda a la vista. */
  function centraCubo() { const u = $(".cubos", panel), b = u && $("[aria-pressed=true]", u); if (b && u.scrollWidth > u.clientWidth) u.scrollTo({ left: b.offsetLeft - (u.clientWidth - b.offsetWidth) / 2, behavior: quieto ? "instant" : "smooth" }); }
  function marca() { $$(".her", ley).forEach((b) => { b.setAttribute("aria-pressed", b.dataset.t === E.elegida?.id); const t = techs.find((q) => q.id === b.dataset.t); b.toggleAttribute("data-no", (E.grupo && t.category !== E.grupo) || (E.lente && !uso[t.id]?.includes(E.lente))); }); $$(".fam", ley).forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === E.grupo)); if (sel.value !== (E.lente ?? "")) sel.value = E.lente ?? ""; }
  /** Abre la torre `id` (o la cierra si ya lo estaba). Con `p`, enseña la prueba de ese proyecto. */
  function elige(id, p = null) {
    const t = techs.find((q) => q.id === id) ?? null; trae();
    if (t && t === E.elegida && p) { if (p !== E.proyecto) { E.proyecto = p; escribe(true, true); maqueta?.pon(); } return; }
    E.elegida = t === E.elegida ? null : t; E.proyecto = E.elegida ? (p ?? uso[t.id]?.[0] ?? null) : null; E.grupo = E.lente = null; escribe(); marca(); maqueta?.pon();
  }
  const limpia = () => { E.elegida = E.proyecto = E.lente = E.grupo = null; escribe(); marca(); maqueta?.pon(); };
  ley.addEventListener("click", (e) => { const h = e.target.closest(".her"), f = e.target.closest(".fam"); if (h) { elige(h.dataset.t); if (E.elegida) $(".taller").scrollIntoView({ behavior: quieto ? "instant" : "smooth", block: cel ? "start" : "center" }); } else if (f) { E.grupo = E.grupo === f.dataset.g ? null : f.dataset.g; E.elegida = E.proyecto = E.lente = null; escribe(); marca(); maqueta?.pon(); } });
  sel.addEventListener("change", () => { E.lente = sel.value || null; E.elegida = E.proyecto = E.grupo = null; escribe(); marca(); maqueta?.pon(); });
  panel.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.p) verCharla(b.dataset.p); else if (b.dataset.q) elige(E.elegida.id, b.dataset.q); else if (b.dataset.h) elige(b.dataset.h, b.dataset.con ?? null); else if (b.classList.contains("todas")) limpia(); });

  escribe(); marca();
  const plana = () => { $("#maqueta").hidden = true; nota.hidden = true; $(".taller").dataset.plana = ""; };
  if (!gpu) { plana(); return { maqueta: () => null, elige }; }
  let pedida = false;
  new IntersectionObserver((q, o) => { if (pedida || !q.at(-1).isIntersecting) return; pedida = true; o.disconnect(); trae(); Promise.all([import("./maqueta.js"), letras()]).then(([m]) => m.crearMaqueta({ d, E, orden, elige, prueba })).then((m) => { maqueta = m; $(".taller").dataset.lista = ""; if (E.elegida || E.lente || E.grupo) m.pon(); }).catch((e) => { console.warn("La maqueta no arrancó:", e); plana(); }); }, { rootMargin: "120% 0px" }).observe($("#maqueta"));
  return { maqueta: () => maqueta, elige };
}
