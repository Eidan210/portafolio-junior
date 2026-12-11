/**
 * La nevada navideña pintada en un lienzo del tamaño de la vista, con los mismos copos de `snow-tiles.ts`.
 *
 * Antes cada capa era un elemento con la tesela de fondo, más alto que la pantalla (la vista más una tesela) y movido con
 * `transform`. Eso no repinta nada, pero cada capa es una textura entera en la memoria de la tarjeta gráfica: en un iPhone
 * (3 píxeles por punto) las tres capas de la página y la del hero sumaban más de 100 MB, y Safari cerraba la pestaña al
 * bajar («A problem repeatedly occurred»). Un solo lienzo de la vista ocupa lo mismo que una pantalla (unos 12 MB en ese
 * iPhone) y dibuja los mismos copos, a la misma velocidad y con el mismo vaivén, a la densidad completa de la pantalla.
 *
 * Cada copo se dibuja una sola vez, a la densidad de la pantalla (cristales con su giro, escala, opacidad y halo; puntos
 * con su radio), en un único lienzo compartido, el atlas: en cada cuadro solo se copian trozos de esa misma imagen
 * (`drawImage`), unos cientos, y lo que cae fuera de la vista no se dibuja. Una sola imagen de origen, no un lienzo por
 * copo: con cientos de lienzos sueltos el navegador tenía que subir cada uno a la tarjeta gráfica, y al aparecer la nieve
 * la página se quedaba congelada varios segundos (en Chrome sin GPU, unos 9 s).
 */
import { CRYSTAL, SNOW_TILE, flakeRadius, snowFlakes } from "./snow-tiles.ts";
import type { Flake, SnowLayer } from "./snow-tiles.ts";

export type SnowLayerSpec = {
  layer: SnowLayer;
  /** Segundos que tarda en bajar una tesela entera. */
  period: number;
  opacity: number;
  /** Vaivén horizontal: amplitud (px, de −a a +a), duración de un trayecto (s) y desfase (s). */
  sway?: { amp: number; dur: number; delay?: number };
};

/** Las tres capas de la página: lejos despacio y tenue, cerca rápido y con halo (las mismas que tenía el CSS). */
export const PAGE_SNOW: SnowLayerSpec[] = [
  { layer: "far", period: 70, opacity: 0.55 },
  { layer: "mid", period: 40, opacity: 0.5, sway: { amp: 8, dur: 8 } },
  { layer: "near", period: 30, opacity: 0.45, sway: { amp: 16, dur: 11, delay: -3 } },
];

/** El hero: las tres teselas juntas, bajando 1800 px en 108 s (16,7 px/s) con un vaivén suave. */
export const HERO_SNOW: SnowLayerSpec[] = (["near", "mid", "far"] as const).map((layer) => ({
  layer,
  period: (108 * SNOW_TILE[layer]) / 1800,
  opacity: 1,
  sway: { amp: 8, dur: 8 },
}));

/** Un copo en el atlas: esquina (px del atlas), lado (px del atlas) y medio lado en px CSS. */
type Sprite = { sx: number; sy: number; px: number; half: number };
type Placed = { x: number; y: number; r: number; sprite: Sprite };

/** Curva `ease-in-out` del CSS (cubic-bezier .42, 0, .58, 1), muy cerca de un coseno. */
const ease = (p: number) => (1 - Math.cos(Math.PI * p)) / 2;

/** Desplazamiento del vaivén en el instante `t` (s): va y vuelve (`alternate`), como la animación que reemplaza. */
export function swayAt(t: number, sway: NonNullable<SnowLayerSpec["sway"]>): number {
  const k = (t - (sway.delay ?? 0)) / sway.dur;
  const cycle = Math.floor(k);
  const p = k - cycle;
  const q = cycle % 2 === 0 ? ease(p) : 1 - ease(p);
  return -sway.amp + 2 * sway.amp * q;
}

/** Cuánto bajó la tesela en el instante `t`: de −lado a 0, sin salto al repetir. */
export function fallAt(t: number, size: number, period: number): number {
  const p = (t / period) % 1;
  return -size + p * size;
}

/** Lado, en px del atlas, del cuadro de un copo (con su halo y un margen para el trazo). */
function spriteSide(f: Flake, dpr: number): number {
  return Math.max(2, Math.ceil(2 * (flakeRadius(f) + 1.5) * dpr));
}

/**
 * Coloca cuadrados de lado `sides[i]` en filas de `maxWidth` px como mucho, separados por `gap` px para que el filtrado al
 * copiar un copo no recoja el de al lado. Devuelve la esquina de cada uno y el tamaño total.
 */
export function packSprites(sides: number[], maxWidth: number, gap = 2): { pos: { x: number; y: number }[]; width: number; height: number } {
  const pos: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let row = 0;
  let width = 0;
  for (const side of sides) {
    if (x > 0 && x + side > maxWidth) {
      x = 0;
      y += row + gap;
      row = 0;
    }
    pos.push({ x, y });
    width = Math.max(width, x + side);
    x += side + gap;
    row = Math.max(row, side);
  }
  return { pos, width: Math.max(1, width), height: Math.max(1, y + row) };
}

