// El stack es un teclado: cada tecla es una tecnología y el visor cuenta para qué la uso y en qué proyectos se ve.
import { $, $$, clamp, quieto, esc } from "./util.js";

export function montarTeclado(d, x, irA) {
  const S = d.skills, caja = $("#teclas"), visor = $("#visor"), T = S.techs, proximas = T.filter((t) => t.status === "next");
  const svg = (id) => { const i = x.iconos[id]; return i.h ? `<svg viewBox="${i.v}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i.h}</svg>` : `<svg viewBox="${i.v}" fill="currentColor" aria-hidden="true"><path d="${i.d}"${i.e ? ' fill-rule="evenodd"' : ""}/></svg>`; };
  $("#stackP").textContent = `${T.length - proximas.length} tecnologías y ${proximas.length} por aprender. Pulsa una tecla y te digo para qué la uso y dónde se ve.`;
  const ESP = { cap: { name: "Capacidades", l: S.capacities }, cons: { name: "En consolidación", l: S.learning } };
  caja.innerHTML = S.categories.flatMap((c) => T.filter((t) => t.category === c.id)).map((t) => `<button type="button" class="tecla t-${t.category}${t.status === "next" ? " t-prox" : ""}" data-id="${t.id}" data-c="${t.category}" aria-pressed="false"><span>${svg(t.id)}${esc(t.name)}</span></button>`).join("") + Object.entries(ESP).map(([k, e]) => `<button type="button" class="tecla t-esp" data-id="${k}" aria-pressed="false"><span><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${k === "cap" ? "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" : "M4 14h4v6H4zM10 9h4v11h-4zM16 4h4v16h-4z"}"/></svg>${e.name}</span></button>`).join("");
  let turno = 0;
  function escribe(el, txt) { const yo = ++turno; if (quieto) { el.textContent = txt; return; } el.setAttribute("aria-label", txt); let i = 0; (function p() { if (yo !== turno) return; i += 2; el.textContent = txt.slice(0, i); if (i < txt.length) setTimeout(p, 13); })(); }
  function pulsa(id, foco) {
    for (const b of $$(".tecla", caja)) b.setAttribute("aria-pressed", b.dataset.id === id);
    const e = ESP[id], t = T.find((q) => q.id === id), usos = e ? [] : x.usos[id].map((p) => d.projects.find((q) => q.id === p));
    visor.style.setProperty("--m", e ? "#eba487" : t.brand);
    visor.innerHTML = e ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5h16v2.500H4zM4 10.700h16v2.500H4zM4 16.500h10V19H4z"/></svg><div><h3>${e.name}</h3><p></p></div>`
      : `${svg(id)}<div><h3>${esc(t.name)}</h3><p></p>${x.cap[id] ? `<p class="cap">${esc(x.cap[id].join(". "))}.</p>` : ""}<div class="vaP">${usos.length ? `Se ve en ${usos.slice(0, 4).map((p) => `<button type="button" data-p="${p.id}">${esc(p.title)}</button>`).join("")}${usos.length > 4 ? `<span>y ${usos.length - 4} más</span>` : ""}` : t.note ? `<span>${esc(t.note.replace(" · ", ", "))}</span>` : ""}</div></div>`;
    escribe($("h3 + p", visor), (e ? e.l.join(", ") : t.role) + "."); if (foco) $(`[data-id="${id}"]`, caja).focus({ preventScroll: true });
  }
  caja.onclick = (e) => { const b = e.target.closest(".tecla"); if (b) pulsa(b.dataset.id); };
  visor.onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) irA(b.dataset.p); };
  const COL = { lenguajes: ["#fbf7ef", "#c9bca8"], datos: ["#8fb7dc", "#5682ac"], automatizacion: ["#b3c795", "#7e9561"], workflow: ["#35312c", "#14120f"] };
  $("#grupos").innerHTML = S.categories.map((c) => `<button type="button" aria-pressed="false" data-g="${c.id}" style="--c:${COL[c.id][0]};--l:${COL[c.id][1]}"><i></i>${esc(c.label.replace("&", "y"))}</button>`).join("") + (matchMedia("(pointer:fine)").matches ? "<p>También responde a las letras de tu teclado.</p>" : "");
  $("#grupos").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const si = b.getAttribute("aria-pressed") !== "true"; $$("#grupos button").forEach((q) => q.setAttribute("aria-pressed", si && q === b)); if (si) caja.dataset.g = b.dataset.g; else delete caja.dataset.g; $$(".tecla", caja).forEach((k) => k.toggleAttribute("data-on", k.dataset.c === b.dataset.g)); };
  pulsa("java");

  /* Tu propio teclado: la letra busca la tecnología que empieza por ella. */
  const sec = $("#stack"), tec = $("#teclado"); let visible = false;
  addEventListener("keydown", (e) => { if (!visible || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || document.documentElement.dataset.os !== undefined || $("#estudio").open || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const l = $$(".tecla", caja), a = l.findIndex((b) => b.getAttribute("aria-pressed") === "true"), k = e.key.toLowerCase(), orden = [...l.slice(a + 1), ...l.slice(0, a + 1)], b = orden.find((q) => q.textContent.trim().toLowerCase().startsWith(k)); if (b) pulsa(b.dataset.id); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.35 }).observe(tec);
  if (quieto) return;
  // Llega tumbado y se endereza al subir; al quedar listo, una ola recorre las teclas.
  const incl = () => { const r = sec.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; const q = tec.parentElement.getBoundingClientRect(), k = 1 - clamp((innerHeight * 1.02 - q.top - tec.offsetTop) / (innerHeight * 0.5)); tec.style.transform = k > 0.002 ? `perspective(1500px) rotateX(${(k * 46).toFixed(2)}deg) scale(${(1 - k * 0.09).toFixed(3)})` : "none"; };
  addEventListener("scroll", incl, { passive: true }); incl();
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); $$(".tecla", caja).forEach((b, i) => { const t = 240 + (i % 8) * 46 + ((i / 8) | 0) * 70; setTimeout(() => { b.dataset.baja = ""; }, t); setTimeout(() => { delete b.dataset.baja; }, t + 130); }); }, { threshold: 0.5 }).observe(caja);
}
