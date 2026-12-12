/**
 * Lo que flota por la página con los temas Halloween y Normal, el equivalente ligero de la nevada de Navidad: hojas secas
 * que caen meciéndose y algún murciélago que cruza (Halloween), o luciérnagas que suben despacio y se encienden y apagan
 * (Normal).
 *
 * Pensado para el iPhone: un único lienzo fijo del tamaño de la vista (como la nevada, `@/lib/snow-canvas`), a no más de
 * 2 píxeles por punto, con unas pocas piezas (entre 10 y 26 según el ancho) dibujadas desde un atlas pequeño que se pinta
 * una sola vez. Va a 30 cuadros por segundo, se detiene con la pestaña oculta y mientras la escena 3D tapa la ventana
 * (`html[data-scene-covered]`), y con movimiento reducido no existe. Sin clics y fuera del árbol de accesibilidad.
 */
import { useEffect, useRef } from "react";
import { useBuddyMotion } from "@/buddy/BuddyProvider";

export type DriftTheme = "halloween" | "normal";

/** Pixel-art de cada pieza: `.` transparente, cada letra un color de `INK`. */
const SPRITES: Record<DriftTheme, readonly (readonly string[])[]> = {
  halloween: [
    // Hojas de arce y de roble en naranja, rojo, amarillo y marrón.
    ["..O..", ".OOO.", "OOoOO", ".OoO.", "..n.."],
    ["..R..", ".RRR.", "RRrRR", ".RrR.", "..n.."],
    [".Y.", "YyY", "YyY", ".n."],
    [".N.", "NnN", "NnN", ".n."],
  ],
  normal: [
    // Pétalos rosas y blancos.
    [".P.", "PpP", ".P."],
    [".W.", "WwW", ".W."],
  ],
};

const BAT = ["P.....P", "PP.p.PP", ".PpYpP.", "..ppp..", "...p..."];

const INK: Record<string, string> = {
  O: "#e8822d",
  o: "#b8561a",
  R: "#c0392b",
  r: "#8e1b1b",
  Y: "#f2c94c",
  y: "#c9952a",
  N: "#9a6a3a",
  n: "#5a3418",
  P: "#8a5cc2",
  p: "#5a3a8a",
  W: "#faf9f5",
  w: "#e2ded4",
};

/** Lado de una celda del pixel-art, en px CSS. */
const CELL = 2.5;
/** Cuadros por segundo: de sobra para piezas que se mueven despacio, y la mitad de trabajo que a 60. */
const FPS = 30;

type Piece = {
  /** Índice en el atlas (−1: luciérnaga). */
  sprite: number;
  x: number;
  y: number;
  /** Velocidad vertical (px/s; negativa sube) y vaivén (amplitud px, frecuencia rad/s, fase). */
  vy: number;
  amp: number;
  freq: number;
  phase: number;
  /** Giro (rad/s) de las hojas. */
  spin: number;
  scale: number;
};

/** Generador determinista: las mismas piezas en cada carga, sin depender de `Math.random`. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Dibuja una cuadrícula de letras en el contexto, con su esquina en (x, y). */
function paint(ctx: CanvasRenderingContext2D, grid: readonly string[], x: number, y: number, cell: number) {
  grid.forEach((row, gy) => {
    [...row].forEach((ch, gx) => {
      const color = INK[ch];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x + gx * cell, y + gy * cell, cell, cell);
    });
  });
}

