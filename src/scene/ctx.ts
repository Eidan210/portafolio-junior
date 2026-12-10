/**
 * Lo que `world.ts` entrega a cada módulo del diorama (`environment`, `deskSetup`, `mascot`) y lo que cada uno devuelve:
 * una pieza con su `update` (animación, `t` en segundos de reloj de pared y `dt` desde el cuadro anterior) y su `night`
 * (0 = día, 1 = noche, continuo: la escena se transforma con un fundido).
 */
import type * as THREE from "three";
import type { Kit } from "@/scene/kit";
import type { Lighting } from "@/scene/lighting";
import type { SceneQuality } from "@/scene/world";

export type Ctx = {
  kit: Kit;
  scene: THREE.Scene;
  lighting: Lighting;
  /** Azar determinista compartido (la escena es igual en cada visita). */
  rand: () => number;
  quality: SceneQuality;
  /** Noviembre y diciembre: gorro, luces en el árbol, regalos y nieve. */
  xmas: boolean;
  /** Movimiento reducido: sin bucle de animación; las piezas quedan en una pose fija. */
  still: boolean;
};

/** Un bloque del sprite de la mascota: columna, fila y color (cuadrícula de 16 × 16). */
export type Cell = { c: number; r: number; rgb: number };

export type Part = {
  update?: (t: number, dt: number) => void;
  night?: (k: number) => void;
};
