// El stack: una torre por herramienta y un cubo por cada proyecto que la usa. Aquí van la lista, el visor y los filtros; la maqueta 3D (`maqueta.js`) llega cuando la sección se acerca.
import { tr } from "./idioma.js";
import { $, $$, quieto, esCelular, esc, animar } from "./util.js";
import { COL } from "./laminas.js";

export const TAPA = { lenguajes: ["#fffaf0", "#1d1a17"], datos: ["#8fb7dc", "#0e1c2a"], automatizacion: ["#b3c795", "#182010"], workflow: ["#2f2b26", "#f4efe6"] };

/** `verCharla(id)` lleva a la sala y pasa ese proyecto. Sin `gpu` quedan la lista y el visor, que dicen lo mismo. */
export function montarTorres(d, verCharla, gpu, letras) {
  const { techs, categories, capacities, learning } = d.skills, P = d.projects, uso = d.usos, cel = esCelular(), panel = $("#visor"), ley = $("#legenda"), sel = $("#conQue");
  const cat = (id) => categories.find((c) => c.id === id), ico = (t, s = 24) => { const i = d.iconos[t.id]; return `<svg viewBox="${i.v}" width="${s}" height="${s}" aria-hidden="true"${i.d ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'}>${i.d ? `<path d="${i.d}"${i.e ? ' fill-rule="evenodd"' : ""}/>` : i.h}</svg>`; };
  const cuantos = (t) => uso[t.id]?.length ?? 0, orden = [...techs].sort((a, b) => cuantos(b) - cuantos(a) || (a.status === "next") - (b.status === "next"));
  const E = { elegida: null, grupo: null, lente: null }; let maqueta = null; // lo elegido, compartido con la maqueta

  /* ---- leyenda: la lista accesible de las veinte, por familias ---- */
  ley.innerHTML = categories.map((c) => `<div style="--t:${TAPA[c.id][0]}"><button type="button" class="fam" data-g="${c.id}" aria-pressed="false"><i></i>${esc(c.label)}</button><ul>${techs.filter((t) => t.category === c.id).map((t) => `<li><button type="button" class="her" data-t="${t.id}" aria-pressed="false">${ico(t, 20)}<span>${esc(t.name)}</span>${cuantos(t) ? `<b>${cuantos(t)}</b>` : t.status === "next" ? `<em>${tr("próxima")}</em>` : `<em>${tr("a diario")}</em>`}</button></li>`).join("")}</ul></div>`).join("");
  sel.insertAdjacentHTML("beforeend", P.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join(""));
  $("#capas").innerHTML = `<p><b>${tr("También manejo")}</b> ${esc(capacities.join(", ").toLowerCase().replace("dom", "DOM"))}.</p><p><b>${tr("En consolidación")}</b> ${esc(learning.join(", ").toLowerCase().replace(/ingl[ée]s c1|c1 english/, (x) => x.replace("c1", "C1").replace("english", "English")))}.</p>`;

  /* ---- visor ---- */
  const usadas = techs.filter(cuantos), nota = $("#visorNota");
  function escribe() {
    const t = E.elegida, p = E.lente && P.find((q) => q.id === E.lente); let h;
    if (t) { const u = uso[t.id] ?? []; h = `<div class="cab">${ico(t, 54)}<div><h3>${esc(t.name)}</h3><p>${esc(cat(t.category).label)}</p></div></div><p class="rol">${esc(t.role)}.</p>${u.length ? `<p class="cuan"><b>${u.length}</b> ${u.length > 1 ? tr("proyectos la usan") : tr("proyecto la usa")}</p><ul class="pasa">${[...u].map((id) => { const i = P.findIndex((q) => q.id === id); return `<li><button type="button" data-p="${id}" style="--c:${COL[i % COL.length]}"><i></i>${esc(P[i].title)}<span>${tr("Ver su charla")}</span></button></li>`; }).join("")}</ul>` : `<p class="cuan">${t.status === "next" ? tr("Todavía sin cubos: aquí caerá el primero.") : tr("La uso a diario, en todos los proyectos.")}</p>`}<button type="button" class="b2 bT todas">${tr("Ver todas las torres")}</button>`; }
    else if (p) { const T = usadas.filter((q) => uso[q.id].includes(p.id)), i = P.indexOf(p); h = `<h3>${esc(p.title)}</h3><p class="rol">${tr(T.length > 1 ? "Estos son sus cubos: {0} herramientas de la maqueta." : "Estos son sus cubos: {0} herramienta de la maqueta.", T.length)}</p><ul class="pasa">${T.map((q) => `<li><button type="button" data-h="${q.id}" style="--c:${COL[i % COL.length]}">${ico(q, 20)}${esc(q.name)}</button></li>`).join("")}</ul><div class="bot"><button type="button" class="b1" data-p="${p.id}">${tr("Ver su charla")}</button><button type="button" class="b2 bT todas">${tr("Ver todas las torres")}</button></div>`; }
    else { h = `<h3>${tr("Toca una torre")}</h3><p class="rol">${tr("Se abre y te dice en qué proyectos la usé. Las más altas son las que más he usado.")}</p><ul class="pasa alto">${orden.slice(0, 4).map((q) => `<li><button type="button" data-h="${q.id}">${ico(q, 22)}${esc(q.name)}<b style="--n:${cuantos(q) / cuantos(orden[0])}">${cuantos(q)}</b></button></li>`).join("")}</ul>`; }
    panel.innerHTML = h; if (!quieto) [...panel.children].forEach((e, i) => animar(e, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: i * 45, easing: "cubic-bezier(.22,1.1,.36,1)" }));
  }
  function marca() { $$(".her", ley).forEach((b) => { b.setAttribute("aria-pressed", b.dataset.t === E.elegida?.id); const t = techs.find((q) => q.id === b.dataset.t); b.toggleAttribute("data-no", (E.grupo && t.category !== E.grupo) || (E.lente && !uso[t.id]?.includes(E.lente))); }); $$(".fam", ley).forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === E.grupo)); if (sel.value !== (E.lente ?? "")) sel.value = E.lente ?? ""; }
  function elige(id) { const t = techs.find((q) => q.id === id) ?? null; E.elegida = t === E.elegida ? null : t; E.grupo = E.lente = null; escribe(); marca(); maqueta?.pon(); }
  ley.addEventListener("click", (e) => { const h = e.target.closest(".her"), f = e.target.closest(".fam"); if (h) { elige(h.dataset.t); if (E.elegida && cel) $("#maqueta").scrollIntoView({ behavior: quieto ? "instant" : "smooth", block: "start" }); } else if (f) { E.grupo = E.grupo === f.dataset.g ? null : f.dataset.g; E.elegida = E.lente = null; escribe(); marca(); maqueta?.pon(); } });
  sel.addEventListener("change", () => { E.lente = sel.value || null; E.elegida = E.grupo = null; escribe(); marca(); maqueta?.pon(); });
  panel.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.p) verCharla(b.dataset.p); else if (b.dataset.h) elige(b.dataset.h); else if (b.classList.contains("todas")) { E.elegida = E.lente = E.grupo = null; escribe(); marca(); maqueta?.pon(); } });

  escribe(); marca();
  const plana = () => { $("#maqueta").hidden = true; nota.hidden = true; $(".taller").dataset.plana = ""; };
  if (!gpu) { plana(); return { maqueta: () => null }; }
  let pedida = false;
  new IntersectionObserver((q, o) => { if (pedida || !q.at(-1).isIntersecting) return; pedida = true; o.disconnect(); Promise.all([import("./maqueta.js"), letras()]).then(([m]) => { maqueta = m.crearMaqueta({ d, E, orden, elige }); if (E.elegida || E.lente || E.grupo) maqueta.pon(); }).catch((e) => { console.warn("La maqueta no arrancó:", e); plana(); }); }, { rootMargin: "120% 0px" }).observe($("#maqueta"));
  return { maqueta: () => maqueta };
}
