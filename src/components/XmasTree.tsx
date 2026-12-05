/**
 * Árbol de Navidad pixel-art, de fondo en la sección Proyectos. Solo existe en noviembre y diciembre (`isChristmasSeason`).
 * Es un SVG en línea —no una imagen de fondo— para que la regla de movimiento reducido de globals.css lo alcance:
 * cuatro grupos de luces parpadean desfasados (una cadena de colores), la estrella late con su halo, el árbol se
 * balancea apenas y unos copos caen por delante. Todo es `transform` u `opacity`, sin filtros (salvo el desenfoque
 * estático de la versión de fondo, ver `backdrop`). Los estilos están en `@/styles/xmas.css`.
 *
 * La silueta se construye por filas (`TIERS`): cada piso es un triángulo escalonado con falda sombreada, y los tonos
 * (claro, medio, oscuro) salen de la posición en la fila para dar volumen. Las luces son celdas sueltas en puntos fijos.
 */
import { useId } from "react";
import { pathsByColor } from "@/lib/pixel-svg";
import { isChristmasSeason } from "@/lib/season";

const W = 23;
const H = 30;
const C = 11; // columna central

/** Paleta: la del gorro, el acebo y la estrella, más cuatro luces vivas. */
const PAL: Record<string, string> = {
  g: "#a9bd8b", // pino claro
  G: "#788c5d", // pino medio
  D: "#4f6035", // pino oscuro y faldas
  W: "#faf9f5", // nieve
  S: "#cfd9e6", // sombra de la nieve
  A: "#e8b873", // estrella
  a: "#d4a27f", // estrella, sombra
  T: "#a87a55", // tronco
  t: "#7d5a3c", // tronco, sombra
  R: "#c62828", // rojo (adornos y regalo)
  r: "#8e1b1b",
  B: "#6f9cc4", // azul (regalo)
  b: "#4f7aa0",
};

/** Los cuatro grupos de luces: cada letra es un grupo con su color y su fase de parpadeo. */
const LIGHTS: Record<string, string> = { a: "#ff8a7a", b: "#ffd27a", c: "#9cc0e4", d: "#faf9f5" };

/** [fila superior, filas, semiancho de la primera fila]: cada fila crece un píxel por lado. */
const TIERS: readonly (readonly [number, number, number])[] = [
  [5, 6, 1],
  [11, 6, 3],
  [17, 7, 4],
];

/** Luces: [x, y, grupo]. Siempre dentro del cuerpo de su piso. */
const LIGHT_CELLS: readonly (readonly [number, number, string])[] = [
  [10, 7, "a"], [12, 8, "b"], [9, 9, "c"], [13, 9, "d"],
  [9, 12, "c"], [13, 13, "a"], [8, 13, "d"], [11, 14, "b"], [15, 14, "c"], [6, 14, "a"], [9, 15, "d"], [14, 15, "b"],
  [10, 18, "a"], [7, 19, "c"], [14, 19, "d"], [11, 20, "b"], [5, 20, "a"], [17, 20, "c"], [8, 21, "d"], [14, 21, "a"],
  [6, 22, "b"], [11, 22, "c"], [17, 22, "a"], [3, 22, "d"], [19, 22, "b"],
];

/** Adornos fijos: [x, y, color]. */
const BAUBLES: readonly (readonly [number, number, string])[] = [
  [11, 8, "R"], [11, 9, "r"], [8, 12, "R"], [13, 11, "B"], [14, 12, "b"], [11, 17, "R"], [11, 16, "r"],
  [9, 19, "B"], [9, 20, "b"], [13, 22, "R"], [15, 18, "B"], [8, 22, "r"],
];

/** Copos que caen por delante del árbol: [x, retardo, duración en segundos, deriva horizontal]. Se desvanecen al llegar abajo. */
const FLAKES: readonly (readonly [number, number, number, number])[] = [
  [-2, 0, 7.5, 2], [1, 2.4, 9, -2], [4, 5.1, 8, 3], [7, 1.2, 10, -3], [10, 3.8, 7, 2], [13, 6.2, 9.5, -2],
  [16, 0.7, 8.5, 3], [19, 4.4, 7.8, -3], [22, 2.9, 9.2, 2], [24, 5.6, 8.2, -2], [-1, 6.8, 10.5, 3], [11, 7.4, 8.8, -3],
];

const STAR = ["..A..", ".AAA.", "AAAAA", ".AAA.", ".A.A."];
const STAR_SHADE = new Set(["1,3", "3,3", "1,4", "3,4"]);

const GIFT_RED = ["WWW", "RWR", "RWR", "rWr"];
const GIFT_BLUE = ["..AA..", "BBAABB", "BBAABB", "bbAAbb", "bbAAbb"];

