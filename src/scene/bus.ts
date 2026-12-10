/**
 * Canal mínimo entre el hero (burbuja de Buddy) y la escena: la burbuja dice qué hace Clawd (saludar, hablar, estar
 * contento) y la escena le cambia el fotograma; al revés, la escena ofrece el rectángulo de Clawd en pantalla para que
 * el salto en arco de la ruta salga de él. Sin Provider: dos módulos que no se conocen se hablan por aquí.
 */
import type { BuddyMood } from "@/lib/types";

export type SceneRect = { left: number; top: number; width: number; height: number };

let mood: BuddyMood = "idle";
let rectGetter: (() => SceneRect | null) | null = null;
const moodListeners = new Set<(m: BuddyMood) => void>();

export function setSceneMood(next: BuddyMood): void {
  mood = next;
  moodListeners.forEach((l) => l(next));
}

export function onSceneMood(l: (m: BuddyMood) => void): () => void {
  moodListeners.add(l);
  l(mood);
  return () => {
    moodListeners.delete(l);
  };
}

/** La escena registra cómo medir a Clawd (coordenadas de viewport); `null` al desmontarse. */
export function provideClawdRect(getter: (() => SceneRect | null) | null): void {
  rectGetter = getter;
}

export function getClawdRect(): SceneRect | null {
  return rectGetter ? rectGetter() : null;
}
