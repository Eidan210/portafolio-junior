/**
 * Pinos nevados en pixel-art como cuadrículas de letras (misma paleta y mismo dibujo que la franja de «Sobre mí»,
 * generada por script para CSS). Cada piso arranca 2 celdas más estrecho que el final del anterior; la copa de cada
 * piso y las puntas del faldón llevan nieve. `.` es transparente.
 *   G/g/D = pino (medio, claro, sombra) · W = nieve · R/A/B = adornos rojo, ámbar, azul.
 */
export const PINE_PALETTE: Record<string, string> = {
  G: "#788c5d",
  g: "#a9bd8b",
  D: "#4f6035",
  W: "#faf9f5",
  R: "#c62828",
  r: "#8e1b1b",
  A: "#d4a27f",
  a: "#a87a55",
  B: "#9cc0e4",
  b: "#6f9cc4",
  s: "#b0aea5",
};

export type PineDeco = readonly [x: number, y: number, color: string];

/** Dibuja un pino de `tiers` pisos (filas por piso) con `trunk` filas de tronco y adornos `deco` (x, y, letra). */
export function buildPine(tiers: readonly number[], trunk: number, deco: readonly PineDeco[] = []): string[][] {
  const rows: { w: number; r: number; tip: boolean }[] = [];
  let last = 1;
  tiers.forEach((h, i) => {
    const start = i === 0 ? 1 : Math.max(1, last - 2);
    for (let r = 0; r < h; r++) rows.push({ w: start + 2 * r, r, tip: r === h - 1 });
    last = start + 2 * (h - 1);
  });
  const wmax = Math.max(...rows.map((row) => row.w));
  const grid = rows.map(({ w, r, tip }) => {
    const pad = (wmax - w) >> 1;
    const cells = Array.from({ length: w }, (_, k) => {
      if (r === 0) return "W"; // copa nevada de cada piso
      if (tip && w > 1 && (k === 0 || k === w - 1)) return "W"; // nieve en las puntas del faldón
      if (k === 0) return "g";
      if (k === w - 1) return "D";
      return k < w >> 1 && k === 1 ? "g" : "G";
    });
    return [...Array(pad).fill("."), ...cells, ...Array(pad).fill(".")] as string[];
  });
  for (let t = 0; t < trunk; t++) {
    const tw = wmax >= 9 ? 3 : 1;
    const pad = (wmax - tw) >> 1;
    grid.push([...Array(pad).fill("."), ...Array(tw).fill("D"), ...Array(pad).fill(".")] as string[]);
  }
  for (const [x, y, ch] of deco) {
    const row = grid[y];
    if (row && x >= 0 && x < wmax && "GgD".includes(row[x] ?? "")) row[x] = ch;
  }
  return grid;
}

/** Adorno de 4×4 celdas colgado de un cordel: `base` y `dark` son letras de la paleta. */
export function buildBauble(base: string, dark: string): string[][] {
  return [
    [".", "s", "s", "."],
    [base, "W", base, dark],
    [base, base, base, dark],
    [".", dark, dark, "."],
  ];
}
