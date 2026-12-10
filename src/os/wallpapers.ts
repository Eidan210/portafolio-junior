/**
 * Fondos de pantalla del escritorio, pintados en un canvas una sola vez (no hay bucle de animación): cielo degradado, sol
 * o luna con su halo, estrellas y una franja de la Vía Láctea de noche, y capas de montañas, dunas o colinas que se
 * aclaran con la distancia (perspectiva aérea). Entre capa y capa sube una banda de niebla, cada cara se ilumina según
 * su pendiente frente al sol (o la luna), y encima van una viñeta suave y un grano fino que evita las bandas del
 * degradado. Todo sale de semillas fijas: el mismo paisaje a cualquier tamaño, que en pantallas más anchas solo enseña
 * más horizonte (las coordenadas van en alturas de pantalla, desde el centro).
 *
 * Los tres paisajes son originales, con nombres propios. Sin DOM: pinta igual en un canvas de la página que en uno fuera
 * de pantalla dentro de un worker (`wallpaper.worker.ts`); en ese lienzo `clip()` no suaviza los bordes y se evita. El
 * grano es un azulejo de 128 px que se crea la primera vez. El perfil de cada capa es puro y se prueba con `node --test`.
 */

export type WallpaperId = "cordillera" | "dunas" | "valle";

/** El contexto 2D de un canvas de la página o de uno fuera de pantalla (en el worker que pinta el fondo). */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const WALLPAPERS = ["cordillera", "dunas", "valle"] as const satisfies readonly WallpaperId[];
export const DEFAULT_WALLPAPER: WallpaperId = "cordillera";

export const isWallpaper = (v: unknown): v is WallpaperId => typeof v === "string" && (WALLPAPERS as readonly string[]).includes(v);

type Kind = "ridge" | "dune" | "hill";
type Stop = readonly [offset: number, color: string];

type Layer = {
  kind: Kind;
  /** Altura de los valles, en fracción de la altura. */
  base: number;
  /** Lo que suben las cumbres sobre `base`, en fracción de la altura. */
  amp: number;
  /** Formas por cada «altura de pantalla» de ancho. */
  freq: number;
  seed: number;
  /** Color en la cresta y en el pie de la capa. */
  top: string;
  bottom: string;
  /** Fuerza del claroscuro por pendiente (0, sin él). */
  shade: number;
  /** Brillo del filo de la cresta (0, sin él). */
  rim: number;
  /** Bosquecillos por cada 1000 px de cresta (0, sin ellos), de coníferas o de copa redonda. */
  trees: number;
  grove: "pine" | "round";
};

type Body = {
  /** Centro (fracción del ancho y del alto) y radio (fracción del alto). */
  x: number;
  y: number;
  r: number;
  color: string;
  /** Halo: color «r, g, b», alfa en el centro y radio (fracción del alto). */
  glow: string;
  glowA: number;
  glowR: number;
  /** Luna: el lado oscuro, casi del color del cielo (con un poco de luz cenicienta). */
  dark?: string;
};

type Scene = {
  sky: readonly Stop[];
  /** El degradado del cielo ocupa de 0 a `skyEnd` de la altura. */
  skyEnd: number;
  body: Body;
  /** Estrellas por megapíxel (0, de día). */
  stars: number;
  milky?: boolean;
  layers: readonly Layer[];
  /** Niebla entre capas: color «r, g, b» y alfa en la primera banda (las de delante, menos). */
  fog: string;
  fogA: number;
  /** Luz y sombra del claroscuro, «r, g, b». */
  light: string;
  shadow: string;
  vignette: number;
};

const L = (kind: Kind, base: number, amp: number, freq: number, seed: number, top: string, bottom: string, shade = 0, rim = 0, trees = 0, grove: Layer["grove"] = "pine"): Layer => ({
  kind,
  base,
  amp,
  freq,
  seed,
  top,
  bottom,
  shade,
  rim,
  trees,
  grove,
});

