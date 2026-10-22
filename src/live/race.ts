/**
 * Simulador de `condicion-de-carrera-java`. El navegador no tiene hilos que corran a la vez, así que el
 * intercalado lo decide este simulador: varios núcleos ejecutan los pasos de `depositar()` (leer el
 * saldo y escribir el saldo + 1) de cada hilo, con pausas y cambios de hilo al azar. Reproduce el
 * mecanismo de la JVM, no sus cifras: el saldo perdido varía en cada ejecución.
 *
 * Sin imports de Vite ni alias `@/`: `node --test` carga el módulo tal cual.
 */

export type RaceMode = "sin-proteccion" | "synchronized" | "atomicinteger";

export type RaceResult = {
  expected: number;
  real: number;
  /** Con AtomicInteger: veces que compareAndSet falló porque otro hilo cambió el saldo en medio. */
  casRetries: number;
};

export type RaceOptions = {
  threads?: number;
  depositsPerThread?: number;
  cores?: number;
  /** Número en [0, 1), como `Math.random`; sustituible en los tests. */
  random?: () => number;
};

/** Probabilidad, por paso, de que un hilo se quede esperando (memoria, caché) o pierda su núcleo. */
const STALL = 0.35;
const PREEMPT = 0.002;

type Hilo = {
  restantes: number;
  /** Paso de `depositar()` en curso. */
  paso: "entrar" | "leer" | "escribir";
  leido: number;
};

/** Pasos por tramo antes de ceder el control: la simulación completa tarda medio segundo y no debe congelar la página. */
const TICKS_PER_SLICE = 20_000;

/** La simulación por tramos: cada `yield` es una pausa para que el navegador pinte y atienda al visitante. */
export function* raceSteps(mode: RaceMode, options: RaceOptions = {}): Generator<undefined, RaceResult> {
  const { threads = 5, depositsPerThread = 100_000, cores = 4, random = Math.random } = options;
  let saldo = 0;
  let candado: Hilo | null = null;
  let casRetries = 0;

  const primerPaso = mode === "synchronized" ? "entrar" : "leer";
  const hilos: Hilo[] = Array.from({ length: threads }, () => ({ restantes: depositsPerThread, paso: primerPaso, leido: 0 }));
  const enEspera = [...hilos];
  const corriendo: Hilo[] = enEspera.splice(0, cores);

  const ejecutar = (h: Hilo) => {
    switch (h.paso) {
      case "entrar":
        // synchronized: solo entra quien encuentra el candado libre; los demás siguen esperando.
        if (candado === null) {
          candado = h;
          h.paso = "leer";
        }
        return;
      case "leer":
        h.leido = saldo;
        h.paso = "escribir";
        return;
      case "escribir":
        if (mode === "atomicinteger" && saldo !== h.leido) {
          // compareAndSet falló: otro hilo escribió en medio. AtomicInteger reintenta sola.
          casRetries++;
          h.paso = "leer";
          return;
        }
        saldo = h.leido + 1;
        h.restantes--;
        if (mode === "synchronized") candado = null;
        h.paso = primerPaso;
    }
  };

  let ticks = 0;
  while (corriendo.length > 0) {
    if (++ticks % TICKS_PER_SLICE === 0) yield;
    // Los núcleos avanzan a la vez: en cada paso, los hilos en marcha actúan en un orden al azar.
    for (let i = corriendo.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const a = corriendo[i];
      const b = corriendo[j];
      if (a && b) {
        corriendo[i] = b;
        corriendo[j] = a;
      }
    }
    for (const h of corriendo) {
      if (random() >= STALL) ejecutar(h);
    }
    for (let i = corriendo.length - 1; i >= 0; i--) {
      const h = corriendo[i];
      if (!h) continue;
      // Un hilo que terminó, o al que el planificador le quita el núcleo, cede su lugar.
      if (h.restantes === 0 || (enEspera.length > 0 && random() < PREEMPT)) {
        corriendo.splice(i, 1);
        if (h.restantes > 0) enEspera.push(h);
        const siguiente = enEspera.shift();
        if (siguiente) corriendo.push(siguiente);
      }
    }
  }

  return { expected: threads * depositsPerThread, real: saldo, casRetries };
}

export function simulateRace(mode: RaceMode, options: RaceOptions = {}): RaceResult {
  const steps = raceSteps(mode, options);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

export async function simulateRaceAsync(mode: RaceMode, options: RaceOptions = {}): Promise<RaceResult> {
  const steps = raceSteps(mode, options);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
