/**
 * Decoración de cada tarjeta con los otros dos temas, Halloween y Normal: las mismas piezas que la de Navidad
 * (`./xmas-deco.ts`), con las mismas claves, tamaños y anclajes, así que `XmasCardDecor` y `@/styles/xmas.css` las
 * colocan y las animan igual sin saber de qué tema son. Cada clave cambia de dibujo:
 *
 * | Navidad        | Halloween                     | Normal                              |
 * | -------------- | ----------------------------- | ----------------------------------- |
 * | nieve          | hojas secas y calabacitas     | césped con flores y luciérnagas     |
 * | luces          | luces naranjas y moradas      | luces cálidas de la paleta          |
 * | acebo          | calabaza con su cara          | `</>` en terracota                  |
 * | lazo           | murciélago                    | patito de goma (el de depurar)      |
 * | bastón         | escoba                        | lápiz                               |
 * | rama de pino   | rama de otoño con una bellota | rama de hojas con un capullo        |
 * | estrellas      | luna y estrellas              | destellos                           |
 * | carámbanos     | baba verde que gotea          | hiedra que cuelga con flores        |
 * | gorro          | sombrero de bruja             | gorro de lana con pompón            |
 * | pino           | lápida                        | cactus en su maceta                 |
 * | bolas          | tres calabazas                | taza, libros y planta en un estante |
 * | copos          | dos fantasmas                 | destellos                           |
 * | regalo         | caldero con burbujas          | taza de café humeante               |
 * | campana        | farol con su vela             | bombilla de idea                    |
 */
import { canvas, join, put, rows } from "./xmas-deco.ts";
import type { Deco, DecoKind } from "./xmas-deco.ts";

export const HALLOWEEN_PALETTE: Record<string, string> = {
  O: "#e8822d", // calabaza
  o: "#b8561a",
  F: "#ffb347", // brillo de la calabaza y llama
  P: "#8a5cc2", // morado
  p: "#5a3a8a",
  L: "#8fd14f", // baba
  l: "#4f9a2f",
  M: "#d4f59c", // brillo de la baba
  K: "#2b2433", // negro (ojos de las calabazas y los fantasmas)
  k: "#4a3f57",
  Y: "#f2c94c", // luna, ojos, vela
  y: "#c9952a",
  W: "#faf9f5", // fantasma
  e: "#cfc8e2",
  T: "#a9a4b3", // piedra
  s: "#8f8a99",
  S: "#6b6676",
  N: "#7b4a2a", // madera
  n: "#5a3418",
  G: "#5d7a3a", // tallo y hierba
  g: "#7f9c52",
  R: "#c0392b", // hoja roja
};

export const NORMAL_PALETTE: Record<string, string> = {
  G: "#788c5d", // hojas
  g: "#a9bd8b",
  D: "#4f6035",
  W: "#faf9f5",
  C: "#d97757", // terracota de la marca
  c: "#f0b49c",
  r: "#a8553b",
  A: "#d4a27f", // madera clara
  a: "#a87a55",
  B: "#9cc0e4", // cielo
  b: "#6f9cc4",
  Y: "#f2c94c", // amarillo
  y: "#c9952a",
  P: "#e7a1c4", // flor rosa
  p: "#c66f9a",
  O: "#f2a65a", // pico del patito
  K: "#55524b", // cable y tinta
  k: "#2e2c28",
  s: "#b0aea5",
};

/** Cambia letras de una cuadrícula (p. ej. el blanco de la nieve por hojas): `map` dice qué letra pasa a cuál. */
const recolor = (grid: readonly string[], map: Record<string, string>) => grid.map((r) => [...r].map((ch) => map[ch] ?? ch).join(""));

// ---- Franjas que comparten forma con las de Navidad ----

const MOUND = [3, 4, 5, 5, 4, 3, 3, 4, 5, 6, 5, 4, 3, 3, 4, 4, 5, 5, 4, 3, 3, 3, 4, 5, 6, 5, 4, 3, 3, 4, 5, 5, 4, 4, 3, 3, 4, 5, 4, 3];

/** Un montón a lo ancho (40×10, la misma retícula que la nieve): `fill(x, y)` da la letra de cada celda del cuerpo. */
function mound(fill: (x: number, y: number) => string, base: string): string[][] {
  const c = canvas(40, 10);
  MOUND.forEach((h, x) => {
    for (let y = 8 - h; y < 8; y++) c[y]![x] = y === 7 ? base : fill(x, y);
  });
  return c;
}

/** Hojas secas amontonadas con dos calabacitas encima. */
function leafPile(): string[] {
  const leaves = ["O", "o", "R", "Y", "O", "N", "o", "y"];
  const c = mound((x, y) => leaves[(x * 7 + y * 3) % leaves.length]!, "n");
  const pumpkin = rows("..G..", ".oOo.", "OOFOO", "oOOOo");
  put(c, 8, 1, pumpkin);
  put(c, 30, 1, pumpkin);
  return join(c);
}

