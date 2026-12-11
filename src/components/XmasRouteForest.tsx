/**
 * La ruta de Clawd entera, nevada y de fiesta: un banco de nieve la acompaña de principio a fin con una cadena de luces de
 * colores encima; en cada cruce entre secciones hay una calle navideña de Londres (pinos, farolas con corona, cabina,
 * autobús de dos pisos, taxi, guardia real, buzón, regalos, muñeco de nieve) con adornos colgados, y en los tramos de
 * cada sección esperan piezas sueltas junto al camino, del lado de fuera. En escritorio ancho. Se dibuja dentro del SVG de la ruta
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
import { CROSSING_CYCLE, LANE_CYCLE, ROUTE_LIGHTS, ROUTE_PALETTE, ROUTE_PROPS } from "@/data/xmas-route-props";
import type { RouteProp } from "@/data/xmas-route-props";
import type { Route } from "@/buddy/route-geometry";

/** Lado (px) de cada celda del pixel-art: el mismo que la franja plana (4 px). */
const CELL = 4;
/** Separación de los pinos a lo largo de la ruta (px). */
const STEP = 46;
/** Celda de las piezas londinenses (px): más pequeñas que los pinos para que quepan en el hueco entre secciones. */
const PROP_CELL = 3;
/** Hueco entre piezas seguidas de un cruce (px). */
const GAP = 12;
/** Cada cuánto espera una pieza junto a la ruta en el tramo de una sección (px de ruta). */
const LANE_EVERY = 300;
/** Separación de las bombillas de la cadena de luces (px de ruta). */
const LIGHT_EVERY = 26;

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

const PROPS = Object.fromEntries(
  (Object.keys(ROUTE_PROPS) as RouteProp[]).map((k) => {
    const rows = ROUTE_PROPS[k];
    return [k, { rows: rows.length, cols: rows[0]?.length ?? 0, paths: pathsByColor(rows.map((r) => [...r]), ROUTE_PALETTE) }];
  }),
) as Record<RouteProp, { rows: number; cols: number; paths: ReturnType<typeof pathsByColor> }>;

type Spot = { x: number; y: number };
type Placed = { kind: RouteProp | "pine"; tree?: number; x: number; y: number };

