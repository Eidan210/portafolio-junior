/**
 * Decoración navideña de cada tarjeta de «Proyectos»: un detalle distinto por proyecto (nieve, luces, acebo, lazo…),
 * en pixel-art como cuadrículas de letras (`.` es transparente; las letras salen de `DECO_PALETTE`).
 *
 * Hay dos formas: `strip` es una franja que se repite a lo ancho del borde superior de la tarjeta (un `<pattern>` SVG)
 * y `piece` es una pieza suelta en una esquina. Todo queda en el borde superior y en las esquinas, nunca sobre el texto
 * ni sobre los botones. `XmasCardDecor` las dibuja (solo en temporada) y `@/styles/xmas.css` las coloca y las anima.
 */
import { buildPine } from "../lib/pixel-pine.ts";
import { PINE_PALETTE } from "../lib/pixel-pine.ts";

export const DECO_PALETTE: Record<string, string> = {
  ...PINE_PALETTE,
  S: "#cfd9e6", // sombra de la nieve
  Q: "#eaf3ff", // destello de la nieve
  K: "#55524b", // cable de las luces
  N: "#7bb368", // bombilla verde
  Y: "#e8c25a", // estrella dorada
  y: "#b08a2e",
  d: "#e04a4a", // brillo del rojo
  e: "#e2ded4", // sombra del blanco
};

export type DecoKind = "snowcap" | "lights" | "holly" | "bow" | "cane" | "branch" | "stars" | "icicles" | "hat" | "pine" | "ornaments" | "flakes" | "gift" | "bell";

export type DecoLayer = { grid: readonly string[]; /** Clase extra, p. ej. para desfasar un parpadeo. */ cls?: string };
export type Deco = { mode: "strip" | "piece"; layers: readonly DecoLayer[] };

export const rows = (...r: string[]) => r;

export function canvas(w: number, h: number): string[][] {
  return Array.from({ length: h }, () => Array<string>(w).fill("."));
}

export function put(c: string[][], x: number, y: number, sprite: readonly string[]) {
  sprite.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch !== "." && c[y + dy]?.[x + dx] !== undefined) c[y + dy]![x + dx] = ch;
    });
  });
}

export const join = (c: string[][]) => c.map((r) => r.join(""));

/** Adorno de 4×4 celdas con su tapa gris: `base` y `dark` son letras de la paleta. */
const bauble = (base: string, dark: string) => rows(".ss.", `${base}W${base}${dark}`, `${base}${base}${base}${dark}`, `.${dark}${dark}.`);

/** Tres adornos apoyados sobre una línea de nieve, en el borde de la tarjeta (30×5). */
function ornamentsTile(): string[] {
  const c = canvas(30, 5);
  put(c, 2, 0, bauble("R", "r"));
  put(c, 12, 0, bauble("A", "a"));
  put(c, 22, 0, bauble("B", "b"));
  c[4] = Array<string>(30).fill("W");
  return join(c);
}

/** Copos de nieve de dos tamaños (14×8). */
function flakes(): string[] {
  const c = canvas(14, 8);
  put(c, 0, 2, rows("..W..", "W.W.W", ".WWW.", "W.W.W", "..W.."));
  put(c, 8, 0, rows("..B..", "B.B.B", ".BBB.", "B.B.B", "..B.."));
  put(c, 11, 6, rows(".W.", "WWW"));
  return join(c);
}

const SNOW_COLS = 40;
const SNOW_ROWS = 10;

/** Montones de nieve (filas 2–7: cuerpo con sombra abajo) y goterones que cuelgan (filas 8–9). Perfil fijo, sin azar. */
function snowDrifts(): string[] {
  const c = canvas(SNOW_COLS, SNOW_ROWS);
  const heights = [3, 4, 5, 5, 4, 3, 3, 4, 5, 6, 5, 4, 3, 3, 4, 4, 5, 5, 4, 3, 3, 3, 4, 5, 6, 5, 4, 3, 3, 4, 5, 5, 4, 4, 3, 3, 4, 5, 4, 3];
  heights.forEach((h, x) => {
    for (let y = 8 - h; y < 8; y++) c[y]![x] = y === 7 ? "S" : "W";
  });
  // Goterones: dos celdas de ancho arriba y una abajo, con la punta en sombra.
  for (const [x, len] of [[3, 2], [11, 1], [20, 2], [27, 1], [34, 2]] as const) {
    c[8]![x] = "W";
    c[8]![x + 1] = "W";
    if (len === 2) c[9]![x] = "S";
  }
  return join(c);
}

