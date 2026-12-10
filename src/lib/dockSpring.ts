/**
 * Matemática del dock al estilo macOS, compartida por el dock del inicio y el de Eidan OS.
 *
 * - `springStep`: un muelle con amortiguamiento crítico resuelto de forma exacta (sin integrar a pasos), así el resultado
 *   no depende de los cuadros por segundo: en 60, 120 o 30 Hz el icono llega igual de rápido y sin rebotar de más.
 * - `dockWave`: la ola de la magnificación (medio coseno de la distancia al puntero, 1 debajo y 0 a `range` px).
 * - `dockLayout`: cuánto se escala, sube y se desplaza cada icono para que sus vecinos no se pisen, y cuánto se
 *   ensancha el vidrio. Solo da números: quien la usa los pinta con `transform` (sin tocar el diseño de la página).
 *
 * Sin imports de Vite ni alias `@/`: `node --test` carga el módulo tal cual.
 */

/** Estado de un muelle: posición y velocidad. */
export type Spring = { x: number; v: number };

/**
 * Avanza un muelle crítico `dt` segundos hacia `target`. `omega` es su rapidez (rad/s): con 30 llega al 95 % en unos
 * 0,16 s. Con `dt` grande (una pestaña que vuelve) llega al destino sin pasarse.
 */
export function springStep(s: Spring, target: number, dt: number, omega: number): Spring {
  if (!(dt > 0)) return s;
  const delta = s.x - target;
  const c = s.v + omega * delta;
  const e = Math.exp(-omega * dt);
  return { x: target + (delta + c * dt) * e, v: (s.v - omega * c * dt) * e };
}

/** ¿El muelle ya está quieto en su destino (con tolerancia `eps` en posición y velocidad)? */
export function springSettled(s: Spring, target: number, eps = 0.001): boolean {
  return Math.abs(s.x - target) < eps && Math.abs(s.v) < eps * 10;
}

/** Geometría de un elemento del dock sin agrandar: borde izquierdo y ancho (px, respecto a la barra), y si crece. */
export type DockItem = { left: number; w: number; h: number; icon: boolean };

/** Ola de la magnificación de cada elemento para el puntero en `px` (los separadores no crecen). `amp` la escala (0 a 1). */
export function dockWave(items: readonly DockItem[], px: number, range: number, amp = 1): number[] {
  return items.map((it) => {
    if (!it.icon || amp <= 0) return 0;
    const d = Math.min(1, Math.abs(px - (it.left + it.w / 2)) / range);
    return ((Math.cos(Math.PI * d) + 1) / 2) * amp;
  });
}

export type DockPose = { dx: number; lift: number; s: number };
export type DockFrame = { poses: DockPose[]; extra: number; rise: number };

/**
 * Coloca los elementos agrandados: cada uno crece `maxScale` en lo más alto de la ola, sube `lift` px de más y se
 * desplaza para respetar el hueco original con su vecino. El conjunto crece por igual hacia los dos lados (`extra` es
 * el ancho de más del vidrio) y `rise` dice cuánto sobresale el icono más alto.
 */
export function dockLayout(items: readonly DockItem[], waves: readonly number[], maxScale: number, lift: number): DockFrame {
  const poses: DockPose[] = [];
  const first = items[0];
  if (!first) return { poses, extra: 0, rise: 0 };
  const scales = items.map((_, i) => 1 + (maxScale - 1) * (waves[i] ?? 0));
  const extra = items.reduce((sum, it, i) => sum + it.w * ((scales[i] ?? 1) - 1), 0);
  let x = first.left - extra / 2;
  let rise = 0;
  items.forEach((it, i) => {
    const s = scales[i] ?? 1;
    const up = lift * (waves[i] ?? 0);
    const width = it.w * s;
    poses.push({ dx: x + width / 2 - (it.left + it.w / 2), lift: up, s });
    rise = Math.max(rise, it.h * (s - 1) + up);
    const next = items[i + 1];
    x += width + (next ? next.left - (it.left + it.w) : 0);
  });
  return { poses, extra, rise };
}
