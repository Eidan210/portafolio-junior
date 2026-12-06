/**
 * Calle de Londres bajo la nieve para la escena navideña de Contacto (`XmasSnowman`): luna, rascacielos al fondo, el London
 * Eye, el Tower Bridge sobre el río, el Big Ben, una cabina, un autobús de dos pisos y farolas, más el muñeco de nieve.
 * Todo es pixel-art dibujado por código sobre cuadrículas de letras (`.` es transparente; cada letra sale de `LON_PALETTE`),
 * sin azar: la misma escena en cada carga. Las capas con destello (`a`/`b`) repiten solo los píxeles que titilan.
 */

export const LON_PALETTE: Record<string, string> = {
  W: "#faf9f5", // nieve
  S: "#cfd9e6", // sombra de la nieve
  s: "#a9bad0",
  K: "#262522", // carbón, ruedas, siluetas
  Q: "#eaf3ff", // estrellas y copos
  M: "#f3ecc8", // luna
  "1": "#1b2030", // rascacielos lejanos
  "2": "#262d42",
  w: "#5b4b26", // ventana apagada
  A: "#ffd27a", // ventana encendida
  T: "#cdaa6a", // piedra del Big Ben
  t: "#9d7c3d",
  h: "#e6c98a",
  G: "#e8c25a", // dorado
  g: "#b08a2e",
  D: "#566a7a", // tejados de pizarra
  d: "#38485a",
  L: "#c9ccd3", // piedra clara del puente
  l: "#9aa0ab",
  u: "#6f9fe0", // acero azul
  b: "#4a7cc0",
  n: "#2f568f",
  v: "#1f3b5c", // agua
  V: "#35597f",
  R: "#c62828", // rojo londinense
  r: "#8e1b1b",
  E: "#e5504f",
  C: "#bcd7ee", // cristal
  P: "#2b2a28", // asfalto
  Y: "#d8c26a", // línea de la calzada
  O: "#e08a3c", // zanahoria
  B: "#7d5a3c", // ramas
};

type Grid = string[][];

const canvas = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string>(w).fill("."));

function set(g: Grid, x: number, y: number, c: string) {
  if (g[y]?.[x] !== undefined) g[y]![x] = c;
}

function rect(g: Grid, x: number, y: number, w: number, h: number, c: string) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(g, x + i, y + j, c);
}

function put(g: Grid, x: number, y: number, sprite: readonly string[]) {
  sprite.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== "." && ch !== " " && set(g, x + dx, y + dy, ch)));
}

