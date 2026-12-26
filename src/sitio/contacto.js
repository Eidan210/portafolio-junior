// Contacto: se escribe una carta, se cierra el sobre y queda lista para enviarla desde el correo de quien visita.
import { tr, LOC } from "./idioma.js";
import { $, $$, quieto, esc, animar, VIVO, SUAVE } from "./util.js";
import { montarPared } from "./pared.js";

const MAX = 1500, PLANT = [[tr("Una oportunidad"), tr("Hola Eidan, soy de [empresa] y tenemos una vacante que podría interesarte. Me gustaría contarte más y agendar una llamada.")], [tr("Colaborar"), tr("Hola Eidan, vi tu portafolio y me gustaría proponerte colaborar en un proyecto: ")], [tr("Una pregunta"), tr("Hola Eidan, vi tu portafolio y tengo una pregunta sobre ")]];

export function montarContacto(d, gpu) {
  const p = d.profile, f = $("#papel"), cel = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent), c = { name: $("#cN"), email: $("#cE"), message: $("#cM") };
  $("#contactoP").textContent = tr("{0}. Escríbeme una carta o por el canal que prefieras.", p.availability.replaceAll(" · ", ", ")); $("#paraN").textContent = p.shortName; $("#copy").textContent = `© ${new Date().getFullYear()} ${p.name}`;
  /* Cada canal es un casillero: arriba el hueco, abajo su placa. */
  const canal = (i, n, s, cara) => `<span class="nicho" data-i="${i}"><img src="clawd/${cara}.png" alt="" width="64" height="64"></span><span class="placa"><b>${esc(n)}</b><span>${esc(s)}</span></span>`;
  $("#canales").innerHTML = `<li><button type="button" id="copiaE">${canal(0, p.email, tr("Copiar"), "clawd-happy")}</button></li>` + [["GitHub", p.github, `@${p.githubUser}`, "clawd-looking-right"], ["LinkedIn", p.linkedin, p.shortName, "clawd-winking"], [tr("Currículum"), p.cv, tr("PDF"), "clawd-sunglasses"]].map(([n, h, s, c], i) => `<li><a href="${esc(h)}" target="_blank" rel="noopener">${canal(i + 1, n, s, c)}</a></li>`).join("");
  const pared = montarPared(gpu);
  $("#copiaE").onclick = async (e) => { const s = $(".placa span", e.currentTarget); pared.salta(0); try { await navigator.clipboard.writeText(p.email); s.textContent = tr("Copiado"); } catch { getSelection().selectAllChildren($("#copiaE b")); s.textContent = tr("Cópialo"); } setTimeout(() => { s.textContent = tr("Copiar"); }, 2200); };
  $("#notaC").textContent = tr(cel ? "Luego se abre en tu app de correo y tú lo envías. Este sitio no guarda tus datos." : "Luego se abre en Gmail y tú lo envías. Este sitio no guarda tus datos.");
  $("#plantillas").insertAdjacentHTML("beforeend", PLANT.map(([n], i) => `<button type="button" data-k="${i}">${n}</button>`).join(""));
  $("#plantillas").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const t = PLANT[b.dataset.k][1], m = c.message; m.value = m.value.trim() ? `${m.value.trimEnd()}\n\n${t}` : t; error("message", ""); m.focus({ preventScroll: true }); m.setSelectionRange(m.value.length, m.value.length); };
  const error = (k, t) => { c[k].setAttribute("aria-invalid", !!t); c[k].setAttribute("aria-describedby", c[k].id + "-e"); $(`#${c[k].id}-e`).textContent = t; };
  for (const k in c) c[k].addEventListener("input", () => error(k, ""));
  function valida() { const n = c.name.value.trim(), e = c.email.value.trim(), m = c.message.value.trim(), r = { name: n.length < 2 ? tr("Escribe tu nombre.") : n.length > 100 ? tr("Usa una versión más corta (máximo 100 caracteres).") : "", email: !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? tr("Revisa el formato del email.") : e.length > 150 ? tr("Ese email es demasiado largo (máximo 150 caracteres).") : "", message: m.length < 10 ? tr("Cuéntame un poco más (mínimo 10 caracteres).") : m.length > MAX ? tr("Resúmelo un poco (máximo {0} caracteres).", MAX) : "" }; for (const k in r) error(k, r[k]); return Object.keys(r).find((k) => r[k]); }
  const pli = $("#pliegos"), partes = $$(".dentro,.solapa,.bolsillo", $("#sobreC")), giro = (y, g, mas = "") => `translateY(${y + baja}px) rotateY(${g}deg)${mas}`; let baja = 0;
  /** Matasellos con la fecha de hoy. */
  function sello() {
    const hoy = new Date().toLocaleDateString(LOC, { day: "numeric", month: "short" }).replace(/ de |\./g, (x) => (x === "." ? "" : " "));
    $("#matasellos").innerHTML = `<defs><path id="arcoM" d="M14 45a31 31 0 0 1 62 0"/></defs><g stroke-width="2"><circle cx="45" cy="45" r="42"/><circle cx="45" cy="45" r="26" stroke-width="1.4"/>${[22, 34, 46, 58, 70].map((y) => `<path d="M${90 - Math.abs(46 - y) / 6} ${y}q12-8 24 0t24 0t24 0t24 0"/>`).join("")}</g><text><textPath href="#arcoM" startOffset="50%" text-anchor="middle">${tr("Portafolio")}</textPath></text><text class="f" x="45" y="49.5">${esc(hoy)}</text>`;
  }
  /** La hoja escrita, partida en tercios que se doblan en 3D. Las copias son solo dibujo. */
  function partirHoja() {
    const w = f.offsetWidth, h = f.offsetHeight, t = h / 3;
    pli.style.cssText = `left:${f.offsetLeft - sobre.offsetLeft}px;top:${f.offsetTop - sobre.offsetTop - baja}px;width:${w}px;height:${h}px`;
    pli.replaceChildren(...[0, 1, 2].map((i) => {
      const pl = document.createElement("i"), fr = document.createElement("i"), dr = document.createElement("i"), g = f.cloneNode(true), dibujo = document.createElement("div");
      pl.className = "pl"; pl.style.cssText = `top:${i * t}px;height:${t + 0.5}px;transform-origin:50% ${i ? "0" : "100%"}`;
      const v = $$("input,textarea", f); $$("input,textarea", g).forEach((el, k) => { el.value = v[k].value; el.setAttribute("tabindex", -1); }); const des = $("textarea", f).scrollTop;
      for (const el of [g, ...$$("*", g)]) for (const at of ["id", "name", "for", "aria-describedby"]) el.removeAttribute(at);
      dibujo.className = "papel"; dibujo.style.cssText = `width:${w}px;height:${h}px;top:${-i * t}px`; dibujo.append(...g.childNodes); fr.append(dibujo); pl.append(fr, dr); requestAnimationFrame(() => { $("textarea", dibujo).scrollTop = des; }); return pl;
    }));
    return { w, h, t };
  }
  const enLista = () => { const k = 0.8, H = sobre.offsetHeight; return `translateY(${lista.offsetTop + H * k / 2 + 8 - sobre.offsetTop - H / 2}px) rotateY(180deg) scale(${k}) rotate(3deg)`; };
  async function cerrarSobre() {
    const W = sobre.offsetWidth, H = sobre.offsetHeight; baja = Math.min(H * 0.34, 96); sobre.style.transform = giro(0, 0);
    const { w, t } = partirHoja(), k = Math.min(W * 0.9 / w, H * 0.8 / t), sol = $(".solapa", sobre), [arr, , aba] = pli.children, cy = f.offsetTop + f.offsetHeight / 2 - sobre.offsetTop - H / 2 - baja, alto = -(H + t * k) / 2 - 10, dentro = H * 0.05, T = (y, r = 0, s = k) => `translateY(${y - cy}px) scale(${s}) rotate(${r}deg)`;
    for (const x of partes) x.style.opacity = 0; sobre.dataset.on = "carta"; f.style.visibility = "hidden";
    // 1. La hoja se dobla en tercios: primero abajo, luego arriba.
    animar(pli, [{ transform: "rotate(1.2deg)" }, { transform: "scale(.94)" }], { duration: 760, easing: "ease-in-out" });
    animar(aba, [{ transform: "translateZ(.6px) rotateX(0deg)" }, { transform: "translateZ(.6px) rotateX(180deg)" }], { duration: 440, delay: 60, easing: "cubic-bezier(.5,0,.3,1)" });
    await animar(arr, [{ transform: "translateZ(1.4px) rotateX(0deg)" }, { transform: "translateZ(1.4px) rotateX(-180deg)" }], { duration: 460, delay: 360, easing: "cubic-bezier(.5,0,.3,1)" });
    // 2. Sube doblada mientras el sobre llega abierto desde abajo.
    partes.forEach((x) => { animar(x, [{ opacity: 0, translate: "0 300px" }, { opacity: 1, translate: "0 120px", offset: 0.3 }, { opacity: 1, translate: "0 0" }], { duration: 620, easing: "cubic-bezier(.2,.9,.3,1)" }); });
    await animar(pli, [{ transform: "scale(.94)" }, { transform: T(alto, -3) }], { duration: 600, easing: "cubic-bezier(.3,.1,.2,1)" });
    // 3. Baja entre el fondo y el bolsillo; el sobre recibe el golpe.
    await animar(pli, [{ transform: T(alto, -3), easing: "ease-in-out" }, { transform: T(alto - 16, 0), offset: 0.3, easing: "cubic-bezier(.55,0,.35,1)" }, { transform: T(dentro, 0) }], { duration: 860 });
    animar(sobre, [{ transform: giro(0, 0) }, { transform: giro(11, 0), offset: 0.35 }, { transform: giro(0, 0) }], { duration: 300, easing: "ease-out" });
    // 4. Se cierra la solapa y el lacre queda marcado.
    await animar(sol, [{ transform: "rotateX(180deg)" }, { transform: "rotateX(90deg)" }], { duration: 230, delay: 60, easing: "ease-in" }); sol.dataset.c = 1;
    await animar(sol, [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], { duration: 260, easing: "cubic-bezier(.2,.8,.4,1)" });
    animar(sobre, [{ transform: giro(0, 0) }, { transform: giro(7, 0, " scale(.965)"), offset: 0.3 }, { transform: giro(0, 0) }], { duration: 360, delay: 190, easing: "ease-out" });
    await animar($(".lacre", sobre), [{ opacity: 0, transform: "scale(2.3) rotate(-24deg)" }, { opacity: 1, offset: 0.4 }, { opacity: 1, transform: "scale(.93) rotate(-8deg)", offset: 0.75 }, { opacity: 1, transform: "rotate(-8deg)" }], { duration: 330, easing: "cubic-bezier(.5,0,.8,.6)" });
    await new Promise((ok) => setTimeout(ok, 330));
    // 5. Da la vuelta: remitente, destino, estampilla y matasellos.
    const D = 430, llega = [{ clipPath: "inset(-10% 100% -10% 0)" }, { clipPath: "inset(-10% -5% -10% 0)" }];
    animar($("#sobreDe"), llega, { duration: 320, delay: D, easing: "ease-out" }); animar($("#sobrePara"), llega, { duration: 420, delay: D + 120, easing: "ease-out" });
    animar($(".caraB .estampilla", sobre), [{ opacity: 0, transform: "scale(1.9) rotate(16deg)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: D + 330, easing: VIVO });
    const mata = animar($("#matasellos"), [{ opacity: 0, transform: "scale(1.7)" }, { opacity: 0.78, transform: "scale(.97)", offset: 0.7 }, { opacity: 0.78, transform: "none" }], { duration: 230, delay: D + 700, easing: "ease-in" });
    await animar(sobre, [{ transform: giro(0, 0) }, { transform: giro(-26, 90, " scale(1.05)"), offset: 0.5 }, { transform: giro(0, 180) }], { duration: 720, easing: "cubic-bezier(.45,0,.25,1)" });
    await mata; await animar(sobre, [{ transform: giro(0, 180) }, { transform: giro(6, 180, " scale(.98)"), offset: 0.35 }, { transform: giro(0, 180) }], { duration: 240, easing: "ease-out" });
    await new Promise((ok) => setTimeout(ok, 380));
  }
  const sobre = $("#sobreC"), lista = $("#listaC"), fin = $("#listaA"); let ocupado = false;
  f.onsubmit = async (e) => {
    e.preventDefault(); if (ocupado) return; const mal = valida(); if (mal) { c[mal].focus(); if (!quieto) f.animate([0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 420 }); return; }
    ocupado = true; const n = c.name.value.trim(), q = encodeURIComponent, as = q(tr("Contacto desde el portafolio — {0}", n)), cu = q(`${c.message.value.trim()}\n\n— ${n} (${c.email.value.trim()})`);
    fin.href = cel ? `mailto:${p.email}?subject=${as}&body=${cu}` : `https://mail.google.com/mail/?view=cm&fs=1&to=${q(p.email)}&su=${as}&body=${cu}`; fin.textContent = cel ? tr("Abrir mi correo") : tr("Abrir en Gmail"); if (cel) fin.removeAttribute("target");
    $("#listaT").textContent = tr("Tu carta está lista"); $("#listaP").textContent = tr("Va dirigida a {0} con tu mensaje escrito. Ábrela, revísala y pulsa Enviar para que me llegue.", p.email); $("#sobreDe").textContent = tr("De {0}", n); $("#sobrePara").innerHTML = `<small>${tr("Para")}</small>${esc(p.shortName)}<em>${esc(p.location.split(" — ").reverse()[1] || p.location)}</em>`; f.inert = true;
    sello(); document.activeElement?.blur?.();
    const caja = $("#mesaC").getBoundingClientRect(); if (caja.top < 60 || caja.bottom > innerHeight) $("#mesaC").scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" });
    if (!quieto) await cerrarSobre();
    f.style.visibility = "hidden"; lista.hidden = false; sobre.dataset.on = "listo";
    const fin1 = enLista(); if (quieto) sobre.style.transform = fin1;
    else { animar(sobre, [{ transform: giro(0, 180) }, { transform: fin1 }], { duration: 700, easing: SUAVE }); lista.animate([{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 160, fill: "backwards", easing: VIVO }); }
    fin.focus({ preventScroll: true }); pared.ola();
  };
  $("#otraC").onclick = () => { for (const el of [f, sobre, ...$$("*", sobre)]) el.getAnimations().forEach((a) => a.cancel()); delete sobre.dataset.on; sobre.style.transform = ""; partes.forEach((x) => { x.style.opacity = ""; delete x.dataset.c; }); pli.replaceChildren(); lista.hidden = true; f.style.visibility = ""; f.inert = false; f.reset(); ocupado = false; if (!quieto) f.animate([{ opacity: 0, transform: "translateY(80px) rotate(4deg)" }, { opacity: 1, transform: "none" }], { duration: 520, easing: VIVO }); c.name.focus({ preventScroll: true }); };
  return pared;
}