/** Destellos en cruz sobre los montones; dos tandas que titilan a destiempo (misma retícula que la nieve). */
function snowSparkles(set: 0 | 1): string[] {
  const c = canvas(SNOW_COLS, SNOW_ROWS);
  const spots = set === 0 ? [6, 21, 36] : [14, 29];
  const cross = rows(".Q.", "QQQ", ".Q.");
  spots.forEach((x) => put(c, x, 0, cross));
  return join(c);
}

const ICE_COLS = 24;
const ICE_ROWS = 8;

/**
 * Cornisa de nieve (filas 0–3, montones de alto irregular con sombra debajo) y carámbanos que cuelgan de ella
 * (filas 4–7): grandes, medianos y pequeños, con la luz a la izquierda y la punta en azul oscuro. Perfil fijo.
 */
function iciclesTile(): string[] {
  const c = canvas(ICE_COLS, ICE_ROWS);
  const heights = [1, 2, 3, 3, 4, 3, 2, 2, 2, 3, 4, 4, 3, 3, 2, 1, 2, 3, 4, 4, 3, 2, 2, 1];
  heights.forEach((h, x) => {
    for (let y = 4 - h; y < 4; y++) c[y]![x] = y === 3 ? "S" : "W";
  });
  const big = rows("WWB", "QBb", ".B.", ".b.");
  const mid = rows("WB", "QB", ".b");
  const small = rows("B", "b");
  for (const [x, sprite] of [[1, big], [6, small], [9, mid], [13, big], [18, small], [20, mid]] as const) put(c, x, 4, sprite);
  return join(c);
}

/**
 * Brillos blancos sobre los carámbanos, en dos tandas que titilan a destiempo. Sin cruces sobre la nieve: al
 * desvanecerse fuera de ella se veían como motas grises.
 */
function icicleGlints(set: 0 | 1): string[] {
  const c = canvas(ICE_COLS, ICE_ROWS);
  const spots: readonly (readonly [number, number])[] = set === 0 ? [[14, 6], [21, 5], [6, 4]] : [[2, 6], [10, 5], [18, 4]];
  for (const [x, y] of spots) c[y]![x] = "W";
  return join(c);
}

export const DECOS: Record<DecoKind, Deco> = {
  // Nieve acumulada sobre el borde: montones irregulares, goterones que cuelgan y destellos que titilan (40×10).
  snowcap: {
    mode: "strip",
    layers: [
      { grid: snowDrifts() },
      { grid: snowSparkles(0), cls: "xmas-deco-a" },
      { grid: snowSparkles(1), cls: "xmas-deco-b" },
    ],
  },
  // Cable con bombillas en dos tandas que parpadean a destiempo (16×4).
  lights: {
    mode: "strip",
    layers: [
      { grid: rows("KKKKKKKKKKKKKKKK", "...K.......K....", "..RR......BB....", "..RR......BB...."), cls: "xmas-deco-a" },
      { grid: rows("................", "......K.......K.", "......AA......NN", "......AA......NN"), cls: "xmas-deco-b" },
    ],
  },
  holly: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          ".gg........gg.",
          "gGGg......gGGg",
          "GGGGg....gGGGG",
          ".GGGGDRRDGGGG.",
          "..GGGRRRRGGG..",
          "...DDRrRrDD...",
          ".....RrRr.....",
        ),
      },
    ],
  },
  bow: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          "..RRRR..RRRR..",
          ".RRRRRRRRRRRR.",
          "RRRRrRRRRrRRRR",
          "RRRrrRRRRrrRRR",
          "RRRRRRrrRRRRRR",
          ".RRRRrRRrRRRR.",
          "..RRR.rr.RRR..",
          "....RR..RR....",
          "...RR....RR...",
        ),
      },
    ],
  },
  cane: {
    mode: "piece",
    layers: [
      {
        grid: rows("..RRR", ".R..R", ".R..R", ".RW..", ".WR..", ".RW..", ".WR..", ".RW..", ".WR..", ".RW..", ".WR..", ".RW.."),
      },
    ],
  },
  // Rama de pino con nieve y una piña (24×6).
  branch: {
    mode: "strip",
    layers: [
      {
        grid: rows(
          ".W.G.g.W.g.G.g.W.g.G.W.G",
          "gGgGGgGGgGGGgGGgGGgGGgGG",
          "DGDDGDDGDDGDDGDDGDDGDDGD",
          ".G..G..G..G..G..G..G..G.",
          "..........aAa...........",
          "...........a............",
        ),
      },
    ],
  },
  // Estrellas doradas sobre un cable que reposa en el borde de la tarjeta (18×7).
  stars: {
    mode: "strip",
    layers: [
      {
        grid: rows(
          "....Y.............",
          "...YYY.......Y....",
          "..YYYYY.....YYY...",
          "...YYY.......Y....",
          "...Y.Y.......K....",
          "....K........K....",
          "KKKKKKKKKKKKKKKKKK",
        ),
      },
    ],
  },
  // Una cornisa de nieve con carámbanos de varios largos que brillan a ratos (24×8).
  icicles: {
    mode: "strip",
    layers: [
      { grid: iciclesTile() },
      { grid: icicleGlints(0), cls: "xmas-deco-a" },
      { grid: icicleGlints(1), cls: "xmas-deco-b" },
    ],
  },
  // El gorro de Buddy, en la esquina.
  hat: {
    mode: "piece",
    layers: [{ grid: rows("..........WW", ".......RRrWW", "......dRRrr.", "...RdRRRrrr.", ".RdRRRRrrrr.", "WeWWeWWeWWeW") }],
  },
  // Un pinito nevado que se apoya en el borde.
  pine: {
    mode: "piece",
    layers: [{ grid: buildPine([2, 3, 3], 2, [[3, 4, "R"], [2, 6, "A"], [4, 6, "B"]]).map((r) => r.join("")) }],
  },
  ornaments: { mode: "strip", layers: [{ grid: ornamentsTile() }] },
  flakes: { mode: "piece", layers: [{ grid: flakes() }] },
  gift: {
    mode: "piece",
    layers: [{ grid: rows("..WWW..", ".WW.WW.", "RRRWRRR", "RRRWRRR", "rrrWrrr", "rrrWrrr", "rrrrrrr") }],
  },
  // Una campana dorada con su lazo rojo, que se mece colgada del borde.
  bell: {
    mode: "piece",
    layers: [{ grid: rows(".RR.RR.", "..RdR..", "...Y...", "..YYy..", ".YYYYy.", ".YYYYy.", "YYYYYyy", "...y...") }],
  },
};