const SCENES: Record<WallpaperId, { day: Scene; night: Scene }> = {
  // Cordillera: crestas andinas por la mañana; de noche, luna menguante y la Vía Láctea sobre los picos.
  cordillera: {
    day: {
      sky: [[0, "#4f8fc6"], [0.42, "#93c1e0"], [0.78, "#efdcc4"], [1, "#f6e3cb"]],
      skyEnd: 0.72,
      body: { x: 0.73, y: 0.27, r: 0.032, color: "#fff8e8", glow: "255, 236, 200", glowA: 0.62, glowR: 0.5 },
      stars: 0,
      layers: [
        L("ridge", 0.53, 0.25, 1.35, 11, "#b4bccf", "#cfd2dc", 0.22, 0.12),
        L("ridge", 0.62, 0.21, 1.8, 23, "#86a0bd", "#a3b6ca", 0.3, 0.1),
        L("ridge", 0.72, 0.18, 2.3, 37, "#5f7c9e", "#7b93b0", 0.36, 0.08),
        L("ridge", 0.83, 0.13, 2.9, 41, "#3d5676", "#4d6584", 0.4, 0.05),
        L("hill", 0.95, 0.07, 1.6, 53, "#22344b", "#1b2a3d", 0, 0, 9),
      ],
      fog: "236, 240, 247",
      fogA: 0.62,
      light: "255, 244, 226",
      shadow: "24, 38, 66",
      vignette: 0.14,
    },
    night: {
      sky: [[0, "#03060f"], [0.38, "#0b1433"], [0.74, "#202c62"], [1, "#363c78"]],
      skyEnd: 0.72,
      body: { x: 0.72, y: 0.22, r: 0.03, color: "#f4f1e4", glow: "176, 190, 255", glowA: 0.26, glowR: 0.36, dark: "#121a3d" },
      stars: 420,
      milky: true,
      layers: [
        L("ridge", 0.53, 0.25, 1.35, 11, "#2b386b", "#34417a", 0.2, 0.1),
        L("ridge", 0.62, 0.21, 1.8, 23, "#222d5c", "#2b376b", 0.26, 0.08),
        L("ridge", 0.72, 0.18, 2.3, 37, "#1a234b", "#212b59", 0.3, 0.06),
        L("ridge", 0.83, 0.13, 2.9, 41, "#121a3a", "#171f45", 0.32, 0.04),
        L("hill", 0.95, 0.07, 1.6, 53, "#0a0f26", "#080c1f", 0, 0, 9),
      ],
      fog: "112, 128, 206",
      fogA: 0.24,
      light: "190, 204, 255",
      shadow: "4, 6, 20",
      vignette: 0.26,
    },
  },
  // Dunas: un desierto a media tarde, con el sol a la izquierda y las caras de sotavento en sombra; de noche, morado.
  dunas: {
    day: {
      sky: [[0, "#4a86bf"], [0.45, "#94bfdb"], [0.8, "#f1d3aa"], [1, "#f6c793"]],
      skyEnd: 0.68,
      body: { x: 0.26, y: 0.34, r: 0.038, color: "#fff6e2", glow: "255, 214, 160", glowA: 0.66, glowR: 0.55 },
      stars: 0,
      layers: [
        L("dune", 0.6, 0.07, 1.6, 7, "#e8c49f", "#eed1b1", 0.5, 0.18),
        L("dune", 0.67, 0.09, 1.25, 19, "#e3aa77", "#e9ba8c", 0.65, 0.22),
        L("dune", 0.77, 0.11, 0.95, 29, "#d58e57", "#dd9e6b", 0.75, 0.26),
        L("dune", 0.91, 0.12, 0.72, 31, "#c0753f", "#b86c38", 0.8, 0.24),
      ],
      fog: "255, 226, 192",
      fogA: 0.4,
      light: "255, 236, 204",
      shadow: "96, 40, 18",
      vignette: 0.12,
    },
    night: {
      sky: [[0, "#060513"], [0.42, "#19143c"], [0.78, "#46305f"], [1, "#6a3f66"]],
      skyEnd: 0.68,
      body: { x: 0.7, y: 0.2, r: 0.028, color: "#f6f0e2", glow: "214, 180, 255", glowA: 0.22, glowR: 0.34, dark: "#1a1640" },
      stars: 520,
      layers: [
        L("dune", 0.6, 0.07, 1.6, 7, "#4a3a67", "#55446f", 0.4, 0.12),
        L("dune", 0.67, 0.09, 1.25, 19, "#3b2e57", "#45375f", 0.5, 0.14),
        L("dune", 0.77, 0.11, 0.95, 29, "#2d2346", "#352a50", 0.55, 0.14),
        L("dune", 0.91, 0.12, 0.72, 31, "#1f1832", "#1a1429", 0.55, 0.1),
      ],
      fog: "150, 112, 196",
      fogA: 0.2,
      light: "222, 200, 255",
      shadow: "8, 4, 18",
      vignette: 0.24,
    },
  },
  // Valle: colinas verdes con la bruma de la mañana en las hondonadas; de noche, azul y quieto.
  valle: {
    day: {
      sky: [[0, "#5fa9d8"], [0.48, "#a9d4ea"], [0.84, "#eef0dc"], [1, "#f5f0d8"]],
      skyEnd: 0.66,
      body: { x: 0.62, y: 0.19, r: 0.03, color: "#fffbef", glow: "255, 246, 222", glowA: 0.55, glowR: 0.42 },
      stars: 0,
      layers: [
        L("hill", 0.57, 0.09, 1.7, 5, "#9dc0b0", "#b5d0c2"),
        L("hill", 0.65, 0.1, 1.45, 13, "#83b18a", "#99c09c"),
        L("hill", 0.75, 0.11, 1.2, 17, "#679c60", "#7aab72", 0, 0, 4, "round"),
        L("hill", 0.86, 0.11, 1.0, 43, "#4d8244", "#5a8f4f", 0, 0, 7, "round"),
        L("hill", 0.97, 0.07, 0.9, 47, "#386833", "#2f5a2c"),
      ],
      fog: "246, 249, 240",
      fogA: 0.66,
      light: "255, 252, 224",
      shadow: "18, 48, 28",
      vignette: 0.12,
    },
    night: {
      sky: [[0, "#040c18"], [0.42, "#0d203c"], [0.8, "#1f3d5c"], [1, "#2c4e6e"]],
      skyEnd: 0.66,
      body: { x: 0.3, y: 0.21, r: 0.03, color: "#f2f2ea", glow: "170, 206, 255", glowA: 0.24, glowR: 0.36, dark: "#0f1f38" },
      stars: 380,
      layers: [
        L("hill", 0.57, 0.09, 1.7, 5, "#1e3b4c", "#25465a"),
        L("hill", 0.65, 0.1, 1.45, 13, "#183243", "#1e3c4f"),
        L("hill", 0.75, 0.11, 1.2, 17, "#132938", "#183142", 0, 0, 4, "round"),
        L("hill", 0.86, 0.11, 1.0, 43, "#0e202d", "#122735", 0, 0, 7, "round"),
        L("hill", 0.97, 0.07, 0.9, 47, "#091721", "#07121a"),
      ],
      fog: "118, 158, 204",
      fogA: 0.22,
      light: "190, 214, 255",
      shadow: "2, 8, 14",
      vignette: 0.24,
    },
  },
};

