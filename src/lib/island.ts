/**
 * Lo que la isla del menú comparte con el resto de la página, sin pasar por el contexto de Buddy:
 *
 *  - `WIDE_ISLAND`: desde 900 px la isla es la barra ancha (con chevron) y los avisos automáticos de Buddy viven dentro de
 *    ella. Por debajo siguen en la burbuja de la ruta (carril del móvil o barra de la tableta), junto a Clawd.
 *  - `requestIslandCollapse`: «Explorar libremente» encoge la isla a su píldora para dejar ver la escena. Es un evento de
 *    ventana: el hero no necesita conocer la isla, ni la isla volver a pintarse con el estado del hero.
 *  - `useSceneCam`: mientras la cámara de la escena está dentro de una pantalla la isla se aparta (`data-scene-cam` en
 *    `<html>`), y un aviso que llegue entonces espera a que vuelva en vez de caducar sin que nadie lo vea.
 */
import { useEffect, useState } from "react";
import type { BuddyView } from "@/buddy/BuddyProvider";

export const WIDE_ISLAND = "(min-width: 900px)";

/** Comentario que Buddy dice solo (paradas, ruta completada, frases sueltas): un aviso, no algo que pidió el visitante. */
export const isAutoNote = (view: BuddyView): boolean => view.type === "text" && Boolean(view.auto);

const COLLAPSE = "island:collapse";

export function requestIslandCollapse(): void {
  window.dispatchEvent(new Event(COLLAPSE));
}

export function onIslandCollapse(handler: () => void): () => void {
  window.addEventListener(COLLAPSE, handler);
  return () => window.removeEventListener(COLLAPSE, handler);
}

export function useSceneCam(): boolean {
  const [away, setAway] = useState(() => document.documentElement.hasAttribute("data-scene-cam"));
  useEffect(() => {
    const html = document.documentElement;
    const read = () => setAway(html.hasAttribute("data-scene-cam"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(html, { attributes: true, attributeFilter: ["data-scene-cam"] });
    return () => mo.disconnect();
  }, []);
  return away;
}
