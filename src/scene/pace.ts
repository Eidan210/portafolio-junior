/**
 * Ritmo de cuadros de la escena 3D: cuántos refrescos de la pantalla dura cada cuadro dibujado y si ya toca dibujar.
 *
 * `requestAnimationFrame` llega a la frecuencia de la pantalla. En una de 144 Hz eso eran 144 cuadros de escena por
 * segundo, el doble de lo necesario para verla fluida, con la GPU al máximo todo el rato. Aquí la escena apunta a unos 60
 * por segundo, pero siempre con un paso entero de refrescos (2 en 120/144 Hz, 3 en 165 Hz, 1 en 60/75/90 Hz): así cada
 * cuadro se queda en pantalla el mismo tiempo y el movimiento no da tirones (60 en una de 144 Hz alternaría 2 y 3 refrescos).
 *
 * Sin imports de Vite ni alias `@/`: `node --test` carga el módulo tal cual.
 */

/** Cuadros por segundo a los que apunta la escena (como mínimo los de la pantalla, si son menos). */
export const TARGET_FPS = 60;

/** Refrescos de pantalla por cuadro dibujado, para una pantalla que refresca cada `refreshMs` ms. */
export function paceStep(refreshMs: number): number {
  if (!(refreshMs > 0)) return 1;
  // El +0,25 redondea hacia arriba solo cuando el paso siguiente sigue cerca de 60: 165 Hz → 3 (55 por segundo), pero
  // 90 Hz → 1 (90 por segundo) y no 2 (45, que ya se nota).
  return Math.max(1, Math.floor(1000 / refreshMs / TARGET_FPS + 0.25));
}

/**
 * ¿Toca dibujar en esta llamada de `requestAnimationFrame`? Sí si desde el último cuadro dibujado (`lastDrawn`, −1 si no
 * hay) ya pasó un paso entero, con medio refresco de holgura: las marcas de tiempo vienen con algo de ruido y, si la GPU
 * no da para más y los refrescos ya llegan espaciados, se dibuja en cada uno (nunca se salta un cuadro que no sobraba).
 */
export function paceDue(now: number, lastDrawn: number, refreshMs: number): boolean {
  if (lastDrawn < 0) return true;
  return now - lastDrawn >= paceStep(refreshMs) * refreshMs - refreshMs / 2;
}
