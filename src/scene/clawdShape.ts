/**
 * Lectura del sprite de Clawd (cuadrícula de 16 × 16): de las celdas de un fotograma salen las PARTES del personaje, no sus
 * píxeles. Con ellas `mascot.ts` modela un cuerpo continuo y redondeado (y `screens.ts` dibuja el icono de la tableta con
 * trazos suaves), así que cualquier fotograma del set conserva su expresión sin verse como bloques:
 *
 *  - `body`: el rectángulo del cuerpo (filas con al menos 6 celdas claras, columnas 2–13) y su color.
 *  - `arms`: las celdas de cada brazo (columnas 0–1 y 14–15 hasta el pie del cuerpo; arriba en «manos arriba»).
 *  - `legs`: cada pata, una columna bajo el cuerpo.
 *  - `face`: los rasgos oscuros de la cara (ojos, «< >», puntos, ojos cerrados) como trazos.
 *  - `brows`: celdas claras sueltas sobre la cabeza (cejas de sorpresa), como trazos.
 *  - `glyphs`: los signos que flotan (puntos y «?» de pensar, zetas), como trazos.
 *
 * Un trazo es un grupo de celdas unidas (también en diagonal) con sus enlaces: dos celdas vecinas por un lado se unen, y dos
 * en diagonal solo si ninguna celda del grupo hace ya de esquina entre ellas (así una «Z» o un «<» quedan limpios). Si el
 * grupo llena su caja (un ojo de 1 × 2, uno de 2 × 2), es `solid`: se modela entero, como una píldora.
 */
import type { Cell } from "@/scene/ctx";

export const GRID = 16;

const luma = (rgb: number) => 0.299 * ((rgb >> 16) & 255) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
export const isDark = (rgb: number) => luma(rgb) < 90;

export type Box = { c0: number; c1: number; r0: number; r1: number };
export type Stroke = {
  cells: { c: number; r: number }[];
  /** Índices (en `cells`) de las parejas unidas. */
  links: [number, number][];
  /** El grupo llena su caja: se modela como una pieza. */
  solid: boolean;
  box: Box;
};
export type ClawdShape = {
  body: Box & { rgb: number };
  arms: { left: Cell[]; right: Cell[] };
  legs: { c: number; r0: number; r1: number; rgb: number }[];
  face: Stroke[];
  brows: Stroke[];
  glyphs: Stroke[];
  /** Fila más baja de los signos (−1 si no hay): con gorro suben por encima del pompón. */
  glyphBottom: number;
};

const key = (c: number, r: number) => `${c},${r}`;

/** Agrupa celdas en trazos (vecindad de 8) con sus enlaces. */
export function strokes(cells: readonly { c: number; r: number }[]): Stroke[] {
  const left = new Map<string, { c: number; r: number }>();
  for (const c of cells) left.set(key(c.c, c.r), c);
  const out: Stroke[] = [];
  for (const start of cells) {
    if (!left.has(key(start.c, start.r))) continue;
    const group: { c: number; r: number }[] = [];
    const stack = [start];
    left.delete(key(start.c, start.r));
    for (let cur = stack.pop(); cur; cur = stack.pop()) {
      group.push(cur);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const k = key(cur.c + dc, cur.r + dr);
          const n = left.get(k);
          if (!n) continue;
          left.delete(k);
          stack.push(n);
        }
      }
    }
    group.sort((a, b) => a.r - b.r || a.c - b.c);
    const at = new Map(group.map((c, i) => [key(c.c, c.r), i] as const));
    const links: [number, number][] = [];
    group.forEach((a, i) => {
      for (const [dc, dr] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const j = at.get(key(a.c + dc, a.r + dr));
        if (j === undefined) continue;
        // En diagonal, solo si no hay ya una esquina del grupo entre las dos.
        if (dc !== 0 && dr !== 0 && (at.has(key(a.c + dc, a.r)) || at.has(key(a.c, a.r + dr)))) continue;
        links.push([i, j]);
      }
    });
    const c0 = Math.min(...group.map((c) => c.c));
    const c1 = Math.max(...group.map((c) => c.c));
    const r0 = Math.min(...group.map((c) => c.r));
    const r1 = Math.max(...group.map((c) => c.r));
    out.push({ cells: group, links, solid: group.length === (c1 - c0 + 1) * (r1 - r0 + 1), box: { c0, c1, r0, r1 } });
  }
  return out;
}

