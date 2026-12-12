/**
 * Lo que la isla del menú comparte con el resto de la página, sin pasar por el contexto de Buddy:
 *
 *  - `isAutoNote` / `isIslandNote`: los comentarios que Buddy dice solo viven dentro de la isla en todas las pantallas
 *    (`IslandNote`). En el teléfono, todo lo demás también (tocar una tecnología, un dato curioso, su menú, el explicador
 *    de un proyecto, el tour): ahí Buddy habla siempre desde arriba, desde la isla, y abajo solo queda el carril.
 *  - `requestIslandCollapse`: «Explorar libremente» encoge la isla a su píldora para dejar ver la escena. Es un evento de
 *    ventana: el hero no necesita conocer la isla, ni la isla volver a pintarse con el estado del hero.
 *  - `useSceneCam`: mientras la cámara de la escena está dentro de una pantalla la isla se aparta (`data-scene-cam` en
 *    `<html>`), y un aviso que llegue entonces espera a que vuelva en vez de caducar sin que nadie lo vea.
 */
import { useEffect, useState } from "react";
import type { BuddyView, RouteMode } from "@/buddy/BuddyProvider";

/** Comentario que Buddy dice solo (paradas, ruta completada, frases sueltas): un aviso, no algo que pidió el visitante. */
export const isAutoNote = (view: BuddyView): boolean => view.type === "text" && Boolean(view.auto);

/**
 * Si la vista va dentro de la isla: los avisos automáticos siempre; en el teléfono (`rail`), todo lo que dice Buddy, también
 * sus paneles (el menú, «¿Qué dice Buddy?» de un proyecto, preguntas, contacto, el tour). Abajo, junto al carril, no se
 * entendía que hablaba Clawd; arriba sale de la isla, con él al frente.
 */
export const isIslandNote = (view: BuddyView, mode: RouteMode): boolean => isAutoNote(view) || mode === "rail";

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