/** Línea de Bresenham. */
function line(g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    set(g, x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

const join = (g: Grid) => g.map((r) => r.join(""));

export const LON_W = 88;
export const LON_H = 60;
/** Fila donde empieza la nieve del suelo. */
const GROUND = 56;
/** Última fila de piedra de los edificios (apoyan sobre la nieve). */
const BASE = 55;
/** Faro del autobús (última columna de la fila 8 del autobús; ver `build`). */
const BUS_HEADLIGHT_X = 57 + 25.5;
const BUS_HEADLIGHT_Y = BASE - 11 + 8.5;

/** Ventanas de un edificio: se pintan apagadas en la capa fija y se apuntan para que una capa las encienda a destiempo. */
type Lit = { a: [number, number][]; b: [number, number][] };
let litToggle = 0;
function window1(g: Grid, x: number, y: number, target: "stone" | "back", sink: { stone: Lit; back: Lit }) {
  set(g, x, y, "w");
  const list = litToggle++ % 2 === 0 ? sink[target].a : sink[target].b;
  list.push([x, y]);
}

export type LonLayer = { key: string; grid: string[]; cls?: string };

function build() {
  const sink = { stone: { a: [], b: [] } as Lit, back: { a: [], b: [] } as Lit };

  // ---- Fondo: cielo, luna, rascacielos y agua ----
  const back = canvas(LON_W, LON_H);
  // Luna creciente (círculo menos otro desplazado).
  for (let y = 0; y < 14; y++)
    for (let x = 70; x < 88; x++) {
      const inA = (x - 79) ** 2 + (y - 8) ** 2 <= 4.6 ** 2;
      const inB = (x - 81.4) ** 2 + (y - 6.6) ** 2 <= 3.8 ** 2;
      if (inA && !inB) set(back, x, y, "M");
    }
  // Rascacielos lejanos: [x, ancho, alto] sobre la línea del suelo; dos tonos alternos y ventanas tenues.
  const skyline: [number, number, number][] = [
    [0, 7, 15], [7, 5, 21], [12, 7, 12], [19, 5, 18], [24, 6, 14], [30, 5, 22], [35, 6, 16], [41, 4, 24], [45, 5, 13],
    [50, 5, 19], [55, 4, 12], [59, 6, 21], [65, 5, 15], [70, 6, 20], [76, 5, 12], [81, 7, 18],
  ];
  skyline.forEach(([x, w, h], i) => {
    rect(back, x, GROUND - h, w, h, i % 2 === 0 ? "1" : "2");
    for (let y = GROUND - h + 2; y < GROUND - 6; y += 3)
      for (let xx = x + 1; xx < x + w - 1; xx += 2) if ((xx + y + i) % 3 !== 0) window1(back, xx, y, "back", sink);
  });
  // Agua del río entre las torres del puente, con destellos fijos.
  rect(back, 44, 50, 44, 6, "v");
  for (let y = 51; y < 56; y += 2) for (let x = 46 + (y % 4); x < 87; x += 6) put(back, x, y, ["VV"]);

  // Estrellas: fijas las de abajo, titilantes las de arriba (dos tandas).
  const starsA: [number, number][] = [[4, 4], [20, 3], [47, 3], [70, 4], [26, 12]];
  const starsB: [number, number][] = [[12, 9], [33, 6], [58, 8], [41, 11], [84, 17]];
  const backA = canvas(LON_W, LON_H);
  const backB = canvas(LON_W, LON_H);
  for (const [x, y] of starsA) put(backA, x, y, [".Q.", "QQQ", ".Q."]);
  for (const [x, y] of starsB) put(backB, x, y, [".Q.", "QQQ", ".Q."]);
  for (const [x, y] of sink.back.a) set(backA, x, y, "A");
  for (const [x, y] of sink.back.b) set(backB, x, y, "A");

  // Copos que caen (dos tandas con desfase).
  const flakes1 = canvas(LON_W, LON_H);
  const flakes2 = canvas(LON_W, LON_H);
  [[6, 14], [18, 22], [30, 8], [38, 30], [52, 16], [64, 6], [76, 24], [84, 34], [44, 40], [10, 36]].forEach(([x, y], i) => set(i % 2 === 0 ? flakes1 : flakes2, x!, y!, "Q"));
  [[14, 6], [26, 18], [36, 38], [48, 10], [60, 26], [72, 12], [80, 40], [22, 32]].forEach(([x, y]) => set(flakes2, x!, y!, "Q"));

  // ---- London Eye: aro con cápsulas y radios (gira), y su soporte (fijo) ----
  const EYE = { cx: 66, cy: 27, r: 12.5 };
  const eye = canvas(LON_W, LON_H);
  for (let y = 0; y < LON_H; y++)
    for (let x = 0; x < LON_W; x++) {
      const d = Math.hypot(x + 0.5 - EYE.cx, y + 0.5 - EYE.cy);
      if (Math.abs(d - EYE.r) < 0.62) set(eye, x, y, "u");
      else if (Math.abs(d - (EYE.r - 2.6)) < 0.4) set(eye, x, y, "b");
    }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    line(eye, Math.round(EYE.cx), Math.round(EYE.cy), Math.round(EYE.cx + Math.cos(a) * EYE.r), Math.round(EYE.cy + Math.sin(a) * EYE.r), "n");
  }
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8 + Math.PI / 16;
    const px = Math.round(EYE.cx + Math.cos(a) * (EYE.r + 1.2)) - 1;
    const py = Math.round(EYE.cy + Math.sin(a) * (EYE.r + 1.2)) - 1;
    rect(eye, px, py, 2, 2, k % 2 === 0 ? "C" : "E");
  }
  rect(eye, EYE.cx - 1, EYE.cy - 1, 2, 2, "W");
  const eyeLegs = canvas(LON_W, LON_H);
  line(eyeLegs, EYE.cx, EYE.cy + 1, EYE.cx - 7, 50, "n");
  line(eyeLegs, EYE.cx + 1, EYE.cy + 1, EYE.cx + 8, 50, "n");
  line(eyeLegs, EYE.cx - 1, EYE.cy + 1, EYE.cx - 6, 50, "b");
  line(eyeLegs, EYE.cx + 2, EYE.cy + 1, EYE.cx + 7, 50, "b");

  // ---- Piedra: Big Ben, Tower Bridge y sus pilares ----
  const stone = canvas(LON_W, LON_H);

  // Tower Bridge: torres de 10 de ancho y 28 de alto, pasarela alta, tablero y tramos de acceso con cadenas.
  const towerTop = BASE - 27;
  const tower = (ox: number) => {
    put(stone, ox, towerTop, [".D......D.", "DDD.DD.DDD", "dDDDDDDDDd", ".LLLLLLLL."]);
    for (let r = 0; r < 22; r++) {
      const y = towerTop + 4 + r;
      const kind = r % 4;
      put(stone, ox, y, ["LLLLLLLLLl"]);
      if (kind === 1 || kind === 2) {
        for (const wx of [ox + 1, ox + 2, ox + 7, ox + 8]) window1(stone, wx, y, "stone", sink);
      }
    }
    put(stone, ox, BASE - 1, ["LLLLLLLLLl", "llllllllll"]);
    // Nieve sobre los tejados y las cornisas.
    put(stone, ox, towerTop - 1, [".W......W."]);
    put(stone, ox + 3, towerTop, ["WW"]);
  };
  tower(47);
  tower(75);
  // Pasarela alta con celosía blanca y azul.
  put(stone, 57, towerTop + 7, ["u".repeat(18), "bWbWbWbWbWbWbWbWbW", "WbWbWbWbWbWbWbWbWb", "n".repeat(18)]);
  // Tablero (tres filas) y pilares de acceso.
  const deck = BASE - 7;
  put(stone, 44, deck, ["u".repeat(44), "b".repeat(44), "n".repeat(44)]);
  for (const x of [44, 85]) put(stone, x, deck + 3, ["LLL", "LlL", "LLL", "LlL", "lll"]);
  // Cadenas de los tramos de acceso, con péndolas.
  line(stone, 46, towerTop + 8, 44, deck - 1, "b");
  line(stone, 85, towerTop + 8, 87, deck - 1, "b");
  line(stone, 46, towerTop + 9, 45, deck - 1, "u");
  line(stone, 85, towerTop + 9, 86, deck - 1, "u");

  // Big Ben: torre de 13 de ancho y 46 de alto (aguja, campanario, esfera, fuste y base).
  const ox = 30;
  const top = BASE - 45;
  put(stone, ox, top, [
    "......G......",
    "......G......",
    ".....DDD.....",
    "....DDDDD....",
    "...DDDdDDD...",
    "..DDDDdDDDD..",
    ".DDDDDdDDDDD.",
    "DDDDDDdDDDDDD",
  ]);
  put(stone, ox + 5, top + 2, ["W.W"]);
  // Cuerpo de piedra con luz a la izquierda y sombra a la derecha.
  rect(stone, ox + 1, top + 8, 11, 33, "T");
  rect(stone, ox + 1, top + 8, 1, 33, "h");
  rect(stone, ox + 10, top + 8, 2, 33, "t");
  // Pináculos de las esquinas.
  for (const px of [ox, ox + 12]) {
    rect(stone, px, top + 9, 1, 6, "T");
    set(stone, px, top + 8, "G");
  }
  // Campanario: tres arcos apuntados con luz.
  for (const wx of [ox + 3, ox + 6, ox + 9]) {
    put(stone, wx, top + 9, ["K", "w", "w", "w"]);
    window1(stone, wx, top + 10, "stone", sink);
    window1(stone, wx, top + 11, "stone", sink);
  }
  rect(stone, ox + 1, top + 13, 11, 1, "t");
  // Esfera del reloj: marco dorado de 9×11 y cara blanca de 7×7 con marcas y agujas.
  rect(stone, ox + 2, top + 14, 9, 11, "G");
  rect(stone, ox + 2, top + 15, 9, 1, "g");
  rect(stone, ox + 3, top + 16, 7, 7, "W");
  for (const [tx, ty] of [[6, 16], [6, 22], [3, 19], [9, 19]] as const) set(stone, ox + tx, top + ty, "K");
  put(stone, ox + 6, top + 17, ["K", "K", "K"]);
  put(stone, ox + 7, top + 19, ["KK"]);
  // Fuste: molduras y ventanas estrechas.
  rect(stone, ox + 1, top + 25, 11, 1, "t");
  for (const y of [top + 28, top + 34, top + 40]) {
    for (const wx of [ox + 4, ox + 8]) {
      put(stone, wx, y, ["K", "K", "K"]);
      window1(stone, wx, y + 1, "stone", sink);
    }
  }
  for (const y of [top + 32, top + 38]) rect(stone, ox + 1, y, 11, 1, "t");
  // Base más ancha.
  put(stone, ox - 1, BASE - 3, [".TTTTTTTTTTTTT.", "TTTTTTTTTTTTTTT", "ttttttttttttttt"]);

  const stoneA = canvas(LON_W, LON_H);
  const stoneB = canvas(LON_W, LON_H);
  for (const [x, y] of sink.stone.a) set(stoneA, x, y, "A");
  for (const [x, y] of sink.stone.b) set(stoneB, x, y, "A");

  // ---- Primer plano: nieve, calzada, farolas, cabina y autobús ----
  const front = canvas(LON_W, LON_H);
  // Calzada a la derecha (desde el puente) y nieve a la izquierda.
  rect(front, 0, GROUND, 44, 2, "W");
  rect(front, 44, GROUND, 44, 2, "P");
  for (let x = 46; x < 87; x += 8) put(front, x, GROUND + 1, ["YYY"]);
  rect(front, 0, GROUND + 2, 88, 1, "W");
  rect(front, 0, GROUND + 3, 88, 1, "S");
  // Montoncitos de nieve junto al bordillo.
  for (const x of [3, 9, 15, 21, 33, 39]) put(front, x, GROUND - 1, ["WW"]);
  for (const x of [47, 59, 71, 83]) put(front, x, GROUND - 1, ["WWW"]);
  // Farolas con lámpara cálida.
  const lamps: [number, number][] = [[45, 40], [86, 38]];
  for (const [x, y] of lamps) {
    rect(front, x, y + 3, 1, BASE - y - 2, "K");
    put(front, x - 1, y, ["KKK", "AAA", "AAA"]);
    set(front, x - 1, y - 1, "W");
    set(front, x, y - 1, "W");
    set(front, x + 1, y - 1, "W");
  }
  // Cabina telefónica de 7×12 con corona.
  put(front, 49, BASE - 11, [
    ".GGGGG.",
    "RRRRRRR",
    "RCCRCCR",
    "RCCRCCR",
    "RRRRRRR",
    "RAARAAR",
    "RAARAAR",
    "RRRRRRR",
    "RAARAAR",
    "RAARAAR",
    "RRRRRRR",
    "rrrrrrr",
  ]);
  put(front, 50, BASE - 12, ["WWWWW"]);
  // Autobús de dos pisos de 26×12, de cara a la derecha: ventanas encendidas con siluetas de pasajeros y faro delantero.
  const pane = (heads: number[]) => {
    let row = "R";
    for (let i = 0; i < 8; i++) row += (heads.includes(i) ? "KA" : "AA") + "R";
    return row + "R";
  };
  const BUS_X = 57;
  const BUS_Y = BASE - 11;
  put(front, BUS_X, BUS_Y, [
    ".WWWWWWWWWWWWWWWWWWWWWWW..",
    "EEEEEEEEEEEEEEEEEEEEEEEEEE",
    pane([0, 2, 5, 7]),
    pane([1, 3, 4, 6]),
    "R".repeat(26),
    "R".repeat(26),
    pane([1, 4, 6]),
    pane([0, 2, 3, 7]),
    "R".repeat(25) + "A",
    "r".repeat(26),
    "..KKKK..........KKKK......",
    "..KWWK..........KWWK......",
  ]);
  // Rótulo de destino sobre el parabrisas.
  put(front, BUS_X + 20, BUS_Y + 4, ["AAAA"]);

  const layers: LonLayer[] = [
    { key: "back", grid: join(back) },
    { key: "back-a", grid: join(backA), cls: "xmas-lon-a" },
    { key: "back-b", grid: join(backB), cls: "xmas-lon-b" },
    { key: "flakes-1", grid: join(flakes1), cls: "xmas-lon-flake-1" },
    { key: "flakes-2", grid: join(flakes2), cls: "xmas-lon-flake-2" },
    { key: "eye-legs", grid: join(eyeLegs) },
    { key: "eye", grid: join(eye), cls: "xmas-lon-eye" },
    { key: "stone", grid: join(stone) },
    { key: "stone-a", grid: join(stoneA), cls: "xmas-lon-a" },
    { key: "stone-b", grid: join(stoneB), cls: "xmas-lon-b" },
    { key: "front", grid: join(front) },
  ];
  return { layers, lamps, eye: EYE };
}

