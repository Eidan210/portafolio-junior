/**
 * Densidad de píxeles adaptable de la escena 3D: si el equipo no llega al ritmo de cuadros, se baja un escalón la
 * resolución interna (menos píxeles que pintar, la escena sigue igual de nítida en formas y luces); si después sobra
 * margen durante un buen rato, se sube de nuevo, sin pasar nunca de la densidad de la pantalla (ni del tope de 2).
 *
 * Así una pantalla 4K o Retina con una gráfica integrada deja de ir a trompicones sin que los equipos que sí pueden
 * pierdan calidad. No cambia nada más (sombras, halo y detalle siguen como estaban).
 *
 * Con histéresis para no oscilar: bajar pide lentitud sostenida (no un tirón suelto), subir pide mucho más tiempo con
 * holgura y, si tras subir vuelve a ir lento enseguida, ese escalón queda vetado para el resto de la visita.
 *
 * Sin imports de Vite ni alias `@/`: `node --test` carga el módulo tal cual.
 */

export type GovernorOptions = {
  /** Densidad máxima (la de la pantalla con su tope). */
  max: number;
  /** Densidad mínima: por debajo la escena se vería borrosa. */
  min: number;
  /** Cuánto se multiplica la densidad en cada escalón (p. ej. 0,8). */
  step?: number;
};

export type Governor = {
  /** Densidad actual. */
  readonly ratio: number;
  /**
   * Un cuadro dibujado: `interval` (ms) desde el anterior y `expected` (ms) el que debería ser con el ritmo de la escena.
   * Devuelve la nueva densidad si cambia, o `null`.
   */
  sample: (interval: number, expected: number) => number | null;
  /** Olvida lo medido (tras una pausa, un cambio de tamaño o un vuelo de cámara). */
  reset: () => void;
};

/** Lentitud media (intervalo real / esperado) a partir de la cual se baja, y por debajo de la cual se puede subir. */
const SLOW = 1.3;
const FAST = 1.08;
/** Tiempo (ms) que tiene que durar cada situación para actuar. */
const SLOW_FOR = 1500;
const FAST_FOR = 10_000;
/** Si tras subir vuelve a ir lento antes de este tiempo (ms), ese escalón no se vuelve a intentar. */
const REGRET = 6000;
/** Ignora los primeros cuadros tras un cambio (ms): compilar, subir texturas y redimensionar dan tirones sueltos. */
const SETTLE = 800;

export function createGovernor({ max, min, step = 0.8 }: GovernorOptions): Governor {
  const top = Math.max(min, max);
  let ratio = top;
  let ceiling = top;
  let ema = 1;
  let slowMs = 0;
  let fastMs = 0;
  let settleMs = SETTLE;
  let sinceRaise = Infinity;

  // Un escalón que se queda a menos de un 10 % del tope o del mínimo va directo a él (nada de 1,02 «casi 1»).
  const down = (r: number) => (r * step < min * 1.1 ? min : Math.round(r * step * 100) / 100);
  const up = (r: number) => (r / step > ceiling / 1.1 ? ceiling : Math.round((r / step) * 100) / 100);
  const restart = () => {
    ema = 1;
    slowMs = 0;
    fastMs = 0;
    settleMs = SETTLE;
  };

  return {
    get ratio() {
      return ratio;
    },
    reset: restart,
    sample(interval, expected) {
      if (!(interval > 0) || !(expected > 0)) return null;
      // Huecos enormes (pestaña en segundo plano, depurador) no son lentitud del dibujo.
      if (interval > 250) return null;
      sinceRaise += interval;
      if (settleMs > 0) {
        settleMs -= interval;
        return null;
      }
      ema += (interval / expected - ema) * 0.12;
      if (ema > SLOW) {
        slowMs += interval;
        fastMs = 0;
      } else if (ema < FAST) {
        fastMs += interval;
        slowMs = 0;
      } else {
        slowMs = Math.max(0, slowMs - interval);
        fastMs = 0;
      }

      if (slowMs >= SLOW_FOR && ratio > min) {
        // Subimos hace poco y ya no da: ese escalón queda vetado.
        if (sinceRaise < REGRET) ceiling = ratio * step;
        ratio = down(ratio);
        restart();
        return ratio;
      }
      if (fastMs >= FAST_FOR && ratio < ceiling) {
        ratio = up(ratio);
        sinceRaise = 0;
        restart();
        return ratio;
      }
      return null;
    },
  };
}
