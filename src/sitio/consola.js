// Proyectos: catorce cartuchos y una consola. El que eliges vuela a la ranura, la pantalla se enciende y al lado queda su ficha.
import { $, $$, clamp, quieto, esc } from "./util.js";

const COL = ["#d97757", "#6a9bcc", "#a9bd8b", "#e0b05f", "#c98bb0", "#7fb8ad"];
const CARA = { "campustech-hub": "coding", "campus-libreria": "looking-left", cafeteria: "happy", "frescura-total-proyecto-java": "thinking", carrera: "dizzy", "taller-java": "clawd", "libreria-jdbc-mvc": "looking-right", campustech: "sunglasses", gastos: "winking" };

export function montarConsola(d, x) {
  const P = d.projects, rail = $("#cartuchos"), im = $("#imagen"), boca = $("#boca"), ficha = $("#fichaP"), dlg = $("#estudio");
  let act = -1, turno = 0, ter = 0, visible = false;
  $("#proyP").textContent = `${P.length} repositorios reales, de una app full-stack con IA a la concurrencia en Java. Cada cifra sale del propio repo.`;
  const cara = (p) => (CARA[p.id] === "clawd" ? "clawd" : "clawd-" + (CARA[p.id] ?? "happy"));
  const dentro = (p) => `<span><em>${p.image ? `<img src="proyectos/${p.image}" alt="" loading="lazy" draggable="false">` : `<img class="px" src="clawd/${cara(p)}.png" alt="" draggable="false">`}</em><b>${esc(p.title)}</b></span>`;
  rail.innerHTML = P.map((p, i) => `<button type="button" class="cart" style="--c:${COL[i % COL.length]}" data-i="${i}" aria-pressed="false">${dentro(p)}</button>`).join("");

  /* ---- pantalla ---- */
  function nieve(ms) { if (quieto) return Promise.resolve(); const c = document.createElement("canvas"); c.className = "nieveT"; c.width = 96; c.height = 58; im.append(c); const g = c.getContext("2d"), t0 = performance.now(); return new Promise((ok) => (function p(t) { const a = g.createImageData(96, 58), q = a.data; for (let i = 0; i < q.length; i += 4) { const v = Math.random() * 190; q[i] = v; q[i + 1] = v * 0.96; q[i + 2] = v * 0.9; q[i + 3] = 255; } g.putImageData(a, 0, 0); if (t - t0 < ms) requestAnimationFrame(p); else { c.remove(); ok(); } })(t0)); }
  function sesion(s) { // Una sesión real del programa, tecleada como en la terminal.
    const c = document.createElement("div"); c.className = "ter"; c.setAttribute("aria-hidden", "true"); im.append(c); const L = s.lines, linea = (l, n = 1e9) => `${esc(l.out)}${l.input ? `<em>${esc(l.input.slice(0, n))}</em>` : ""}`;
    if (quieto) { c.innerHTML = L.map((l) => `<p>${linea(l)}</p>`).join(""); return; }
    let i = 0, n = 0; const yo = turno; const paso = () => { if (yo !== turno) return; if (!visible) { ter = setTimeout(paso, 400); return; } if (i >= L.length) { ter = setTimeout(() => { if (yo !== turno) return; c.replaceChildren(); i = n = 0; paso(); }, 5000); return; } const l = L[i]; if (!n) { c.insertAdjacentHTML("beforeend", "<p></p>"); if (c.childElementCount > 40) c.firstElementChild.remove(); } c.lastElementChild.innerHTML = linea(l, n); if (l.input && n < l.input.length) { n++; ter = setTimeout(paso, n === 1 ? 380 : 62); return; } n = 0; i++; ter = setTimeout(paso, l.input ? 260 : 75); };
    paso();
  }
  function pantalla(p, i) { clearTimeout(ter); im.replaceChildren(); if (p.image) im.innerHTML = `<img src="proyectos/${p.image}" alt="Captura de ${esc(p.title)}">`; else if (x.term[p.id]) sesion(x.term[p.id]); else im.innerHTML = `<div class="clon" style="--c:${COL[i % COL.length]}"><code>$ git clone github.com/Eidan210/${esc(p.repo)}</code><b>${esc(p.title)}</b><code>${esc(p.stack.join("  "))}</code></div>`; }

  /* ---- ficha ---- */
  function escribe(p) {
    ficha.innerHTML = `<h3>${esc(p.title)}</h3><p class="catP">${esc(p.category.replaceAll(" · ", ", "))}</p><p class="resP">${esc(p.summary)}</p>${p.role ? `<p class="rolP"><b>Mi parte:</b> ${esc(p.role)}</p>` : ""}
      <dl class="cifP">${p.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join("")}</dl><p class="tecP">${esc(p.stack.join(", "))}</p>
      <div class="botP"><button type="button" class="b1" id="abreE">${p.caseStudy ? "Caso de estudio" : "Lo que dice Buddy"}</button><a class="b2" href="${esc(p.repoUrl)}" target="_blank" rel="noopener">Código</a>${p.demoUrl ? `<a class="b2" href="${esc(p.demoUrl)}" target="_blank" rel="noopener">Demo</a>` : ""}</div>`;
    $("#abreE").onclick = () => estudio(p);
    if (!quieto) [...ficha.children].forEach((e, i) => e.animate([{ opacity: 0, transform: "translateX(22px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: i * 34, easing: "cubic-bezier(.22,1.1,.36,1)", fill: "backwards" }));
  }
  function estudio(p) {
    const c = p.caseStudy, b = p.buddy, L = (t, l) => (l?.length ? `<h4>${t}</h4><ul>${l.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : "");
    $("#estudioB").innerHTML = `<header><h3 id="estudioT">${esc(p.title)}</h3><button type="button" class="b2 bT" id="cierraE">Cerrar</button></header>${c ? `<h4>El problema</h4><p>${esc(c.problem)}</p><h4>La solución</h4><p>${esc(c.solution)}</p>${L("Decisiones técnicas", c.decisions)}${L("Resultados", c.results)}${L("Aprendizajes", c.learnings)}` : ""}
      ${b ? `<div class="dijo"><img src="clawd/clawd-happy.png" alt="" width="72" height="72"><div><h4>El reto, según Buddy</h4><p>${esc(b.challenge)}</p><h4>Cómo está hecho</h4><p>${esc(b.architecture)}</p><h4>Lo que queda</h4><p>${esc(b.takeaway)}</p></div></div>` : ""}<div class="botP"><a class="b1" href="${esc(p.repoUrl)}" target="_blank" rel="noopener">Ver el código</a>${p.demoUrl ? `<a class="b2 bT" href="${esc(p.demoUrl)}" target="_blank" rel="noopener">Ver la demo</a>` : ""}</div>`;
    dlg.showModal(); dlg.scrollTop = 0; document.documentElement.style.overflow = "hidden"; $("#cierraE").onclick = () => dlg.close();
  }
  dlg.addEventListener("close", () => { document.documentElement.style.overflow = ""; }); dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /* ---- meter el cartucho ---- */
  async function pon(i, vuela = true) {
    i = (i + P.length) % P.length; if (i === act) return; act = i; const p = P[i], yo = ++turno, b = rail.children[i];
    const de = b.getBoundingClientRect(); [...rail.children].forEach((c, k) => c.setAttribute("aria-pressed", k === i)); $("#cuentaP").textContent = `${i + 1}/${P.length}`; escribe(p); clearTimeout(ter);
    rail.scrollTo({ left: b.offsetLeft - (rail.clientWidth - b.offsetWidth) / 2, behavior: quieto || !vuela ? "auto" : "smooth" });
    const viejo = boca.querySelector(".cart"); $$(".vuelaC").forEach((v) => v.remove());
    const nuevo = document.createElement("div"); nuevo.className = "cart"; nuevo.style.cssText = `--c:${COL[i % COL.length]};transition:none`; nuevo.innerHTML = dentro(p);
    if (quieto || !vuela) { viejo?.remove(); boca.append(nuevo); pantalla(p, i); return; }
    viejo?.animate([{ transform: "none" }, { transform: "translateY(-30px)", opacity: 0 }], { duration: 190, easing: "ease-in", fill: "forwards" });
    const r = boca.getBoundingClientRect(), al = de.height, x1 = r.left + r.width / 2 - de.width / 2, y1 = r.top, v = nuevo.cloneNode(true), medio = boca.clientHeight; v.classList.add("vuelaC"); document.body.append(v);
    const an = v.animate([{ transform: `translate(${de.left}px,${de.top}px)`, clipPath: "inset(-20px)" }, { transform: `translate(${(de.left + x1) / 2}px,${Math.min(de.top, y1) - 90}px) rotate(${clamp((x1 - de.left) / 40, -14, 14)}deg)`, offset: 0.42, clipPath: "inset(-20px)" }, { transform: `translate(${x1}px,${y1 - (al - medio)}px)`, offset: 0.74, clipPath: "inset(-20px)", easing: "cubic-bezier(.6,0,.9,.5)" }, { transform: `translate(${x1}px,${y1}px)`, clipPath: `inset(-20px -20px ${al - medio}px)` }], { duration: 620, easing: "cubic-bezier(.3,.1,.3,1)" });
    await an.finished.catch(() => {}); v.remove(); if (yo !== turno) return; viejo?.remove(); boca.replaceChildren(nuevo); $("#consola").animate([{ transform: "none" }, { transform: "translateY(5px)" }, { transform: "none" }], { duration: 190 }); im.replaceChildren(); await nieve(230); if (yo === turno) pantalla(p, i);
  }
  /* ---- gestos: arrastrar la fila con el ratón y deslizar la pantalla con el dedo ---- */
  let g = null, arr = false; rail.addEventListener("pointerdown", (e) => { arr = false; if (e.pointerType === "mouse" && !e.button) g = { x: e.clientX, s: rail.scrollLeft }; });
  addEventListener("pointermove", (e) => { if (!g) return; const dx = e.clientX - g.x; if (!arr && Math.abs(dx) > 6) { arr = true; rail.dataset.arr = ""; } if (arr) rail.scrollLeft = g.s - dx; }, { passive: true });
  addEventListener("pointerup", () => { g = null; delete rail.dataset.arr; });
  rail.addEventListener("click", (e) => { if (arr) { arr = false; return; } const b = e.target.closest(".cart"); if (!b) return; const r = $("#consola").getBoundingClientRect(), sube = r.top < 0; if (sube) scrollBy({ top: r.top - 84, behavior: quieto ? "auto" : "smooth" }); setTimeout(() => pon(+b.dataset.i), sube && !quieto ? 420 : 0); });
  const tele = $("#tele"); let sx = null; tele.addEventListener("pointerdown", (e) => { sx = e.clientX; }); tele.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 46) pon(act + (e.clientX < sx ? 1 : -1)); sx = null; }); tele.addEventListener("pointercancel", () => { sx = null; });
  $("#antes").onclick = () => pon(act - 1); $("#despues").onclick = () => pon(act + 1);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(tele);
  pon(0, false);
  return { elige: (id) => pon(P.findIndex((p) => p.id === id), false) };
}
