// «El plano»: TalentoHub, el proyecto más grande. Al bajar, el plano se dibuja, se levanta en 3D y solo lo que ya funciona toma color.
// Todo lo que afirma sale del repositorio: hoy está hecho el registro de auth-service; lo demás es plan y se dice así.
import { tr } from "./idioma.js";
import { $, $$, clamp, quieto, smooth } from "./util.js";
import { PIEZAS, ACCESO, plantaPlana } from "./plano.js";

export function montarObra(gpu) {
  const sec = $("#proyecto"), cv = $("#obra"), hojas = $$(".hojaP", sec), rot = $("#rotulos"), boton = $("#registrar"), dice = $("#respuesta");
  const chapas = PIEZAS.map((p, i) => { const e = document.createElement("span"); e.className = "chapa"; e.innerHTML = `<b></b><i></i>`; e.firstChild.textContent = tr(p.n); e.lastChild.textContent = p.l; if (i === ACCESO) e.dataset.hecho = ""; rot.append(e); return e; });
  const pisos = [["Registro", "Listo"], ["Inicio de sesión", "En curso"]].map(([a, b], i) => { const e = document.createElement("span"); e.className = "chapa pisoP"; if (!i) e.dataset.hecho = ""; e.innerHTML = "<b></b><i></i>"; e.firstChild.textContent = tr(a); e.lastChild.textContent = tr(b); rot.append(e); return e; });

  /* ---- los textos, uno por toma ---- */
  const TOMA = [[-1, -1, 0.1, 0.16], [0.24, 0.3, 0.41, 0.46], [0.55, 0.61, 0.74, 0.79], [0.87, 0.93, 2, 2]];
  let en = -1;
  function textos(p) {
    let vista = 0;
    hojas.forEach((h, i) => { const [a, b, c, d] = TOMA[i], o = (a < 0 ? 1 : smooth(a, b, p)) * (1 - smooth(c, d, p)); h.style.opacity = o.toFixed(3); h.style.transform = `translate3d(0,${((a < 0 ? 0 : 1 - smooth(a, b, p)) * 34 - smooth(c, d, p) * 34).toFixed(1)}px,0)`; h.toggleAttribute("data-fuera", o < 0.5); if (o >= 0.5) vista = i; });
    if (vista !== en) sec.dataset.toma = en = vista;
  }

  /* ---- probar el registro: lo que responde el servicio de verdad, contado con una carta ---- */
  const correo = "ana@example.com", MSJ = { revisa: tr("Busca el correo en su base de datos."), cifra: tr("Es nuevo: protege la contraseña con BCrypt."), 201: tr("201 Created. Ana ya tiene cuenta y rol de empleada."), 409: tr("409 Conflict. Ese correo ya está registrado.") };
  let veces = 0, plano = null, ocupa = false;
  const di = (k) => { dice.textContent = MSJ[k]; dice.dataset.k = k; if (k === "201" || k === "409") { ocupa = false; boton.removeAttribute("aria-disabled"); boton.textContent = k === "201" ? tr("Registrarla otra vez") : tr("Volver a empezar"); } };
  boton.onclick = () => {
    if (ocupa) return;
    if (veces === 2) { veces = 0; dice.textContent = ""; delete dice.dataset.k; boton.textContent = tr("Registrar a Ana"); return; }
    const yo = `${correo}`, n = veces++; if (n === 0) vuelta++; ocupa = true; boton.setAttribute("aria-disabled", "true");
    if (plano) plano.pide(yo, vuelta); else di(n ? "409" : "201");
  };
  let vuelta = 0;
  // Con el teclado se llega al botón aunque su toma no esté a la vista: la página baja hasta ella.
  boton.addEventListener("focus", () => { if (hojas[2].hasAttribute("data-fuera") && !quieto) scrollTo({ top: sec.offsetTop + (sec.offsetHeight - innerHeight) * 0.68, behavior: "instant" }); });

  if (quieto || !gpu) { sec.dataset.quieta = ""; }
  if (!gpu) { sec.dataset.plana = ""; plantaPlana(cv); return { get plano() { return null; } }; }

  const avance = () => { const c = sec.getBoundingClientRect(); return clamp(-c.top / Math.max(1, c.height - innerHeight)); };
  let anchos = []; const pesa = () => { anchos = chapas.map((c) => c.offsetWidth); }; new ResizeObserver(pesa).observe(sec); document.fonts?.ready.then(pesa); pesa();
  function rotula(p, e, sitios, sPisos, en2d) {
    textos(p); const chico = innerWidth < 1500 || innerWidth / innerHeight < 1.05, A1 = smooth(0.26, 0.33, p) * (1 - smooth(0.42, 0.47, p)), A3 = smooth(0.89, 0.95, p), o = quieto ? 1 : Math.max(A1, A3);
    if (o > 0.01) {
      // Si dos rótulos se pisan, el de más atrás sube lo justo.
      const q = sitios.map((v, i) => ({ i, ...en2d(v), w: anchos[i] / 2 + 3 })).sort((a, b) => b.y - a.y), alto = innerWidth < 760 ? 26 : 32;
      for (let k = 1; k < 7; k++) for (let j = 0; j < k; j++) if (Math.abs(q[k].x - q[j].x) < q[k].w + q[j].w && Math.abs(q[k].y - q[j].y) < alto) q[k].y = q[j].y - alto;
      for (const { i, x, y, w } of q) chapas[i].style.transform = `translate(${clamp(x, w + 4, cv.clientWidth - w - 4).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    }
    for (const c of chapas) c.style.opacity = o.toFixed(3);
    const oP = quieto ? 0 : smooth(0.6, 0.66, p) * (1 - smooth(0.74, 0.78, p));
    pisos.forEach((c, i) => { c.style.opacity = oP.toFixed(3); if (oP < 0.01) return; const q = en2d(sPisos[i]); c.style.transform = `translate(${(chico ? Math.max(10, q.x) : q.x).toFixed(1)}px,${q.y.toFixed(1)}px) translate(${chico ? "0,-130%" : "-100%,-50%"})`; });
  }
  let pidiendo = null;
  const carga = () => (pidiendo ??= Promise.all([import("./plano3d.js"), Promise.race([document.fonts.load("800 60px 'Plus Jakarta Sans Variable'").catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))])]).then(async ([m]) => {
    const hecho = await m.crearPlano(cv, { alSuceso: di }); plano = hecho; const pide = plano.pide; plano.pide = (c, v) => pide(`${v}|${c}`, c);
    plano.salta(quieto ? 1 : avance()); plano.alPintar(rotula); sec.dataset.lista = "";
    if (quieto) return; addEventListener("scroll", () => plano.sigue(avance()), { passive: true });
    new IntersectionObserver(([e]) => { plano.vive(e.isIntersecting); if (e.intersectionRatio > 0) plano.sigue(avance()); }).observe(sec);
    new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { plano.dibuja(); ob.disconnect(); } }, { rootMargin: "0px 0px -45% 0px" }).observe(sec);
    if (matchMedia("(hover:hover)").matches) sec.addEventListener("pointermove", (e) => plano.raton((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  }).catch((e) => { console.warn("El plano no cargó:", e); sec.dataset.plana = sec.dataset.quieta = ""; const n = cv.cloneNode(); cv.replaceWith(n); plantaPlana(n); }));
  let suelta = 0;
  new IntersectionObserver(([e]) => { clearTimeout(suelta); if (e.isIntersecting) { carga(); plano?.cerca(true); } else suelta = setTimeout(() => plano?.cerca(false), 1500); }, { rootMargin: "110% 0px" }).observe(sec);
  textos(quieto ? 0 : avance());
  return { get plano() { return plano; } };
}