function buildGrid() {
  const grid: string[][] = Array.from({ length: H }, () => Array<string>(W).fill("."));
  const set = (x: number, y: number, ch: string) => {
    if (x >= 0 && x < W && y >= 0 && y < H && grid[y]) grid[y][x] = ch;
  };

  STAR.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch !== ".") set(C - 2 + dx, dy, STAR_SHADE.has(`${dx},${dy}`) ? "a" : "A");
    });
  });

  for (const [top, rows, w0] of TIERS) {
    for (let r = 0; r < rows; r++) {
      const half = w0 + r;
      const last = r === rows - 1;
      for (let x = C - half; x <= C + half; x++) {
        const dx = x - C;
        let ch = dx <= -half * 0.35 ? "g" : dx >= half * 0.45 ? "D" : "G";
        if (last) ch = dx < -half * 0.6 ? "G" : "D"; // falda: sombra bajo el piso
        set(x, top + r, ch);
      }
      // Nieve: en la punta del piso, sobre los extremos de las filas alternas (ramas cargadas) y a lo ancho de la falda.
      if (r === 0) {
        set(C, top, "W");
        set(C - 1, top, "W");
      }
      if (r % 2 === 1 || last) {
        set(C - half, top + r, "W");
        set(C + half, top + r, "W");
      }
      if (r === 1 || last) {
        set(C - half + 1, top + r, "W");
        set(C + half - 1, top + r, "W");
      }
      if (last) {
        // Montoncitos que cuelgan de la falda.
        for (const dx of [-half + 2, -2, 3, half - 3]) set(C + dx, top + r + 1, dx % 2 === 0 ? "W" : "S");
      }
    }
  }

  for (const [x, y, ch] of BAUBLES) set(x, y, ch);

  // Tronco y suelo nevado.
  for (let y = 24; y <= 26; y++) for (const x of [C - 1, C, C + 1]) set(x, y, x === C + 1 ? "t" : "T");
  for (let x = 1; x <= 21; x++) {
    set(x, 27, "W");
    if (x >= 2 && x <= 20) set(x, 28, "S");
  }
  GIFT_RED.forEach((row, dy) => [...row].forEach((ch, dx) => set(1 + dx, 24 + dy, ch)));
  GIFT_BLUE.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== "." && set(16 + dx, 23 + dy, ch)));

  return grid;
}

const BODY = pathsByColor(buildGrid().map((row, y) => (y >= 5 && y <= 24 ? row : row.map(() => "."))), PAL);
const BASE = pathsByColor(buildGrid().map((row, y) => (y >= 25 ? row : row.map(() => "."))), PAL);
const STAR_PATHS = pathsByColor(
  buildGrid().map((row, y) => (y <= 4 ? row : row.map(() => "."))),
  PAL,
);
const LIGHT_PATHS = Object.keys(LIGHTS).map((group) => ({
  group,
  fill: LIGHTS[group],
  d: LIGHT_CELLS.filter(([, , g]) => g === group)
    .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
    .join(""),
}));

/**
 * `backdrop`: versión de fondo, grande y difuminada (la de Contacto). Se desenfoca con un `filter` estático, así que
 * no lleva copos y su CSS apaga todas las animaciones internas: animar algo dentro de un elemento con filtro obligaría
 * a repintar el desenfoque en cada fotograma.
 */
export function XmasTree({ className = "", backdrop = false }: { className?: string; backdrop?: boolean }) {
  // Un id propio por instancia: con dos árboles en la página, un id fijo del degradado quedaría duplicado.
  const glow = `xmas-tree-glow-${useId().replace(/\W/g, "")}`;
  if (!isChristmasSeason()) return null;
  // Pura decoración: sin texto ni función, así que se oculta a los lectores de pantalla.
  return (
    <svg className={`xmas-tree${backdrop ? " xmas-tree-backdrop" : ""} ${className}`} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {/* Resplandor de la estrella: un degradado radial que se desvanece, no un disco plano. */}
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#e8b873" stopOpacity="0.55" />
          <stop offset="1" stopColor="#e8b873" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="xmas-tree-body">
        <circle className="xmas-tree-halo" cx={C + 0.5} cy={2.5} r={5.4} fill={`url(#${glow})`} />
        {BODY.map((p) => (
          <path key={p.fill} fill={p.fill} d={p.d} />
        ))}
        <g className="xmas-tree-star">
          {STAR_PATHS.map((p) => (
            <path key={p.fill} fill={p.fill} d={p.d} />
          ))}
        </g>
        {LIGHT_PATHS.map((l) => (
          <path key={l.group} className={`xmas-light l-${l.group}`} fill={l.fill} d={l.d} />
        ))}
      </g>
      {BASE.map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
      {!backdrop &&
        FLAKES.map(([x, delay, dur, drift], i) => (
        <rect
          key={i}
          className="xmas-flake"
          x={x}
          y={-3}
          width={1}
          height={1}
          style={{ animationDelay: `-${delay}s`, animationDuration: `${dur}s`, ["--drift" as string]: `${drift}px` }}
        />
        ))}
    </svg>
  );
}