export function ThemeDrift({ theme }: { theme: DriftTheme }) {
  const { reducedMotion } = useBuddyMotion();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sprites = SPRITES[theme];

    // Atlas: cada pieza una vez, a la densidad del lienzo. Las luciérnagas son un halo con su punto.
    const atlas = document.createElement("canvas");
    const slot = Math.ceil(9 * CELL * dpr);
    atlas.width = slot * (sprites.length + 2);
    atlas.height = slot;
    const actx = atlas.getContext("2d");
    if (!actx) return;
    sprites.forEach((grid, i) => paint(actx, grid, i * slot, 0, CELL * dpr));
    const glow = sprites.length * slot;
    const g = actx.createRadialGradient(glow + slot / 2, slot / 2, 0, glow + slot / 2, slot / 2, slot / 2);
    g.addColorStop(0, "rgb(255 236 150 / 1)");
    g.addColorStop(0.18, "rgb(242 201 76 / 0.9)");
    g.addColorStop(0.45, "rgb(242 201 76 / 0.22)");
    g.addColorStop(1, "rgb(242 201 76 / 0)");
    actx.fillStyle = g;
    actx.fillRect(glow, 0, slot, slot);
    const batSlot = (sprites.length + 1) * slot;
    paint(actx, BAT, batSlot, Math.round(slot / 4), CELL * dpr * 0.9);

    let w = 0;
    let h = 0;
    let pieces: Piece[] = [];
    const seed = () => {
      const rand = rng(theme === "halloween" ? 31 : 7);
      const count = Math.round(Math.min(26, Math.max(10, w / 55)));
      pieces = Array.from({ length: count }, (_, i) => {
        const firefly = theme === "normal" && i % 3 !== 0;
        return {
          sprite: firefly ? -1 : i % sprites.length,
          x: rand() * w,
          y: rand() * h,
          vy: firefly ? -(6 + rand() * 10) : theme === "halloween" ? 18 + rand() * 22 : 10 + rand() * 12,
          amp: 10 + rand() * 24,
          freq: 0.4 + rand() * 0.6,
          phase: rand() * Math.PI * 2,
          spin: (rand() - 0.5) * 2.4,
          scale: 0.7 + rand() * 0.5,
        };
      });
    };
    /** El lienzo mide lo que ocupa (la vista grande, `100lvh`): las barras de Safari al bajar no lo cambian. */
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(box.width));
      h = Math.max(1, Math.round(box.height));
      canvas.width = Math.round(nw * dpr);
      canvas.height = Math.round(h * dpr);
      // Solo un ancho nuevo (girar el teléfono, cambiar la ventana) reparte las piezas otra vez.
      if (nw !== w) {
        w = nw;
        seed();
      }
    };
    resize();

    const html = document.documentElement;
    let raf = 0;
    let last = 0;
    let prev = performance.now();
    const t0 = prev;
    const frame = (now: number) => {
      raf = 0;
      if (document.hidden || html.hasAttribute("data-scene-covered")) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / FPS - 2) return;
      last = now;
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const t = (now - t0) / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.y += p.vy * dt;
        if (p.vy > 0 && p.y > h + 20) {
          p.y = -20;
          p.x = Math.random() * w;
        } else if (p.vy < 0 && p.y < -20) {
          p.y = h + 20;
          p.x = Math.random() * w;
        }
        const x = (p.x + Math.sin(t * p.freq + p.phase) * p.amp) * dpr;
        const y = p.y * dpr;
        if (p.sprite < 0) {
          // Luciérnaga: se enciende y se apaga a su ritmo.
          ctx.globalAlpha = 0.25 + 0.75 * Math.max(0, Math.sin(t * p.freq * 2.2 + p.phase));
          ctx.setTransform(p.scale, 0, 0, p.scale, x, y);
          ctx.drawImage(atlas, glow, 0, slot, slot, -slot / 2, -slot / 2, slot, slot);
        } else {
          ctx.globalAlpha = theme === "halloween" ? 0.85 : 0.75;
          const a = t * p.spin + p.phase;
          ctx.setTransform(Math.cos(a) * p.scale, Math.sin(a) * p.scale, -Math.sin(a) * p.scale, Math.cos(a) * p.scale, x, y);
          ctx.drawImage(atlas, p.sprite * slot, 0, slot, slot, -slot / 2, -slot / 2, slot, slot);
        }
      }
      if (theme === "halloween") {
        // Dos murciélagos cruzan de lado a lado, cada uno a su ritmo, con un aleteo (escala vertical).
        for (const [period, offset, row] of [[19, 0, 0.18], [27, 11, 0.42]] as const) {
          const k = ((t + offset) % period) / period;
          const x = (-60 + k * (w + 120)) * dpr;
          const y = (h * row + Math.sin(t * 2.1 + offset) * 14) * dpr;
          ctx.globalAlpha = 0.9;
          ctx.setTransform(1, 0, 0, 0.75 + 0.25 * Math.abs(Math.sin(t * 9 + offset)), x, y);
          ctx.drawImage(atlas, batSlot, 0, slot, slot, -slot / 2, -slot / 2, slot, slot);
        }
      }
      ctx.globalAlpha = 1;
    };
    const start = () => {
      if (raf === 0 && !document.hidden && !html.hasAttribute("data-scene-covered")) {
        prev = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    start();
    const mo = new MutationObserver(start);
    mo.observe(html, { attributes: true, attributeFilter: ["data-scene-covered"] });
    document.addEventListener("visibilitychange", start);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("resize", resize);
      canvas.width = 1;
      canvas.height = 1;
    };
  }, [theme, reducedMotion]);

  if (reducedMotion) return null;
  return (
    <div className="theme-drift" data-theme={theme} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
