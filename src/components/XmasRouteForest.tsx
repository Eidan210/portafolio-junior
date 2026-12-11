/**
 * La ruta de Clawd entera, nevada: un banco de nieve blanco la acompaña de principio a fin y, en cada cruce entre
 * secciones, crece un bosque de pinos con adornos colgados. En escritorio ancho. Se dibuja dentro del SVG de la ruta
 * (`RouteBuddy`), con las mismas coordenadas, así que se rehace solo al cambiar el tamaño de la página. Los pinos se
 * apoyan en la ruta sin girar; los adornos cuelgan de ella. Sin la ruta (móvil, tablet o movimiento reducido) la vía
 * de abajo se pinta nevada con CSS.
 *
 * Solo existe en noviembre y diciembre (`isChristmasSeason`). Los estilos están en `@/styles/xmas.css`.
 */
import { buildBauble, buildPine, PINE_PALETTE } from "@/lib/pixel-pine";
import type { PineDeco } from "@/lib/pixel-pine";
import { pathsByColor } from "@/lib/pixel-svg";
import { isChristmasSeason } from "@/lib/season";
import type { Route } from "@/buddy/route-geometry";

/** Lado (px) de cada celda del pixel-art: el mismo que la franja plana (4 px). */
const CELL = 4;
/** Separación de los pinos a lo largo de la ruta (px). */
const STEP = 46;

function sprite(tiers: readonly number[], trunk: number, deco: readonly PineDeco[] = []) {
  const grid = buildPine(tiers, trunk, deco);
  return { rows: grid.length, cols: grid[0]?.length ?? 0, paths: pathsByColor(grid, PINE_PALETTE) };
}

// Alturas hasta 10 filas (40 px): caben en el hueco de 96 px entre secciones sin tocar el contenido.
const TREES = [
  sprite([2, 3, 3], 2, [[3, 4, "R"], [2, 6, "A"]]),
  sprite([2, 3], 1, [[2, 3, "R"]]),
  sprite([2, 2], 1),
  sprite([2, 3, 2], 2, [[3, 5, "B"], [2, 4, "R"]]),
  sprite([2, 2], 1),
  sprite([2, 3], 1),
];

const bauble = (base: string, dark: string, cord: number) => ({ cord, paths: pathsByColor(buildBauble(base, dark), PINE_PALETTE) });
const BAUBLES = [bauble("R", "r", 14), bauble("A", "a", 22), bauble("B", "b", 10)];

type Spot = { x: number; y: number };

/** Puntos de un tramo de la ruta (`[from, to]` en px recorridos), muestreados cada `step` px. */
function rangePoints(route: Route, [from, to]: readonly [number, number], step: number): { all: Spot[]; spaced: Spot[] } {
  const all: Spot[] = [];
  const spaced: Spot[] = [];
  let lastLen = -Infinity;
  let seen = 0;
  for (let i = 0; i < route.len.length; i++) {
    const l = route.len[i]!;
    if (l < from || l > to) continue;
    const p = { x: route.x[i]!, y: route.y[i]! };
    if (seen++ % 2 === 0) all.push(p); // el banco de nieve usa 1 de cada 2 puntos (cada ~8 px)
    if (l - lastLen >= step) {
      spaced.push(p);
      lastLen = l;
    }
  }
  return { all, spaced };
}

export function XmasRouteForest({ route }: { route: Route }) {
  if (!isChristmasSeason()) return null;
  const total = route.len[route.len.length - 1] ?? 0;
  const { all } = rangePoints(route, [0, total], Infinity);
  if (all.length < 2) return null;
  const bank = `M${all.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`;
  // Un bosque por cruce: se dejan libres los extremos (junto a las paradas) y los adornos cuelgan del último tercio.
  const forests = route.crossings.map((range) => rangePoints(route, range, STEP).spaced);
  const trees = forests.flatMap((spaced) => spaced.slice(1, -1));
  const hangAt = forests.flatMap((spaced) => (spaced.length < 4 ? [] : [0.6, 0.76, 0.9].map((u) => spaced[Math.floor(u * (spaced.length - 1))])));

  return (
    <g className="xmas-route-forest" aria-hidden="true" pointerEvents="none">
      <path d={bank} fill="none" stroke="#cfd9e6" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2.5)" />
      <path d={bank} fill="none" stroke="#faf9f5" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      {trees.map((p, i) => {
        const t = TREES[i % TREES.length]!;
        return (
          <g key={i} transform={`translate(${(p.x - (t.cols * CELL) / 2).toFixed(1)} ${(p.y - t.rows * CELL + 2).toFixed(1)}) scale(${CELL})`} shapeRendering="crispEdges">
            {t.paths.map((path) => (
              <path key={path.fill} fill={path.fill} d={path.d} />
            ))}
          </g>
        );
      })}
      {hangAt.map((p, i) => {
        const b = BAUBLES[i % BAUBLES.length]!;
        if (!p) return null;
        // El grupo exterior coloca (atributo `transform`); el interior se mece con CSS sin pisar esa posición.
        return (
          <g key={i} transform={`translate(${p.x.toFixed(1)} ${(p.y + 3).toFixed(1)})`}>
            <g className="xmas-route-bauble" style={{ animationDelay: `-${(i % 3) * 0.9}s` }} shapeRendering="crispEdges">
              <rect x={-1} y={0} width={2} height={b.cord} fill="#b0aea5" />
              <g transform={`translate(${-2 * CELL} ${b.cord}) scale(${CELL})`}>
                {b.paths.map((path) => (
                  <path key={path.fill} fill={path.fill} d={path.d} />
                ))}
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}