/** Dibuja un copo con su centro en (`cx`, `cy`), en px del lienzo. */
function drawFlake(ctx: CanvasRenderingContext2D, f: Flake, dpr: number, cx: number, cy: number) {
  ctx.setTransform(dpr, 0, 0, dpr, cx, cy);
  ctx.globalAlpha = f.o;
  ctx.fillStyle = "#faf9f5";
  ctx.strokeStyle = "#faf9f5";
  if (f.kind === "dot") {
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (f.halo) {
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14 * f.s);
    g.addColorStop(0, "rgb(234 243 255 / 0.55)");
    g.addColorStop(1, "rgb(234 243 255 / 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * f.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = f.o;
    ctx.fillStyle = "#faf9f5";
  }
  ctx.rotate((f.rot * Math.PI) / 180);
  ctx.scale(f.s, f.s);
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const arm = new Path2D(f.kind === "a" ? CRYSTAL.ARMS.fern : f.kind === "b" ? CRYSTAL.ARMS.plate : CRYSTAL.ARMS.bead);
  for (let i = 0; i < 6; i++) {
    ctx.stroke(arm);
    ctx.rotate(Math.PI / 3);
  }
  if (f.kind === "b") ctx.stroke(new Path2D(CRYSTAL.HEX));
  if (f.kind === "c") {
    for (let i = 0; i < 6; i++) {
      const a = ((i * 60 - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const LAYERS: SnowLayer[] = ["far", "mid", "near"];

type Atlas = { img: HTMLCanvasElement; flakes: Record<SnowLayer, Placed[]> };
let shared: { dpr: number; atlas: Atlas } | null = null;

/** El atlas de los copos de las tres capas, a la densidad `dpr`; uno para toda la página (la del hero y la de abajo). */
function atlasFor(dpr: number): Atlas {
  if (shared?.dpr === dpr) return shared.atlas;
  const all = LAYERS.flatMap((layer) => snowFlakes(layer).map((f) => ({ layer, f, side: spriteSide(f, dpr) })));
  const { pos, width, height } = packSprites(
    all.map((a) => a.side),
    1024,
  );
  const img = document.createElement("canvas");
  img.width = width;
  img.height = height;
  const ctx = img.getContext("2d")!;
  const flakes: Record<SnowLayer, Placed[]> = { far: [], mid: [], near: [] };
  all.forEach(({ layer, f, side }, i) => {
    const p = pos[i]!;
    drawFlake(ctx, f, dpr, p.x + side / 2, p.y + side / 2);
    flakes[layer].push({ x: f.x, y: f.y, r: flakeRadius(f) + 1.5, sprite: { sx: p.x, sy: p.y, px: side, half: side / 2 / dpr } });
  });
  const atlas = { img, flakes };
  shared = { dpr, atlas };
  return atlas;
}

export type SnowPainter = {
  /** Ajusta el lienzo a su tamaño en pantalla (px CSS) y a la densidad de la pantalla. */
  resize(width: number, height: number): void;
  /** Deja el lienzo en 1 × 1 px y suelta su memoria; el siguiente `resize` lo recupera. */
  release(): void;
  /** Pinta el cuadro del instante `t` (s); quieto (`still`, movimiento reducido): sin vaivén. */
  draw(t: number, still?: boolean): void;
};

/** `originX`: dónde empieza la primera tesela respecto al borde izquierdo del lienzo (px). */
export function createSnowPainter(canvas: HTMLCanvasElement, specs: SnowLayerSpec[], originX: number): SnowPainter {
  const ctx = canvas.getContext("2d")!;
  // La densidad de la pantalla tal cual (3 en un iPhone): el lienzo mide lo que la vista, así que no hace falta recortarla.
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const atlas = atlasFor(dpr);
  const layers = specs.map((spec) => ({ spec, size: SNOW_TILE[spec.layer], flakes: atlas.flakes[spec.layer] }));
  let w = 0;
  let h = 0;

  return {
    resize(width, height) {
      w = width;
      h = height;
      const pw = Math.max(1, Math.round(width * dpr));
      const ph = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
    },
    release() {
      canvas.width = 1;
      canvas.height = 1;
    },
    draw(t, still = false) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const { spec, size, flakes } of layers) {
        ctx.globalAlpha = spec.opacity;
        const ox = originX + (spec.sway && !still ? swayAt(t, spec.sway) : 0);
        const oy = fallAt(t, size, spec.period);
        const cols = Math.ceil((w - ox) / size) + 1;
        const rows = Math.ceil((h - oy) / size) + 1;
        for (let row = -1; row < rows; row++) {
          const ty = oy + row * size;
          for (let col = -1; col < cols; col++) {
            const tx = ox + col * size;
            for (const f of flakes) {
              const x = tx + f.x;
              const y = ty + f.y;
              if (x + f.r < 0 || x - f.r > w || y + f.r < 0 || y - f.r > h) continue;
              const s = f.sprite;
              ctx.drawImage(atlas.img, s.sx, s.sy, s.px, s.px, x - s.half, y - s.half, 2 * s.half, 2 * s.half);
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
