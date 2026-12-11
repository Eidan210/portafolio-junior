/**
 * El vidrio esmerilado (`backdrop-filter`) solo cerca de la vista.
 *
 * Cada elemento con `backdrop-filter` (las tarjetas `.glass`, los botones `.btn-ghost` y algún distintivo) es una capa
 * propia que el navegador compone aparte, guardando además lo que tiene detrás para difuminarlo; y lo que se dibuja
 * encima de ella y la toca también pasa a ser capa. En un teléfono la página tiene unos cien a la vez (cada tecnología
 * del Stack, los botones de cada proyecto…): medido con Chrome en un teléfono simulado, más de 300 capas, varias tan
 * altas como la página entera. En un iPhone eso es memoria de la tarjeta gráfica que Safari no tiene, y cierra la pestaña.
 *
 * El difuminado solo se ve en lo que está en pantalla, así que los que quedan a más de una pantalla de distancia (arriba o
 * abajo) se marcan `data-glass-far` y `globals.css` les quita el filtro; al acercarse, una pantalla antes de entrar, lo
 * recuperan. Lo que se ve es idéntico: solo deja de existir lo que nadie está viendo.
 */
import { useEffect } from "react";

/** Lo que lleva vidrio. Las clases de Tailwind `backdrop-blur-*` también. */
const SELECTOR = ".glass, .btn-ghost, [class*='backdrop-blur']";
/** Una pantalla entera de margen arriba y abajo: un desplazamiento rápido no llega a ver un vidrio sin difuminar. */
const MARGIN = "100% 0px";

export function useGlassNearView(): void {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const watched = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        // Primero se leen todas las entradas y después se escribe, para no forzar un recálculo de estilo por elemento.
        const far: Element[] = [];
        const near: Element[] = [];
        for (const e of entries) (e.isIntersecting ? near : far).push(e.target);
        for (const el of far) el.setAttribute("data-glass-far", "");
        for (const el of near) el.removeAttribute("data-glass-far");
      },
      { rootMargin: MARGIN },
    );
    const watch = (root: ParentNode) => {
      for (const el of root.querySelectorAll(SELECTOR)) {
        if (watched.has(el)) continue;
        watched.add(el);
        io.observe(el);
      }
    };
    watch(document);
    // Las secciones que se montan después (carga diferida, diálogos) se vigilan al aparecer.
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (!(n instanceof Element)) continue;
          if (n.matches(SELECTOR) && !watched.has(n)) {
            watched.add(n);
            io.observe(n);
          }
          watch(n);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
      for (const el of document.querySelectorAll("[data-glass-far]")) el.removeAttribute("data-glass-far");
    };
  }, []);
}