/** Una decoración distinta por proyecto, según su tema. Un proyecto nuevo (sin entrada) toma una por su posición. */
export const DECO_FOR: Record<string, DecoKind> = {
  campuscontrol: "snowcap",
  preseleccion: "lights",
  "campus-libreria": "holly",
  mym: "bow",
  cafeteria: "cane",
  "frescura-total-proyecto-java": "branch",
  examenes: "stars",
  carrera: "icicles",
  videojuegos: "hat",
  "taller-java": "pine",
  "libreria-jdbc-mvc": "ornaments",
  campustech: "flakes",
  "campustech-hub": "bell",
  gastos: "gift",
};

export const DECO_KINDS = Object.keys(DECOS) as DecoKind[];

/**
 * Lado (px) de cada celda. Por defecto, 5 px en las piezas sueltas y 4 px en las franjas (el de «Sobre mí»). Las franjas
 * que se apoyan sobre el borde (nieve, rama, estrellas, adornos) también suben a 5 px para que se noten; las que cuelgan
 * hacia dentro de la tarjeta (luces, carámbanos) se quedan en 4 para no tapar más contenido. El bastón y el pino, ya
 * altos, también en 4 para no invadir la fila de arriba; el gorro, en 6.
 */
const CELL_OVERRIDE: Partial<Record<DecoKind, number>> = {
  hat: 6,
  cane: 4,
  pine: 4,
  snowcap: 5,
  branch: 5,
  stars: 5,
  ornaments: 5,
};

export function cellFor(kind: DecoKind): number {
  return CELL_OVERRIDE[kind] ?? (DECOS[kind].mode === "piece" ? 5 : 4);
}

export function decoFor(id: string, index: number): DecoKind {
  return DECO_FOR[id] ?? DECO_KINDS[index % DECO_KINDS.length]!;
}

/**
 * Adorno de cada tecnología del Stack: se turnan siete en orden, así dos tarjetas vecinas (al lado o encima, con 2, 3
 * o 4 columnas) nunca llevan el mismo. «snow-holly» y «snow-bauble» son la nieve de `.xmas-snowlip` con acebo o con
 * una bola colgada; el resto son franjas de `DECOS`, más pequeñas (`STACK_CELL`) para que quepan en estas tarjetas.
 * Todas se quedan en el borde superior, sin pisar la etiqueta de categoría de la esquina derecha.
 */
export type StackDeco = "snow-holly" | "snow-bauble" | Extract<DecoKind, "lights" | "ornaments" | "branch" | "stars" | "icicles">;

export const STACK_DECOS: readonly StackDeco[] = ["snow-holly", "lights", "ornaments", "branch", "snow-bauble", "stars", "icicles"];

/** Lado (px) de cada celda en las franjas del Stack. */
export const STACK_CELL = 3;

export function stackDecoFor(index: number): StackDeco {
  return STACK_DECOS[index % STACK_DECOS.length]!;
}
