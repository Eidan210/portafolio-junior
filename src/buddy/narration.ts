/**
 * Reglas de cuándo Buddy dice el siguiente comentario de una sección (ver la narración en `BuddyProvider`).
 *
 *  - Cada sección tiene una o varias frases. La primera sale al entrar; las demás, mientras el visitante sigue bajando por
 *    la misma sección: cuando el comentario anterior ya se cerró y avanzó casi una pantalla desde él, aunque no se detenga. En el teléfono las
 *    secciones miden dos o tres veces más que en el computador, y antes solo se oía la primera frase de cada una.
 *  - Un comentario automático no se tapa con otro recién salido: el nuevo espera a que el anterior lleve `MIN_READ_MS` a la
 *    vista (antes la ruta completada duraba medio segundo, porque llegaba a la vez que la frase de Contacto).
 */

/** Lo mínimo que un comentario automático se deja leer antes de que otro lo releve (ms). */
export const MIN_READ_MS = 3500;

/** Cuánto falta (ms) para poder relevar el comentario que salió en `shownAt`. */
export function readWait(shownAt: number, now: number): number {
  return Math.max(0, MIN_READ_MS - (now - shownAt));
}

/** Fracción de la pantalla que hay que avanzar desde el último comentario de la sección para decir el siguiente. */
export const NEXT_LINE_SCREENS = 0.9;

/**
 * ¿Toca la siguiente frase de la sección? `said`: cuántas lleva dichas esta visita; `total`: cuántas tiene; `moved`: px
 * avanzados desde la última; `viewport`: alto de la pantalla (px).
 */
export function nextLineDue(said: number, total: number, moved: number, viewport: number): boolean {
  return said > 0 && said < total && Math.abs(moved) >= NEXT_LINE_SCREENS * viewport;
}