/** Generador pseudoaleatorio con semilla (mulberry32): determinista y rápido. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido de valor 1D, suave (smoothstep entre 256 valores al azar en [-1, 1]). */
function valueNoise(seed: number): (x: number) => number {
  const r = rng(seed);
  const table = Float64Array.from({ length: 256 }, () => r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[i & 255] ?? 0;
    const b = table[(i + 1) & 255] ?? 0;
    return a + (b - a) * f * f * (3 - 2 * f);
  };
}

/** Una duna: sube despacio (barlovento) y cae de golpe tras la cresta (sotavento). */
function duneShape(t: number): number {
  const s = t - Math.floor(t);
  const k = 0.66;
  return s < k ? Math.sin(((s / k) * Math.PI) / 2) ** 1.5 : Math.cos((((s - k) / (1 - k)) * Math.PI) / 2);
}

/**
 * Perfil de una capa: para cada `x` (en alturas de pantalla desde el centro) la altura relativa en [0, 1]. Crestas
 * (ruido «ridged»: picos afilados), dunas (asimétricas, con el paso y la altura variando) o colinas (fbm suave).
 */
export function profile(kind: Kind, seed: number, freq: number, xs: ArrayLike<number>): Float64Array {
  const n = valueNoise(seed);
  const out = new Float64Array(xs.length);
  for (let i = 0; i < xs.length; i++) {
    const x = (xs[i] ?? 0) * freq + 40;
    let v = 0;
    if (kind === "ridge") {
      // La forma: dos octavas de ruido «ridged» (picos afilados, valles redondos); encima, un detalle pequeño de fbm.
      let a = 1;
      let f = 1;
      let sum = 0;
      for (let o = 0; o < 2; o++) {
        const r = 1 - Math.abs(n(x * f + o * 17.3));
        v += r ** 1.7 * a;
        sum += a;
        a *= 0.45;
        f *= 2.1;
      }
      v /= sum;
      let d = 0;
      a = 1;
      f = 4.3;
      sum = 0;
      for (let o = 0; o < 3; o++) {
        d += n(x * f + 31 + o * 5.7) * a;
        sum += a;
        a *= 0.5;
        f *= 2.05;
      }
      v += 0.07 * (d / sum);
    } else if (kind === "dune") {
      const m = 0.62 + 0.38 * (0.5 + 0.5 * n(x * 0.55 + 3.1));
      const t1 = duneShape(x + 0.3 * n(x * 0.8 + 9.7));
      const t2 = duneShape(x * 2.3 + 0.4 + 0.25 * n(x * 1.6 + 1.3));
      v = m * (0.78 * t1 + 0.22 * t2);
    } else {
      let a = 1;
      let f = 1;
      let sum = 0;
      for (let o = 0; o < 3; o++) {
        v += n(x * f + o * 7.1) * a;
        sum += a;
        a *= 0.42;
        f *= 2.2;
      }
      v = 0.5 + 0.5 * (v / sum);
    }
    out[i] = Math.min(1, Math.max(0, v));
  }
  return out;
}