const built = build();
export const LON_LAYERS: readonly LonLayer[] = built.layers;
/** Halos cálidos (x, y, radio) de las farolas y del faro del autobús, y centro del London Eye (para girarlo). */
export const LON_HALOS: readonly [number, number, number][] = [
  ...built.lamps.map(([x, y]) => [x + 0.5, y + 1.5, 5] as [number, number, number]),
  [BUS_HEADLIGHT_X, BUS_HEADLIGHT_Y, 4], // faro del autobús
];
export const LON_EYE = { cx: built.eye.cx, cy: built.eye.cy };

// ---- Muñeco de nieve: tres bolas con volumen, sombrero de copa, bufanda con cola, zanahoria y ramas (30×40) ----

export const SNOWMAN_W = 30;
export const SNOWMAN_H = 40;

function buildSnowman(): string[] {
  const g = canvas(SNOWMAN_W, SNOWMAN_H);
  const ball = (cx: number, cy: number, r: number) => {
    for (let y = 0; y < SNOWMAN_H; y++)
      for (let x = 0; x < SNOWMAN_W; x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r) continue;
        // Luz desde arriba a la izquierda: sombra suave abajo a la derecha.
        const t = ((x + 0.5 - cx) * 0.6 + (y + 0.5 - cy) * 0.8) / r;
        set(g, x, y, t > 0.82 ? "s" : t > 0.5 ? "S" : "W");
      }
  };
  ball(14.5, 31, 8.6);
  ball(14.5, 20.5, 6.4);
  ball(14.5, 11, 4.9);
  // Ramas: brazos con dos ramitas cada uno.
  line(g, 8, 21, 1, 15, "B");
  line(g, 4, 18, 4, 14, "B");
  line(g, 3, 17, 0, 18, "B");
  line(g, 21, 21, 28, 15, "B");
  line(g, 25, 18, 25, 14, "B");
  line(g, 26, 17, 29, 18, "B");
  // Bufanda con cola y rayas.
  rect(g, 9, 15, 12, 2, "R");
  for (let x = 10; x < 21; x += 3) set(g, x, 15, "r");
  rect(g, 18, 17, 3, 7, "R");
  for (let y = 18; y < 24; y += 2) rect(g, 18, y, 3, 1, "r");
  rect(g, 18, 24, 3, 1, "r");
  // Sombrero de copa con cinta.
  rect(g, 9, 5, 12, 1, "K");
  rect(g, 11, 0, 8, 5, "K");
  rect(g, 11, 3, 8, 1, "r");
  // Cara: ojos de carbón, zanahoria y sonrisa.
  rect(g, 12, 8, 1, 2, "K");
  rect(g, 17, 8, 1, 2, "K");
  put(g, 15, 10, ["OO", "OOOO", ".OOO"]);
  for (const [x, y] of [[11, 12], [12, 13], [13, 13], [14, 14], [17, 14]] as const) set(g, x, y, "K");
  // Botones de carbón.
  for (const y of [20, 24, 28, 32]) set(g, 14, y, "K");
  return join(g);
}

export const SNOWMAN_GRID: readonly string[] = buildSnowman();
