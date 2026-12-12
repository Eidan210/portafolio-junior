/**
 * Detalle de temporada de una tarjeta (Proyectos, Stack, Sobre mí): uno distinto por proyecto, del tema de esta carga.
 * Navidad pone nieve, luces, acebo, un lazo… (`@/data/xmas-deco`); Halloween y Normal, sus piezas equivalentes, con las
 * mismas claves y tamaños (`@/data/theme-deco`). Va como hermano de la tarjeta, dentro de su `Reveal`, así que aparece
 * con ella; no se inclina con el ratón y no recibe clics. La posición y los parpadeos están en `@/styles/xmas.css`, bajo
 * `[data-deco]`, iguales para los tres temas.
 */
import { useId } from "react";
import { DECOS, DECO_PALETTE, cellFor, decoFor } from "@/data/xmas-deco";
import type { DecoKind } from "@/data/xmas-deco";
import { HALLOWEEN_DECOS, NORMAL_DECOS } from "@/data/theme-deco";
import type { ThemeDecos } from "@/data/theme-deco";
import { pathsByColor } from "@/lib/pixel-svg";
import { activeDeco } from "@/lib/season";
import type { Deco as Theme } from "@/lib/season";

const SETS: Record<Theme, ThemeDecos> = {
  xmas: { decos: DECOS, palette: DECO_PALETTE },
  halloween: HALLOWEEN_DECOS,
  normal: NORMAL_DECOS,
};

/**
 * `kind` fuerza una decoración concreta (p. ej. el gorro del anuncio); si no, la elige el proyecto. `cell` cambia el
 * lado de cada celda (las tarjetas del Stack, más pequeñas, usan celdas de 3 px).
 */
export function XmasCardDecor({ id, index, kind: forced, cell: cellSize }: { id: string; index: number; kind?: DecoKind; cell?: number }) {
  const uid = useId().replace(/\W/g, "");
  const theme = activeDeco();
  const set = SETS[theme];
  const kind = forced ?? decoFor(id, index);
  const cell = cellSize ?? cellFor(kind);
  const deco = set.decos[kind];

  return (
    <>
      {deco.layers.map((layer, i) => {
        const cols = layer.grid[0]?.length ?? 0;
        const rows = layer.grid.length;
        const paths = pathsByColor(layer.grid.map((r) => [...r]), set.palette);
        const className = `xmas-deco xmas-deco-${kind} ${layer.cls ?? ""}`;
        if (deco.mode === "piece") {
          return (
            <svg key={i} data-theme={theme} className={className} width={cols * cell} height={rows * cell} viewBox={`0 0 ${cols} ${rows}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
              {paths.map((p) => (
                <path key={p.fill} fill={p.fill} d={p.d} />
              ))}
            </svg>
          );
        }
        // Franja: el dibujo se repite a lo ancho (un patrón SVG), sin estirar las celdas.
        const pid = `xd-${uid}-${i}`;
        return (
          <svg key={i} data-theme={theme} className={className} height={rows * cell} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
            <defs>
              <pattern id={pid} width={cols * cell} height={rows * cell} patternUnits="userSpaceOnUse">
                <g transform={`scale(${cell})`}>
                  {paths.map((p) => (
                    <path key={p.fill} fill={p.fill} d={p.d} />
                  ))}
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${pid})`} />
          </svg>
        );
      })}
    </>
  );
}
