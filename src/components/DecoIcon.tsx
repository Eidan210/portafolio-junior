/**
 * Logos en pixel art de cada decoración: un pino para Navidad, una calabaza para Halloween y un brote en su maceta
 * para Normal. Mismo trazo que los adornos de las tarjetas, para que el selector se lea como parte del tema.
 */
import type { Deco } from "@/lib/season";

const PALETTE: Record<string, string> = {
  Y: "#f5c542",
  G: "#3a9a5b",
  R: "#e0524a",
  B: "#5aaee6",
  T: "#8a5a34",
  O: "#ee8a35",
  o: "#c4661e",
  K: "#2b1d14",
  L: "#76c25a",
  l: "#4f9a3c",
  P: "#d27350",
  p: "#a9553a",
};

const ART: Record<Deco, readonly string[]> = {
  xmas: [
    ".....Y.....",
    "....YYY....",
    ".....G.....",
    "....GGG....",
    "...GGRGG...",
    "....GGG....",
    "...GGGGB...",
    "..GGGGGGG..",
    "...GBGGG...",
    "..GGGGGRG..",
    ".GRGGGGGGG.",
    ".....T.....",
    ".....T.....",
  ],
  halloween: [
    ".....l.....",
    "....ll.....",
    "..OOOoOOO..",
    ".OOOoOoOOO.",
    "OOKKOOOKKOO",
    "OOKKOOOKKOO",
    "OOOOOKOOOOO",
    "OKOKOKOKOKO",
    "OOKKKKKKKOO",
    ".OOOoOoOOO.",
    "..OOOOOOO..",
  ],
  normal: [
    ".LL.....LL.",
    "LLLL...LLLL",
    "LLlLL.LLlLL",
    ".LLLLlLLLL.",
    "...LLlLL...",
    ".....l.....",
    ".....l.....",
    ".PPPPPPPPP.",
    "..PPPPPPP..",
    "..PPpPPPP..",
    "...PPPPP...",
  ],
};

/** Celdas del mismo color seguidas en una fila salen como un solo rectángulo. */
function runs(grid: readonly string[]) {
  const out: { x: number; y: number; w: number; c: string }[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x] ?? ".";
      let w = 1;
      while (row[x + w] === ch) w += 1;
      const fill = PALETTE[ch];
      if (fill) out.push({ x, y, w, c: fill });
      x += w;
    }
  });
  return out;
}

const RUNS: Record<Deco, ReturnType<typeof runs>> = {
  xmas: runs(ART.xmas),
  halloween: runs(ART.halloween),
  normal: runs(ART.normal),
};

export function DecoIcon({ deco, className }: { deco: Deco; className?: string }) {
  const grid = ART[deco];
  const w = Math.max(...grid.map((r) => r.length));
  const h = grid.length;
  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-deco-icon={deco}
    >
      {RUNS[deco].map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  );
}