/** Lucecitas que flotan sobre las hojas, en dos tandas. */
function wisps(set: 0 | 1): string[] {
  const c = canvas(40, 10);
  for (const x of set === 0 ? [4, 19, 35] : [14, 26]) put(c, x, 0, rows(".M.", "MLM", ".M."));
  return join(c);
}

/** Césped con flores de colores (40×10). */
function meadow(): string[] {
  const c = mound((x, y) => ((x + y) % 3 === 0 ? "g" : (x * 5 + y) % 4 === 0 ? "D" : "G"), "D");
  // Flores: un tallo y su corola, a distintas alturas.
  const flowers: readonly (readonly [number, string])[] = [
    [2, "P"],
    [9, "Y"],
    [16, "W"],
    [24, "C"],
    [31, "P"],
    [37, "Y"],
  ];
  for (const [x, color] of flowers) {
    const top = 8 - (MOUND[x] ?? 3) - 3;
    put(c, x - 1, top, rows(`.${color}.`, `${color}y${color}`, `.${color}.`, ".G."));
  }
  return join(c);
}

/** Luciérnagas sobre el césped, en dos tandas que se encienden a destiempo. */
function fireflies(set: 0 | 1): string[] {
  const c = canvas(40, 10);
  for (const [x, y] of set === 0 ? ([[6, 1], [20, 0], [34, 2]] as const) : ([[13, 0], [27, 1]] as const)) {
    c[y]![x] = "Y";
    c[y + 1]![x] = "y";
  }
  return join(c);
}

const ICE_COLS = 24;
const ICE_ROWS = 8;

/**
 * La forma de los carámbanos (cornisa de 4 filas y gotas que cuelgan) con otras letras: `top` y `base` son la cornisa y
 * su sombra; `body`, `dark` y `light`, las gotas, su punta y su brillo.
 */
function drips(top: string, base: string, body: string, dark: string, light: string): string[] {
  const c = canvas(ICE_COLS, ICE_ROWS);
  const heights = [1, 2, 3, 3, 4, 3, 2, 2, 2, 3, 4, 4, 3, 3, 2, 1, 2, 3, 4, 4, 3, 2, 2, 1];
  heights.forEach((h, x) => {
    for (let y = 4 - h; y < 4; y++) c[y]![x] = y === 3 ? base : top;
  });
  const big = rows(`${top}${top}${body}`, `${light}${body}${dark}`, `.${body}.`, `.${dark}.`);
  const mid = rows(`${top}${body}`, `${light}${body}`, `.${dark}`);
  const small = rows(body, dark);
  for (const [x, sprite] of [[1, big], [6, small], [9, mid], [13, big], [18, small], [20, mid]] as const) put(c, x, 4, sprite);
  return join(c);
}

/** Brillos (o flores) sobre las gotas, en dos tandas: los mismos sitios que los de los carámbanos. */
function dripGlints(set: 0 | 1, letter: string): string[] {
  const c = canvas(ICE_COLS, ICE_ROWS);
  const spots: readonly (readonly [number, number])[] = set === 0 ? [[14, 6], [21, 5], [6, 4]] : [[2, 6], [10, 5], [18, 4]];
  for (const [x, y] of spots) c[y]![x] = letter;
  return join(c);
}

/** La rama de pino de Navidad, para recolorearla. */
const BRANCH = rows(
  ".W.G.g.W.g.G.g.W.g.G.W.G",
  "gGgGGgGGgGGGgGGgGGgGGgGG",
  "DGDDGDDGDDGDDGDDGDDGDDGD",
  ".G..G..G..G..G..G..G..G.",
  "..........aAa...........",
  "...........a............",
);

// ---- Piezas ----

/** `</>` en terracota (14×7): los signos en terracota y la barra en claro. */
function codeTag(): string[] {
  const c = canvas(14, 7);
  const lt = [3, 2, 1, 0, 1, 2, 3];
  const slash = [8, 8, 7, 7, 6, 6, 5];
  lt.forEach((x, y) => {
    c[y]![x] = "C";
    c[y]![13 - x] = "C";
    c[y]![slash[y]!] = "c";
  });
  return join(c);
}

/** Tres pequeñas cosas en un estante: una taza, una pila de libros y una planta (30×5). */
function shelf(): string[] {
  const c = canvas(30, 5);
  put(c, 3, 0, rows("CCC.", "CcCC", "CCC."));
  put(c, 11, 0, rows("BBBBB.", "PPPP..", "YYYYYY"));
  put(c, 22, 0, rows(".gGg.", "gGDGg", ".CCC."));
  c[3] = Array<string>(30).fill("A");
  c[4] = Array.from({ length: 30 }, (_, x) => (x === 1 || x === 28 ? "a" : "."));
  return join(c);
}

