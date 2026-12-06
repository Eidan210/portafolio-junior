/**
 * Easter egg del Salvaje Oeste (escribe «arthur»): sombrero de vaquero para Clawd y el carnet, y toda la página
 * se tiñe de polvo y cuero (`html[data-egg="western"]`, ver `@/styles/western.css`).
 *
 * Aquí viven el estado (un mini store externo: lo leen varios componentes sin Provider) y el sombrero en pixel-art,
 * que se dibuja una sola vez como SVG: en una cuadrícula de 32×32 celdas sobre el mismo lienzo de 512 px de los PNG
 * de Clawd (celda = 16 px), así que cae justo sobre su cabeza, como el gorro de Navidad (`@/buddy/santa-hat`).
 */
import { useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { pathsByColor } from "./pixel-svg.ts";

let on = false;
const listeners = new Set<() => void>();

export const isWestern = (): boolean => on;

export function setWestern(value: boolean): void {
  if (value === on) return;
  on = value;
  if (typeof document !== "undefined") {
    if (value) document.documentElement.dataset.egg = "western";
    else delete document.documentElement.dataset.egg;
  }
  listeners.forEach((l) => l());
}

export function useWestern(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    isWestern,
    () => false,
  );
}

export const COWBOY_PALETTE: Record<string, string> = {
  F: "#6e5539", // fieltro curtido
  f: "#4a3826", // sombra y bajo del ala
  h: "#8c7050", // luz en el borde
  K: "#261c14", // cinta de cuero oscura
};

/**
 * El sombrero de Arthur Morgan: fieltro marrón desgastado, copa alta con la hendidura marcada en el centro, cinta de
 * cuero negra y un ala ancha que se curva hacia arriba en las puntas. Se dibuja mitad izquierda y se refleja.
 * Cuadrícula de 32×32 celdas de 16 px sobre el lienzo de 512 px de Clawd: ocupa las filas 2–11 (y 32–192).
 */
const HALF: readonly string[] = [
  "............hhhf",
  "...........hhhhf",
  "...........hhhhf",
  "..........hFFFff",
  ".........hFFfFff",
  ".........FFFFFFf",
  ".........hFFFFFf",
  ".hf......KKKKKKK",
  "..hFFFFFFFFFFFFF",
  "...fffffffffffff",
];
const mirror = (half: string) => half + [...half].reverse().join("");
const BLANK = "................................";

export const COWBOY_GRID: readonly string[] = [
  ...Array<string>(2).fill(BLANK),
  ...HALF.map(mirror),
  ...Array<string>(20).fill(BLANK),
];

/** Los mismos píxeles como `<svg>`: entero (32×32) o recortado a las filas del sombrero (`crop`), para usarlo suelto. */
export function cowboySvg(crop = false): string {
  const paths = pathsByColor(COWBOY_GRID.map((r) => [...r]), COWBOY_PALETTE);
  const body = paths.map((p) => `<path fill="${p.fill}" d="${p.d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop ? "0 2 32 10" : "0 0 32 32"}" shape-rendering="crispEdges">${body}</svg>`;
}

/** Fondo para el `<img>` de Clawd (detrás del dibujo, como el gorro de Navidad). */
export function cowboyHatStyle(): CSSProperties {
  return {
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(cowboySvg())}")`,
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundSize: "contain",
    imageRendering: "pixelated",
  };
}

let cached: CSSProperties | undefined;

/**
 * Estilo del sombrero que lleva Clawd ahora: el de vaquero con el easter egg activo; si no, el de Navidad (solo en
 * temporada) que se le pasa en `season`.
 */
export function useHatStyle(season: CSSProperties | undefined): CSSProperties | undefined {
  const western = useWestern();
  if (!western) return season;
  return (cached ??= cowboyHatStyle());
}
