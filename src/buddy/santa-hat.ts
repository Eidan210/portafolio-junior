/**
 * Gorro de Navidad de Buddy: `public/clawd/santa-hat.png` va como fondo del propio `<img>` de Clawd. Un fondo
 * queda detrás del dibujo, así que los efectos de cada pose (Z, corazones, !) se pintan encima y ninguna pose
 * pierde el gorro. La animación de entrada lo usa igual (`behind` en `PixelAssemble`). Los PNG de Clawd no se tocan.
 *
 * Solo existe en temporada (`isChristmasSeason`: noviembre y diciembre, hora local). Fuera de ella `SANTA_HAT_SRC`
 * y `SANTA_HAT_STYLE` valen `undefined`, así que ningún consumidor lo precarga ni lo pinta. `XMAS` se evalúa una
 * sola vez, al cargar el módulo.
 */
import type { CSSProperties } from "react";
import { isChristmasSeason } from "@/lib/season";

export const XMAS = isChristmasSeason();

const HAT_URL = `${import.meta.env.BASE_URL}clawd/santa-hat.png`;

export const SANTA_HAT_SRC: string | undefined = XMAS ? HAT_URL : undefined;

export const SANTA_HAT_STYLE: CSSProperties | undefined = XMAS
  ? {
      backgroundImage: `url(${HAT_URL})`,
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundSize: "contain",
      imageRendering: "pixelated",
    }
  : undefined;