const TAU = Math.PI * 2;

let grainTile: HTMLCanvasElement | OffscreenCanvas | null = null;

/** Un lienzo auxiliar de `w`×`h`: de la página o, dentro del worker, uno fuera de pantalla (`null` si no hay ninguno). */
function surface(w: number, h: number): Ctx2D | null {
  if (typeof document !== "undefined") {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    return el.getContext("2d");
  }
  return typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h).getContext("2d") : null;
}

/** El azulejo del grano, de 128 px. */
function grainCanvas(): HTMLCanvasElement | OffscreenCanvas | null {
  const size = 128;
  const g = surface(size, size);
  if (!g) return null;
  const img = g.createImageData(size, size);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 96;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return g.canvas;
}

function grain(ctx: Ctx2D, w: number, h: number, alpha: number) {
  grainTile ??= grainCanvas();
  if (!grainTile) return;
  const p = ctx.createPattern(grainTile, "repeat");
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function stars(ctx: Ctx2D, w: number, h: number, s: Scene, seed: number, scale: number) {
  const horizon = (s.layers[0]?.base ?? 0.6) * h;
  const r = rng(seed);
  const count = Math.round((s.stars * w * h) / 1e6 / (scale * scale));
  ctx.save();
  ctx.fillStyle = "#fff";
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() ** 1.35 * horizon;
    const big = r() < 0.035;
    const rad = (big ? 1.1 + r() * 0.7 : 0.35 + r() ** 3 * 0.9) * scale;
    // Más tenues cerca del horizonte, donde la luz del cielo las apaga.
    ctx.globalAlpha = (0.25 + r() * 0.7) * (1 - 0.65 * (y / horizon) ** 2);
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
    if (big) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 6);
      g.addColorStop(0, "rgba(210, 222, 255, 0.35)");
      g.addColorStop(1, "rgba(210, 222, 255, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad * 6, y - rad * 6, rad * 12, rad * 12);
      ctx.fillStyle = "#fff";
    }
  }
  ctx.restore();

  if (!s.milky) return;
  // La Vía Láctea: una franja inclinada de luz difusa con estrellas diminutas apretadas dentro.
  ctx.save();
  ctx.translate(w * 0.42, horizon * 0.62);
  ctx.rotate(-0.42);
  const len = Math.hypot(w, h);
  const bw = h * 0.16;
  const band = ctx.createLinearGradient(0, -bw, 0, bw);
  band.addColorStop(0, "rgba(170, 182, 255, 0)");
  band.addColorStop(0.5, "rgba(178, 190, 255, 0.11)");
  band.addColorStop(1, "rgba(170, 182, 255, 0)");
  ctx.fillStyle = band;
  ctx.fillRect(-len / 2, -bw, len, bw * 2);
  ctx.fillStyle = "#fff";
  const dense = Math.round(count * 0.9);
  for (let i = 0; i < dense; i++) {
    const x = (r() - 0.5) * len;
    const y = (r() + r() + r() - 1.5) * bw * 0.55;
    ctx.globalAlpha = 0.12 + r() * 0.35;
    ctx.fillRect(x, y, 0.8 * scale, 0.8 * scale);
  }
  ctx.restore();
}

