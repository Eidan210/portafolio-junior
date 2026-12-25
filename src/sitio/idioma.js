// Idioma del sitio nuevo. El contenido ya viene en dos idiomas desde `src/data`; aquí se traduce lo que escribe la propia página.
import { lang } from "@/i18n/lang";
import { EN } from "./ingles.js";

export const ingles = lang === "en";
export const LOC = ingles ? "en-US" : "es-CO";

/** El texto en el idioma de la página. `{0}`, `{1}`… se cambian por los valores que sigan. */
export function tr(texto, ...v) {
  const s = ingles ? (EN[texto] ?? texto) : texto;
  return v.length ? s.replace(/\{(\d)\}/g, (_, i) => v[i]) : s;
}

/** Pasa a inglés lo fijo de index.html: nodos de texto, etiquetas para lectores de pantalla y el enlace al CV. */
export function traducir(raiz) {
  if (!ingles) return;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.data.trim(); if (t && EN[t]) n.data = n.data.replace(t, () => EN[t]); }
  for (const el of raiz.querySelectorAll("[aria-label],[alt],[title]")) for (const at of ["aria-label", "alt", "title"]) { const t = el.getAttribute(at); if (t && EN[t]) el.setAttribute(at, EN[t]); }
  for (const a of raiz.querySelectorAll('a[href$="/CV-Eidan-Carreno.pdf"]')) a.setAttribute("href", "./cv/CV-Eidan-Carreno-EN.pdf");
}