/** Índice del primer punto con `len` ≥ `l` (búsqueda binaria: `len` es creciente). */
function indexAt(route: Route, l: number): number {
  let lo = 0;
  let hi = route.len.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (route.len[mid]! < l) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Ancho (px) de una pieza o de un pino. */
const widthOf = (kind: RouteProp | "pine", tree: number) => (kind === "pine" ? TREES[tree % TREES.length]!.cols * CELL : PROPS[kind].cols * PROP_CELL);

/**
 * Una calle por cruce: recorre el cruce dejando libres los extremos (junto a las paradas) y va colocando pinos y piezas
 * londinenses una detrás de otra, cada una apoyada en la ruta y separada de la anterior por su ancho más `GAP`.
 */
function streetFor(route: Route, [from, to]: readonly [number, number], c: number): Placed[] {
  const out: Placed[] = [];
  let l = from + 40;
  let k = c * 5;
  let tree = c * 2;
  while (l < to - 40) {
    const kind = CROSSING_CYCLE[k % CROSSING_CYCLE.length]!;
    const w = widthOf(kind, tree);
    const i = indexAt(route, l + w / 2);
    if (route.len[i]! + w / 2 > to - 40) break;
    out.push({ kind, tree: kind === "pine" ? tree : undefined, x: route.x[i]!, y: route.y[i]! });
    if (kind === "pine") tree++;
    l += w + GAP;
    k++;
  }
  return out;
}

/**
 * Piezas sueltas en el tramo de cada sección (menos el hero), del lado de fuera del carril para no tapar el contenido:
 * un poco más allá de lo que se aparta la ruta (onda, zigzag o saltos), apoyadas a la altura del punto de la ruta.
 */
function laneProps(route: Route): Placed[] {
  const out: Placed[] = [];
  const total = route.len[route.len.length - 1] ?? 0;
  let k = 0;
  route.stations.forEach((st, s) => {
    if (s === 0) return;
    const next = route.crossings.find(([a]) => a > st.len)?.[0] ?? total;
    const from = st.len + 160;
    const to = next - 90;
    if (to - from < 60) return;
    const i0 = indexAt(route, from);
    const i1 = indexAt(route, to);
    let center = 0;
    for (let i = i0; i <= i1; i++) center += route.x[i]!;
    center /= i1 - i0 + 1;
    let dev = 0;
    for (let i = i0; i <= i1; i++) dev = Math.max(dev, Math.abs(route.x[i]! - center));
    const dir = st.side === "right" ? 1 : -1;
    for (let l = from; l <= to; l += LANE_EVERY) {
      const kind = LANE_CYCLE[k++ % LANE_CYCLE.length]!;
      const i = indexAt(route, l);
      out.push({ kind, x: center + dir * (dev + 16 + (PROPS[kind].cols * PROP_CELL) / 2), y: route.y[i]! });
    }
  });
  return out;
}

/** La cadena de luces: una bombilla cada `LIGHT_EVERY` px, cuatro colores en orden, agrupadas por color (4 trazados). */
function lights(route: Route, from: number): { color: string; d: string; halo: string }[] {
  const groups = ROUTE_LIGHTS.map((color) => ({ color, d: [] as string[], halo: [] as string[] }));
  let n = 0;
  const total = route.len[route.len.length - 1] ?? 0;
  for (let l = Math.max(0, from); l <= total; l += LIGHT_EVERY) {
    const i = indexAt(route, l);
    const x = route.x[i]!;
    const y = route.y[i]! - 5;
    const g = groups[n++ % groups.length]!;
    g.d.push(`M${(x - 1.5).toFixed(1)} ${(y + 1).toFixed(1)}h3v4h-3z`);
    g.halo.push(`M${(x - 4.5).toFixed(1)} ${(y + 3).toFixed(1)}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0`);
  }
  return groups.map((g) => ({ color: g.color, d: g.d.join(""), halo: g.halo.join("") }));
}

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
  // Una calle por cruce; los adornos cuelgan del último tercio. En los tramos, piezas sueltas junto al camino.
  const forests = route.crossings.map((range) => rangePoints(route, range, STEP).spaced);
  const street = route.crossings.flatMap((range, c) => streetFor(route, range, c));
  const beside = laneProps(route);
  const hangAt = forests.flatMap((spaced) => (spaced.length < 4 ? [] : [0.6, 0.76, 0.9].map((u) => spaced[Math.floor(u * (spaced.length - 1))])));
  // Las luces empiezan al salir del hero (la escena 3D ya tiene las suyas).
  const bulbs = lights(route, (route.stations[1]?.len ?? 0) - 120);

  return (
    <g className="xmas-route-forest" aria-hidden="true" pointerEvents="none">
      <path d={bank} fill="none" stroke="#cfd9e6" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2.5)" />
      <path d={bank} fill="none" stroke="#faf9f5" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      {/* Cadena de luces: el cable va sobre la nieve y cada bombilla, con su halo, cuelga de él. Fijas, sin parpadeo:
          animarlas obligaría a repintar una capa del alto de la página. */}
      <g className="xmas-route-lights">
        <path d={bank} fill="none" stroke="#3b4a33" strokeWidth={1.2} transform="translate(0 -5)" />
        {bulbs.map((g) => (
          <path key={`h${g.color}`} d={g.halo} fill={g.color} opacity={0.28} />
        ))}
        {bulbs.map((g) => (
          <path key={g.color} d={g.d} fill={g.color} shapeRendering="crispEdges" />
        ))}
      </g>
      {[...street, ...beside].map((p, i) => {
        if (p.kind === "pine") {
          const t = TREES[(p.tree ?? 0) % TREES.length]!;
          return (
            <g key={i} transform={`translate(${(p.x - (t.cols * CELL) / 2).toFixed(1)} ${(p.y - t.rows * CELL + 2).toFixed(1)}) scale(${CELL})`} shapeRendering="crispEdges">
              {t.paths.map((path) => (
                <path key={path.fill} fill={path.fill} d={path.d} />
              ))}
            </g>
          );
        }
        const prop = PROPS[p.kind];
        return (
          <g
            key={i}
            className={`xmas-route-prop xmas-route-${p.kind}`}
            transform={`translate(${(p.x - (prop.cols * PROP_CELL) / 2).toFixed(1)} ${(p.y - prop.rows * PROP_CELL + 3).toFixed(1)}) scale(${PROP_CELL})`}
            shapeRendering="crispEdges"
          >
            {prop.paths.map((path) => (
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