function celestial(ctx: Ctx2D, w: number, h: number, b: Body) {
  // En vertical (teléfono) el cielo de en medio es de los iconos: el sol o la luna suben tras la tarjeta de arriba.
  const x = b.x * w;
  const y = (h > w ? Math.min(b.y, 0.115) : b.y) * h;
  const r = b.r * h;
  const R = b.glowR * h;
  const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, R);
  halo.addColorStop(0, `rgba(${b.glow}, ${b.glowA})`);
  halo.addColorStop(0.3, `rgba(${b.glow}, ${b.glowA * 0.32})`);
  halo.addColorStop(1, `rgba(${b.glow}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);

  // Disco y sombra con rellenos de trazado, que suavizan el borde en cualquier lienzo: `clip()` no lo suaviza en uno
  // fuera de pantalla (el del worker) y dejaría el contorno en escalera.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (b.dark) {
    // Luna menguante: el disco y, donde lo tapa otro disco desplazado, el color del cielo con un poco de luz cenicienta.
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = b.dark;
    lens(ctx, x, y, r, x + r * 0.42, y - r * 0.24, r * 0.92);
    ctx.fill();
  } else {
    const disc = ctx.createRadialGradient(x, y, 0, x, y, r);
    disc.addColorStop(0, b.color);
    disc.addColorStop(0.8, b.color);
    disc.addColorStop(1, `rgba(${b.glow}, 0.9)`);
    ctx.fillStyle = disc;
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Traza la intersección de dos círculos que se cortan (A en `ax, ay` de radio `ra`, B en `bx, by` de radio `rb`): el arco
 * de A que cae dentro de B, que mira hacia B, y luego el de B dentro de A, que mira hacia A.
 */
function lens(ctx: Ctx2D, ax: number, ay: number, ra: number, bx: number, by: number, rb: number) {
  const d = Math.hypot(bx - ax, by - ay);
  const phi = Math.atan2(by - ay, bx - ax);
  const a = (ra * ra - rb * rb + d * d) / (2 * d); // de A a la cuerda común, sobre la recta de los centros
  const half = Math.sqrt(Math.max(0, ra * ra - a * a)); // media cuerda
  const ta = Math.atan2(half, a);
  const tb = Math.atan2(half, a - d);
  ctx.beginPath();
  ctx.arc(ax, ay, ra, phi + ta, phi - ta, true);
  ctx.arc(bx, by, rb, phi - tb, phi + tb, true);
  ctx.closePath();
}

/** Banda de niebla detrás de la capa `layer`: nace sobre sus cumbres y se espesa hacia su pie. */
function fogBand(ctx: Ctx2D, w: number, h: number, layer: Layer, fog: string, alpha: number) {
  const top = (layer.base - layer.amp * 1.15) * h;
  const bottom = (layer.base + 0.03) * h;
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, `rgba(${fog}, 0)`);
  g.addColorStop(0.62, `rgba(${fog}, ${alpha * 0.7})`);
  g.addColorStop(1, `rgba(${fog}, ${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, w, bottom - top);
}

function drawLayer(ctx: Ctx2D, softClip: boolean, w: number, h: number, layer: Layer, s: Scene, xs: Float64Array, X: Float64Array, scale: number) {
  const v = profile(layer.kind, layer.seed, layer.freq, X);
  const ys = new Float64Array(xs.length);
  let crest = h;
  for (let i = 0; i < xs.length; i++) {
    const y = (layer.base - layer.amp * (v[i] ?? 0)) * h;
    ys[i] = y;
    if (y < crest) crest = y;
  }
  // La piel de la capa: el degradado del cuerpo, el claroscuro por facetas y, hacia el pie, el color propio de la capa
  // que vuelve a cubrirlo todo (el claroscuro se desvanece, sin cortes rectos).
  const top = Math.max(0, Math.floor(crest) - 2);
  const paintSkin = (g: Ctx2D) => {
    const body = g.createLinearGradient(0, crest, 0, h);
    body.addColorStop(0, layer.top);
    body.addColorStop(1, layer.bottom);
    g.fillStyle = body;
    g.fillRect(0, top, w, h - top);
    if (layer.shade > 0) facets(g, h, layer, s, xs, ys, crest);
    const fade = g.createLinearGradient(0, crest, 0, (layer.base + 0.06) * h);
    fade.addColorStop(0, hexA(layer.bottom, 0));
    fade.addColorStop(0.55, hexA(layer.bottom, 0.18));
    fade.addColorStop(1, hexA(layer.bottom, 0.92));
    g.fillStyle = fade;
    g.fillRect(0, crest, w, h - crest);
  };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i < xs.length; i++) ctx.lineTo(xs[i] ?? 0, ys[i] ?? h);
  ctx.lineTo(w, h);
  ctx.closePath();
  // En un canvas de la página `clip()` suaviza la cresta y basta. En uno fuera de pantalla (el del worker) la dejaría en
  // escalera: ahí la piel se pinta en un lienzo aparte, del alto de la capa, y entra por el perfil con un solo relleno.
  const band = softClip ? null : surface(w, h - top);
  let fill: CanvasPattern | null = null;
  if (band) {
    band.translate(0, -top);
    paintSkin(band);
    fill = ctx.createPattern(band.canvas, "no-repeat");
  }
  if (fill) {
    ctx.translate(0, top); // el patrón empieza en la fila `top`; el perfil ya trazado no se mueve
    ctx.fillStyle = fill;
    ctx.fill();
  } else {
    ctx.clip();
    paintSkin(ctx);
  }
  ctx.restore();

  // Bosquecillos sobre la cresta, del color de la capa: grupos de 2 a 6 árboles de alturas distintas.
  if (layer.trees > 0) {
    const r = rng(layer.seed * 13 + 5);
    const k = h / 900; // tamaño relativo a la altura de la pantalla
    const step = (xs[1] ?? 1) - (xs[0] ?? 0);
    const chance = (layer.trees * step) / (1000 * scale);
    ctx.save();
    ctx.fillStyle = layer.top;
    for (let i = 1; i < xs.length - 1; i++) {
      if (r() > chance) continue;
      const count = 2 + Math.floor(r() * 5);
      let x = xs[i] ?? 0;
      for (let t = 0; t < count; t++) {
        const at = Math.min(xs.length - 1, Math.max(0, Math.round(x / step)));
        const y = (ys[at] ?? h) + 2 * k;
        ctx.beginPath();
        if (layer.grove === "pine") {
          const th = (13 + r() * 15) * k;
          const tw = th * (0.36 + r() * 0.1);
          ctx.moveTo(x, y - th);
          ctx.lineTo(x + tw / 2, y);
          ctx.lineTo(x - tw / 2, y);
          ctx.closePath();
          x += tw * (0.55 + r() * 0.3);
        } else {
          const rad = (5 + r() * 6) * k;
          ctx.ellipse(x, y - rad * 0.75, rad, rad * 0.92, 0, 0, TAU);
          x += rad * (1.2 + r() * 0.5);
        }
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Filo de luz en la cresta.
  if (layer.rim > 0) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < xs.length; i++) {
      if (i === 0) ctx.moveTo(xs[i] ?? 0, ys[i] ?? h);
      else ctx.lineTo(xs[i] ?? 0, ys[i] ?? h);
    }
    ctx.lineWidth = 1.1 * scale;
    ctx.strokeStyle = `rgba(${s.light}, ${layer.rim})`;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Claroscuro por facetas, como en una ilustración: cada cumbre grande tiene su cara en sombra (del lado contrario a la
 * luz, de la cumbre al valle siguiente) y una cara clara del otro lado. Cada faceta es un polígono que baja de la
 * cumbre por una arista quebrada hasta un vértice bajo el valle; el perfil de la capa pone el borde de arriba y el
 * fundido del pie lo desvanece. Las cumbres salen de un perfil suavizado, con supresión de no máximos (una por tramo).
 */
function facets(ctx: Ctx2D, h: number, layer: Layer, s: Scene, xs: Float64Array, ys: Float64Array, crest: number) {
  const n = ys.length;
  const step = (xs[1] ?? 1) - (xs[0] ?? 0);
  const win = Math.max(2, Math.round((0.012 * h) / step));
  const sm = new Float64Array(n);
  let acc = 0;
  for (let i = 0; i < n + win; i++) {
    if (i < n) acc += ys[i] ?? 0;
    if (i - 2 * win - 1 >= 0) acc -= ys[i - 2 * win - 1] ?? 0;
    const c = i - win;
    if (c >= 0 && c < n) sm[c] = acc / (Math.min(n - 1, i) - Math.max(0, i - 2 * win) + 1);
  }
  const reach = Math.max(3, Math.round((0.07 * h) / step));
  const peaks: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const y = sm[i] ?? 0;
    let top = true;
    for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach) && top; j++) if ((sm[j] ?? 0) < y || ((sm[j] ?? 0) === y && j < i)) top = false;
    if (top) peaks.push(i);
  }
  if (peaks.length === 0) return;
  // El punto más bajo del perfil real entre dos índices.
  const valley = (a: number, b: number) => {
    let best = a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if ((ys[i] ?? 0) > (ys[best] ?? 0)) best = i;
    return best;
  };
  const side = s.body.x < 0.5 ? 1 : -1; // hacia dónde cae la sombra
  const r = rng(layer.seed * 7 + 1);
  const foot = (layer.base + 0.07) * h;
  const facet = (p: number, v: number, fill: string) => {
    const px = xs[p] ?? 0;
    const py = ys[p] ?? 0;
    const vx = xs[v] ?? 0;
    const vy = ys[v] ?? 0;
    const span = Math.abs(vx - px);
    if (span < step * 2) return;
    const dir = Math.sign(vx - px);
    ctx.beginPath();
    ctx.moveTo(px, crest - 2);
    ctx.lineTo(vx, crest - 2);
    if (layer.kind === "dune") {
      // Cara de sotavento de una duna: una media luna bajo la cresta, del filo al seno, con el vientre hacia abajo.
      ctx.lineTo(vx, vy);
      ctx.quadraticCurveTo(px + (vx - px) * 0.3, vy + (vy - py) * 0.9 + 0.012 * h, px, py);
    } else {
      // Cara de una montaña, como en un poliedro: la cumbre, el valle y un vértice bajo la cumbre (más hondo que el
      // valle). De la cumbre a ese vértice baja una arista quebrada; del vértice se vuelve al valle en diagonal.
      const bx = px + dir * span * 0.14;
      const by = Math.min(foot, vy + (vy - py) * 1.1 + 0.01 * h);
      ctx.lineTo(vx, vy);
      ctx.lineTo(bx, by);
      for (const t of [0.7, 0.42, 0.18]) {
        ctx.lineTo(px + (bx - px) * t + (r() - 0.5) * span * 0.12, py + (by - py) * t);
      }
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const dark = `rgba(${s.shadow}, ${(0.5 * layer.shade).toFixed(3)})`;
  const lit = `rgba(${s.light}, ${(0.22 * layer.shade).toFixed(3)})`;
  peaks.forEach((p, k) => {
    const next = peaks[k + side];
    const prev = peaks[k - side];
    const shadowEnd = next === undefined ? (side > 0 ? n - 1 : 0) : next;
    const litEnd = prev === undefined ? (side > 0 ? 0 : n - 1) : prev;
    facet(p, valley(p, shadowEnd), dark);
    if (layer.kind !== "dune") facet(p, valley(p, litEnd), lit);
  });
}

function hexA(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export type PaintOptions = {
  /** Píxeles del canvas por píxel CSS (para que estrellas y filos midan lo mismo con cualquier densidad). */
  scale?: number;
  /** Grano fino; en las miniaturas no se nota y se omite. */
  grain?: boolean;
};

/** Pinta el fondo `id` (de día o de noche) en todo el canvas de `w`×`h` px. */
export function paintWallpaper(ctx: Ctx2D, w: number, h: number, id: WallpaperId, night: boolean, opts: PaintOptions = {}) {
  if (w < 1 || h < 1) return;
  const s = SCENES[id][night ? "night" : "day"];
  const scale = opts.scale ?? 1;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  const sky = ctx.createLinearGradient(0, 0, 0, h * s.skyEnd);
  for (const [o, c] of s.sky) sky.addColorStop(o, c);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  if (s.stars > 0) stars(ctx, w, h, s, WALLPAPERS.indexOf(id) * 101 + 3, scale);
  celestial(ctx, w, h, s.body);

  // Muestras cada ~2 px CSS; `X` en alturas de pantalla desde el centro.
  const step = Math.max(1, 2 * scale);
  const n = Math.ceil(w / step) + 2;
  const xs = new Float64Array(n);
  const X = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = Math.min(w + step, (i - 0.5) * step);
    X[i] = ((xs[i] ?? 0) - w / 2) / h;
  }
  const softClip = typeof CanvasRenderingContext2D !== "undefined" && ctx instanceof CanvasRenderingContext2D;
  s.layers.forEach((layer, i) => {
    if (i > 0) fogBand(ctx, w, h, layer, s.fog, s.fogA * (1 - (i - 1) / s.layers.length));
    drawLayer(ctx, softClip, w, h, layer, s, xs, X, scale);
  });

  if (s.vignette > 0) {
    const R = Math.hypot(w, h) / 2;
    const v = ctx.createRadialGradient(w / 2, h * 0.42, R * 0.45, w / 2, h * 0.42, R * 1.05);
    v.addColorStop(0, "rgba(0, 0, 0, 0)");
    v.addColorStop(1, `rgba(0, 0, 0, ${s.vignette})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }
  if (opts.grain !== false) grain(ctx, w, h, night ? 0.1 : 0.07);
  ctx.restore();
}

/** Puntos de las estrellas que titilan (por CSS) encima del canvas de noche: % del ancho y del alto, y su retraso. */
export function twinkles(id: WallpaperId, count = 14): readonly { x: number; y: number; delay: number; size: number }[] {
  const s = SCENES[id].night;
  const horizon = (s.layers[0]?.base ?? 0.6) - (s.layers[0]?.amp ?? 0.2);
  const r = rng(WALLPAPERS.indexOf(id) * 31 + 17);
  return Array.from({ length: count }, () => ({
    x: Math.round(r() * 1000) / 10,
    y: Math.round(r() ** 1.2 * horizon * 1000) / 10,
    delay: -Math.round(r() * 40) / 10,
    size: r() < 0.3 ? 3 : 2,
  }));
}