export function analyzeClawd(cells: readonly Cell[]): ClawdShape {
  const at = new Map<string, Cell>();
  cells.forEach((c) => at.set(key(c.c, c.r), c));
  // Filas del cuerpo: las que tienen al menos 6 celdas claras (la barra de una Z mide 8, pero es oscura).
  const rowN = new Array<number>(GRID).fill(0);
  cells.forEach((c) => {
    if (!isDark(c.rgb)) rowN[c.r] = (rowN[c.r] ?? 0) + 1;
  });
  let r0 = GRID;
  let r1 = -1;
  rowN.forEach((n, r) => {
    if (n >= 6) {
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r);
    }
  });
  if (r1 < 0) {
    r0 = 6;
    r1 = 13;
  }
  // Signos: lo oscuro por encima del cuerpo y lo oscuro pegado a ellos en la primera fila de la cabeza.
  const glyphSet = new Set<string>();
  const pending: Cell[] = cells.filter((c) => c.r < r0 && isDark(c.rgb));
  pending.forEach((c) => glyphSet.add(key(c.c, c.r)));
  for (let g = pending.pop(); g; g = pending.pop()) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const o = at.get(key(g.c + dc, g.r + dr));
        if (!o || o.r > r0 || !isDark(o.rgb) || glyphSet.has(key(o.c, o.r))) continue;
        glyphSet.add(key(o.c, o.r));
        pending.push(o);
      }
    }
  }
  const glyphCells: Cell[] = [];
  const faceCells: Cell[] = [];
  const browCells: Cell[] = [];
  const arms: { left: Cell[]; right: Cell[] } = { left: [], right: [] };
  const legCols = new Map<number, { c: number; r0: number; r1: number; rgb: number }>();
  const tones = new Map<number, number>();
  for (const c of cells) {
    if (glyphSet.has(key(c.c, c.r))) {
      glyphCells.push(c);
      continue;
    }
    if ((c.c < 2 || c.c > 13) && c.r <= r1) {
      (c.c < 2 ? arms.left : arms.right).push(c);
      continue;
    }
    if (c.r > r1) {
      const leg = legCols.get(c.c);
      if (leg) {
        leg.r0 = Math.min(leg.r0, c.r);
        leg.r1 = Math.max(leg.r1, c.r);
      } else legCols.set(c.c, { c: c.c, r0: c.r, r1: c.r, rgb: c.rgb });
      continue;
    }
    if (c.r < r0) {
      if (!isDark(c.rgb)) browCells.push(c);
      continue;
    }
    if (isDark(c.rgb)) faceCells.push(c);
    else tones.set(c.rgb, (tones.get(c.rgb) ?? 0) + 1);
  }
  let rgb = 0xd77757;
  let best = 0;
  tones.forEach((n, t) => {
    if (n > best) {
      best = n;
      rgb = t;
    }
  });
  const glyphs = strokes(glyphCells);
  return {
    body: { c0: 2, c1: 13, r0, r1, rgb },
    arms,
    legs: [...legCols.values()].sort((a, b) => a.c - b.c),
    face: strokes(faceCells),
    brows: strokes(browCells),
    glyphs,
    glyphBottom: glyphCells.length ? Math.max(...glyphCells.map((c) => c.r)) : -1,
  };
}

/** Lectura del gorro de temporada: fila del ribete, filas rojas (centro y ancho de cada una) y centro del pompón. */
export type HatShape = {
  brimRow: number;
  brim: { c0: number; c1: number };
  rows: { r: number; c0: number; c1: number }[];
  pompom: { c: number; r: number } | null;
  red: number;
};

export function analyzeHat(cells: readonly Cell[]): HatShape | null {
  if (!cells.length) return null;
  const isWhite = (c: Cell) => Math.min((c.rgb >> 16) & 255, (c.rgb >> 8) & 255, c.rgb & 255) > 185;
  const whites = cells.filter(isWhite);
  if (!whites.length) return null;
  const brimRow = Math.max(...whites.map((c) => c.r));
  const brimCells = whites.filter((c) => c.r === brimRow);
  const puff = whites.filter((c) => c.r !== brimRow);
  const reds = cells.filter((c) => !isWhite(c));
  const byRow = new Map<number, number[]>();
  reds.forEach((c) => byRow.set(c.r, [...(byRow.get(c.r) ?? []), c.c]));
  const rows = [...byRow.entries()].map(([r, cs]) => ({ r, c0: Math.min(...cs), c1: Math.max(...cs) })).sort((a, b) => b.r - a.r);
  // Color del gorro: el rojo más frecuente.
  const tally = new Map<number, number>();
  reds.forEach((c) => tally.set(c.rgb, (tally.get(c.rgb) ?? 0) + 1));
  let red = 0xc62828;
  let best = 0;
  tally.forEach((n, t) => {
    if (n > best) {
      best = n;
      red = t;
    }
  });
  return {
    brimRow,
    brim: { c0: Math.min(...brimCells.map((c) => c.c)), c1: Math.max(...brimCells.map((c) => c.c)) },
    rows,
    pompom: puff.length ? { c: puff.reduce((a, c) => a + c.c, 0) / puff.length, r: puff.reduce((a, c) => a + c.r, 0) / puff.length } : null,
    red,
  };
}
