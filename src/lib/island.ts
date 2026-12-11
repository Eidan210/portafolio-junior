/**
 * Lo que la isla del menú comparte con el resto de la página, sin pasar por el contexto de Buddy:
 *
 *  - `isAutoNote` / `isIslandNote`: los comentarios que Buddy dice solo viven dentro de la isla en todas las pantallas
 *    (`IslandNote`). En el teléfono también los que pide el visitante (tocar una tecnología, un dato curioso): ahí todo
 *    comentario sale arriba, en la isla, y la tarjeta de abajo se queda solo con los paneles (su menú, el chat, el tour),
 *    así un comentario nunca tapa el contenido.
 *  - `requestIslandCollapse`: «Explorar libremente» encoge la isla a su píldora para dejar ver la escena. Es un evento de
 *    ventana: el hero no necesita conocer la isla, ni la isla volver a pintarse con el estado del hero.
 *  - `useSceneCam`: mientras la cámara de la escena está dentro de una pantalla la isla se aparta (`data-scene-cam` en
 *    `<html>`), y un aviso que llegue entonces espera a que vuelva en vez de caducar sin que nadie lo vea.
 */
import { useEffect, useState } from "react";
import type { BuddyView, RouteMode } from "@/buddy/BuddyProvider";

/** Comentario que Buddy dice solo (paradas, ruta completada, frases sueltas): un aviso, no algo que pidió el visitante. */
export const isAutoNote = (view: BuddyView): boolean => view.type === "text" && Boolean(view.auto);

/** Si el comentario va dentro de la isla: los automáticos siempre; en el teléfono (`rail`), cualquier comentario de texto. */
export const isIslandNote = (view: BuddyView, mode: RouteMode): boolean => isAutoNote(view) || (mode === "rail" && view.type === "text");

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