/** Tres calabazas apoyadas en el borde (30×5). */
function pumpkins(): string[] {
  const c = canvas(30, 5);
  const big = rows("..nG..", ".oOOo.", "OOFoOO", "OKOOKO", ".oOOo.");
  const small = rows("..n.", ".oO.", "OFoO", "oOOo");
  put(c, 2, 0, big);
  put(c, 13, 1, small);
  put(c, 21, 0, big);
  return join(c);
}

/** Lápida con su cruz y algo de hierba al pie (9×11). */
const TOMBSTONE = rows(
  "...TTT...",
  ".TTTTTTs.",
  ".TTTSTTs.",
  "TTTSSSTTs",
  "TTTTSTTTs",
  "TTTTSTTTs",
  "TTTTTTTTs",
  "TsTTTTTTs",
  "TTTTTTsTs",
  "TTTTTTTTs",
  "gGgGgGgGg",
);

/** Cactus con una flor en una maceta de barro (9×11). */
const CACTUS = rows(
  "....P....",
  "...PpP...",
  "...GgG...",
  ".G.GgG...",
  ".G.GgG.G.",
  ".GgGgG.G.",
  "..GGgGgG.",
  "...GgGG..",
  ".rCCCCCr.",
  "..CcCCC..",
  "..rCCCr..",
);

const HALLOWEEN: Record<DecoKind, Deco> = {
  snowcap: {
    mode: "strip",
    layers: [
      { grid: leafPile() },
      { grid: wisps(0), cls: "xmas-deco-a" },
      { grid: wisps(1), cls: "xmas-deco-b" },
    ],
  },
  lights: {
    mode: "strip",
    layers: [
      { grid: rows("ssssssssssssssss", "...s.......s....", "..OO......PP....", "..oo......pp...."), cls: "xmas-deco-a" },
      { grid: rows("................", "......s.......s.", "......LL......OO", "......ll......oo"), cls: "xmas-deco-b" },
    ],
  },
  // Calabaza con su cara encendida.
  holly: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          "......nG......",
          "...oOOnOOo....",
          "..OOOoOOOoOO..",
          ".OOYYOOOYYOOo.",
          ".OOOOOYOOOOOo.",
          ".oOYOYOYOYOo..",
          "...ooOOOOoo...",
        ),
      },
    ],
  },
  // Murciélago con las alas abiertas.
  bow: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          ".....p..p.....",
          "P....pppp....P",
          "PP..pYppYp..PP",
          "PPp.pppppp.pPP",
          "PPPppPppPppPPP",
          ".PPppppppppPP.",
          "..PP.pppp.PP..",
          "...P..pp..P...",
          "......pp......",
        ),
      },
    ],
  },
  // Escoba de bruja.
  cane: {
    mode: "piece",
    layers: [{ grid: rows("..N..", "..N..", "..n..", "..N..", "..N..", "..n..", "..N..", ".PPP.", ".YyY.", "YYyYY", "YyYyY", "yYyYy") }],
  },
  // Rama de otoño: hojas naranjas, rojas y amarillas, y una bellota.
  branch: { mode: "strip", layers: [{ grid: recolor(BRANCH, { W: "Y", G: "O", g: "F", D: "R", a: "n", A: "N" }) }] },
  // Luna creciente y estrellas sobre el cable.
  stars: {
    mode: "strip",
    layers: [
      {
        grid: rows(
          "..YYY.............",
          ".YYy.........Y....",
          "YYy.........YYY...",
          "YYy..........Y....",
          ".YYy.........s....",
          "..YYY........s....",
          "ssssssssssssssssss",
        ),
      },
    ],
  },
  // Baba verde que gotea del borde, con burbujas que brillan.
  icicles: {
    mode: "strip",
    layers: [
      { grid: drips("L", "l", "L", "l", "M") },
      { grid: dripGlints(0, "M"), cls: "xmas-deco-a" },
      { grid: dripGlints(1, "M"), cls: "xmas-deco-b" },
    ],
  },
  // Sombrero de bruja con su hebilla.
  hat: {
    mode: "piece",
    layers: [{ grid: rows("..........P.", "........PPp.", "......PPPpp.", "....PLLYLLp.", "...PPPPPPpp.", "pPPPPPPPPPPp") }],
  },
  pine: { mode: "piece", layers: [{ grid: TOMBSTONE }] },
  ornaments: { mode: "strip", layers: [{ grid: pumpkins() }] },
  // Dos fantasmas.
  flakes: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          ".WWWW.........",
          "WWWWWW...WWW..",
          "WKWWKW..WWWWW.",
          "WWWWWe..WKWKW.",
          "WWKKWe..WWWWe.",
          "WWWWWe..WWWWe.",
          "WWWWWe..W.W.W.",
          "W.WW.W........",
        ),
      },
    ],
  },
  // Caldero con burbujas verdes.
  gift: { mode: "piece", layers: [{ grid: rows(".M..L..", "..L..M.", "SLLMLLS", "sSSSSSS", "STSSSSS", ".SSSSS.", ".S...S.") }] },
  // Farol con su vela.
  bell: { mode: "piece", layers: [{ grid: rows("..sss..", "..s.s..", ".sssss.", ".sYFYs.", ".sYFYs.", ".sYYYs.", ".sssss.", "..s.s..") }] },
};

