/**
 * Gorro de temporada de Buddy: el de Papá Noel con la decoración de Navidad y el de bruja con la de Halloween
 * (`public/clawd/santa-hat.png` y `witch-hat.png`). Va como fondo del propio `<img>` de Clawd: un fondo queda detrás del
 * dibujo, así que los efectos de cada pose (Z, corazones, !) se pintan encima y ninguna pose pierde el gorro. La animación
 * de entrada lo usa igual (`behind` en `PixelAssemble`). Los PNG de Clawd no se tocan.
 *
 * Con la decoración Normal no hay gorro: `SANTA_HAT_SRC` y `SANTA_HAT_STYLE` valen `undefined`, así que ningún consumidor
 * lo precarga ni lo pinta. La decoración se lee una sola vez, al cargar el módulo (cambiarla recarga la página).
 */
import type { CSSProperties } from "react";
import { activeDeco } from "@/lib/season";
import type { Deco } from "@/lib/season";

export type HatName = "santa-hat" | "witch-hat";

const HATS: Record<Deco, HatName | null> = { xmas: "santa-hat", halloween: "witch-hat", normal: null };

/** El PNG del gorro de esta carga (`clawd/<nombre>.png`), o `null` sin gorro. */
export const HAT_NAME: HatName | null = HATS[activeDeco()];

const HAT_URL = HAT_NAME ? `${import.meta.env.BASE_URL}clawd/${HAT_NAME}.png` : undefined;

export const SANTA_HAT_SRC: string | undefined = HAT_URL;

export const SANTA_HAT_STYLE: CSSProperties | undefined = HAT_URL
  ? {
      backgroundImage: `url(${HAT_URL})`,
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundSize: "contain",
      imageRendering: "pixelated",
    }
  : undefined;
