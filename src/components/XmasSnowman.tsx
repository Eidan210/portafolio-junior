/**
 * Muñeco de nieve pixel-art, abajo a la izquierda de Contacto. Solo existe en noviembre y diciembre
 * (`isChristmasSeason`). SVG en línea, como el árbol, para que la regla de movimiento reducido lo alcance:
 * lo único que se mueve es un balanceo mínimo sobre su base (`transform`). Estilos en `@/styles/xmas.css`.
 */
import { pathsByColor } from "@/lib/pixel-svg";
import { isChristmasSeason } from "@/lib/season";

const PAL: Record<string, string> = {
  W: "#faf9f5", // nieve
  S: "#cfd9e6", // sombra de la nieve
  K: "#262522", // carbón y sombrero
  R: "#c62828", // bufanda
  r: "#8e1b1b",
  O: "#e08a3c", // zanahoria
  B: "#7d5a3c", // brazos de rama
};

const ROWS = [
  "....KKKKK....",
  "....KKKKK....",
  "....rrrrr....",
  "..KKKKKKKKK..",
  "....WWWWW....",
  "...WWWWWWW...",
  "...WKWWWKW...",
  "...WWWOOOOO..",
  "...WWKKKWW...",
  "....WWWWS....",
  "..RRRRRRRRR..",
  "B.WWWRrWWSW.B",
  ".BWWWWKWWWSWB",
  "..WWWWWWWWSW.",
  "..WWWWKWWWWS.",
  "..WWWWWWWWWS.",
  ".WWWWWWWWWWWS",
  ".WWWWWKWWWWWS",
  ".WWWWWWWWWWWS",
  "..WWWWWWWWWS.",
  "WWWWWWWWWWWWW",
  "SSSSSSSSSSSSS",
] as const;

const GRID = ROWS.map((row) => [...row]);
// Todo menos el suelo (las dos últimas filas) se balancea; el suelo queda fijo.
const BODY = pathsByColor(GRID.map((row, y) => (y < 20 ? row : row.map(() => "."))), PAL);
const GROUND = pathsByColor(GRID.map((row, y) => (y >= 20 ? row : row.map(() => "."))), PAL);

export function XmasSnowman({ className = "" }: { className?: string }) {
  if (!isChristmasSeason()) return null;
  return (
    <svg className={`xmas-snowman ${className}`} viewBox={`0 0 13 ${ROWS.length}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <g className="xmas-snowman-body">
        {BODY.map((p) => (
          <path key={p.fill} fill={p.fill} d={p.d} />
        ))}
      </g>
      {GROUND.map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  );
}
