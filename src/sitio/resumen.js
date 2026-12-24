// El resumen rápido (resumen/ y summary/): copiar el correo y volver al portafolio.
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./resumen.css";

const [COPIAR, COPIADO, COPIALO] = document.documentElement.lang === "en" ? ["Copy", "Copied", "Copy it"] : ["Copiar", "Copiado", "Cópialo"];
const correo = document.querySelector("#correo"), aviso = document.querySelector("#aviso");
let reloj = 0;
document.querySelector("#copia").onclick = async () => {
  clearTimeout(reloj);
  try { await navigator.clipboard.writeText(correo.textContent); aviso.textContent = COPIADO; }
  catch { getSelection().selectAllChildren(correo); aviso.textContent = COPIALO; }
  reloj = setTimeout(() => { aviso.textContent = COPIAR; }, 2200);
};
/* Quien vino del portafolio vuelve a donde estaba, sin cargar otra vez la escena; quien abrió el enlace directo entra por la portada. */
document.querySelector("#completo").onclick = (e) => {
  if (history.length > 1 && document.referrer.startsWith(new URL("../", location.href).href)) { e.preventDefault(); history.back(); }
};