const NORMAL: Record<DecoKind, Deco> = {
  snowcap: {
    mode: "strip",
    layers: [
      { grid: meadow() },
      { grid: fireflies(0), cls: "xmas-deco-a" },
      { grid: fireflies(1), cls: "xmas-deco-b" },
    ],
  },
  lights: {
    mode: "strip",
    layers: [
      { grid: rows("KKKKKKKKKKKKKKKK", "...K.......K....", "..CC......BB....", "..rr......bb...."), cls: "xmas-deco-a" },
      { grid: rows("................", "......K.......K.", "......YY......gg", "......yy......GG"), cls: "xmas-deco-b" },
    ],
  },
  holly: { mode: "piece", layers: [{ grid: codeTag() }] },
  // Patito de goma, el de explicarle el código para encontrar el error.
  bow: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          "....YYYY......",
          "...YYYYYY.....",
          "...YYkYYYOO...",
          "...YYYYYYOOO..",
          "....YYYYY.....",
          "YY..YYYYYYY...",
          "YYYYYYYyyYYYY.",
          ".YYYYYyyyYYYY.",
          "..yyyyyyyyyy..",
        ),
      },
    ],
  },
  // Lápiz con su goma, apoyado en la punta.
  cane: {
    mode: "piece",
    layers: [{ grid: rows(".PPP.", ".pPp.", ".sss.", ".YyY.", ".YyY.", ".YyY.", ".YyY.", ".YyY.", ".YyY.", ".AAA.", "..A..", "..k..") }],
  },
  // Rama de hojas con un capullo rosa.
  branch: { mode: "strip", layers: [{ grid: recolor(BRANCH, { W: "P", a: "p", A: "P" }) }] },
  // Destellos sobre el cable.
  stars: {
    mode: "strip",
    layers: [
      {
        grid: rows(
          "....C.............",
          "....C........Y....",
          "..CCcCC.....YyY...",
          "....C........Y....",
          "....C........K....",
          "....K........K....",
          "KKKKKKKKKKKKKKKKKK",
        ),
      },
    ],
  },
  // Hiedra que cuelga del borde, con florecitas que se abren a ratos.
  icicles: {
    mode: "strip",
    layers: [
      { grid: drips("G", "D", "G", "D", "g") },
      { grid: dripGlints(0, "P"), cls: "xmas-deco-a" },
      { grid: dripGlints(1, "Y"), cls: "xmas-deco-b" },
    ],
  },
  // Gorro de lana con pompón.
  hat: {
    mode: "piece",
    layers: [{ grid: rows(".....cc.....", "....cWc.....", "...CCCCCC...", "..CCrCCrCC..", ".CCrCCrCCrC.", ".AaAaAaAaAa.") }],
  },
  pine: { mode: "piece", layers: [{ grid: CACTUS }] },
  ornaments: { mode: "strip", layers: [{ grid: shelf() }] },
  flakes: {
    mode: "piece",
    layers: [
      {
        grid: rows(
          "..Y...........",
          "..Y.......C...",
          "YYyYY....CcC..",
          "..Y.......C...",
          "..Y...........",
          "......B.......",
          ".....BBB......",
          "......B.......",
        ),
      },
    ],
  },
  // Taza de café humeante.
  gift: { mode: "piece", layers: [{ grid: rows("..s..s.", ".s..s..", "CCCCC..", "CcCCCCC", "CcCCC.C", "CCCCCCC", ".rrrr..") }] },
  // Bombilla de idea.
  bell: { mode: "piece", layers: [{ grid: rows("..YYY..", ".YYWYY.", ".YYYWY.", ".YYYYY.", "..YyY..", "..sss..", "..kkk..", "..sss..") }] },
};

export type ThemeDecos = { decos: Record<DecoKind, Deco>; palette: Record<string, string> };

export const HALLOWEEN_DECOS: ThemeDecos = { decos: HALLOWEEN, palette: HALLOWEEN_PALETTE };
export const NORMAL_DECOS: ThemeDecos = { decos: NORMAL, palette: NORMAL_PALETTE };
