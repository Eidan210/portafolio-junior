/**
 * Lo que se dibuja en las pantallas del escritorio 3D (texturas de canvas 2D).
 *
 * Cada pantalla tiene un tamaño de diseño (en «píxeles de diseño») y se pinta escalada al tamaño real del canvas: así el
 * mismo dibujo sale nítido en 512 px (calidad baja) y en 1024 px (alta), y el texto del monitor, de ~9 px en pantalla,
 * se lee. El monitor principal teclea el archivo de perfil; la pantalla vertical lleva el icono de la mascota, dibujado con
 * formas suaves a partir de las partes que `clawdShape.ts` lee del sprite.
 */
import { analyzeClawd } from "@/scene/clawdShape";
import githubStats from "@/data/github-stats.json" with { type: "json" };
import { pick } from "@/i18n/lang";
import type { Cell } from "@/scene/ctx";

export type ScreenKind = "monitor" | "tablet";

/** Tamaño de diseño de cada pantalla; la proporción es la del plano 3D que la lleva. */
export const SCREEN_DESIGN: Record<ScreenKind, { w: number; h: number }> = {
  monitor: { w: 512, h: 320 },
  tablet: { w: 400, h: 505 },
};

const IDE = pick({
  es: { rol: 'rol: "Dev Junior"', repos: "repos", ingles: "ingles", disponible: "disponible", errores: "0 errores", portafolio: "portafolio" },
  en: { rol: 'role: "Junior Dev"', repos: "repos", ingles: "english", disponible: "available", errores: "0 errors", portafolio: "portfolio" },
});

const MONITOR_LINES: readonly (readonly [string, string])[] = [
  ["#d97757", "const eidan = {"],
  ["#9fd28a", `  ${IDE.rol},`],
  ["#8ab4f8", '  base: "Floridablanca",'],
  ["#9fd28a", `  ${IDE.repos}: ${githubStats.repos},`],
  ["#8ab4f8", `  ${IDE.ingles}: "B2 → C1",`],
  ["#9fd28a", `  ${IDE.disponible}: true,`],
  ["#d97757", "} satisfies Dev;"],
];
export const MONITOR_TOTAL = MONITOR_LINES.reduce((n, l) => n + l[1].length, 0);

const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Dibuja el IDE oscuro del monitor con `typed` caracteres escritos (Infinity = el archivo completo). */
export function paintMonitor(g: CanvasRenderingContext2D, w: number, h: number, typed: number, cursorOn: boolean): void {
  const { w: dw, h: dh } = SCREEN_DESIGN.monitor;
  g.setTransform(w / dw, 0, 0, h / dh, 0, 0);
  g.fillStyle = "#1c1b19";
  g.fillRect(0, 0, dw, dh);
  // Barra de título con los tres botones de macOS.
  g.fillStyle = "#2a2825";
  g.fillRect(0, 0, dw, 30);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(18 + i * 20, 15, 6, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = "#8a867f";
  g.font = `600 13px ${MONO}`;
  g.fillText("eidan.ts", 214, 20);
  // Barra de estado.
  g.fillStyle = "#d97757";
  g.fillRect(0, dh - 22, dw, 22);
  g.fillStyle = "#1c1b19";
  g.font = `700 12px ${MONO}`;
  g.fillText(`main   ✓ ${IDE.errores}   TypeScript`, 12, dh - 7);

  const LH = 34;
  const TOP = 76;
  g.font = `700 23px ${MONO}`;
  let left = typed;
  // El cursor espera en la línea siguiente cuando el archivo está completo, y al final de lo escrito mientras se teclea.
  let cx = 54;
  let cy = TOP + MONITOR_LINES.length * LH - 22;
  if (typed < MONITOR_TOTAL) cy = TOP - 22;
  for (let i = 0; i < MONITOR_LINES.length; i++) {
    const line = MONITOR_LINES[i];
    if (!line || left <= 0) break;
    const shown = line[1].slice(0, left);
    left -= line[1].length;
    g.fillStyle = "#6b6760";
    g.font = `600 15px ${MONO}`;
    g.fillText(String(i + 1), 18, TOP + i * LH);
    g.font = `700 23px ${MONO}`;
    g.fillStyle = line[0];
    g.fillText(shown, 54, TOP + i * LH);
    if (typed < MONITOR_TOTAL) {
      cx = 54 + g.measureText(shown).width;
      cy = TOP + i * LH - 22;
    }
  }
  if (cursorOn) {
    g.fillStyle = "#d97757";
    g.fillRect(cx + 2, cy, 12, 26);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

/** Monitor vertical: la mascota como icono de app, dibujada con formas redondeadas (cuerpo, brazos, patas, ojos con brillo). */
export function paintTablet(g: CanvasRenderingContext2D, w: number, h: number, icon: readonly Cell[], buddy = false): void {
  const { w: dw, h: dh } = SCREEN_DESIGN.tablet;
  g.setTransform(w / dw, 0, 0, h / dh, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, dh);
  bg.addColorStop(0, "#2d2a26");
  bg.addColorStop(1, "#1b1a18");
  g.fillStyle = bg;
  g.fillRect(0, 0, dw, dh);
  g.fillStyle = "#8a867f";
  g.font = `700 15px ${MONO}`;
  g.fillText("9:41", 20, 30);
  g.fillText("●●●", dw - 62, 30);
  // Icono de app: baldosa redondeada con la mascota.
  const tile = 250;
  const tx = (dw - tile) / 2;
  const ty = 70;
  const grd = g.createLinearGradient(tx, ty, tx, ty + tile);
  grd.addColorStop(0, "#f08a66");
  grd.addColorStop(1, "#c4603f");
  g.fillStyle = grd;
  roundRect(g, tx, ty, tile, tile, 56);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(g, tx + 6, ty + 6, tile - 12, tile / 2, 50);
  g.fill();
  // La mascota se recorta a su caja, se centra en la baldosa y se dibuja con formas suaves: cuerpo redondeado, brazos y
  // patas en píldora, ojos en óvalo con su brillo, los demás rasgos como trazos de punta redonda y un rubor en las mejillas.
  if (icon.length) {
    const cols = icon.map((c) => c.c);
    const rows = icon.map((c) => c.r);
    const minC = Math.min(...cols);
    const minR = Math.min(...rows);
    const cw = Math.max(...cols) - minC + 1;
    const ch = Math.max(...rows) - minR + 1;
    const cell = Math.min((tile * 0.72) / cw, (tile * 0.64) / ch);
    const gx = tx + (tile - cw * cell) / 2 - minC * cell;
    const gy = ty + (tile - ch * cell) / 2 - minR * cell + 2;
    const shape = analyzeClawd(icon);
    const hex = (rgb: number) => `#${rgb.toString(16).padStart(6, "0")}`;
    const px = (c: number) => gx + (c + 0.5) * cell;
    const py = (r: number) => gy + (r + 0.5) * cell;
    const { c0, c1, r0, r1, rgb } = shape.body;
    g.fillStyle = hex(rgb);
    for (const leg of shape.legs) {
      roundRect(g, gx + leg.c * cell + cell * 0.1, gy + leg.r0 * cell - cell * 0.4, cell * 0.8, (leg.r1 - leg.r0 + 1) * cell + cell * 0.4, cell * 0.4);
      g.fill();
    }
    for (const arm of [shape.arms.left, shape.arms.right]) {
      if (!arm.length) continue;
      const ac = arm.map((c) => c.c);
      const ar = arm.map((c) => c.r);
      const x0 = gx + Math.min(...ac) * cell;
      const x1 = gx + (Math.max(...ac) + 1) * cell;
      const y0 = gy + Math.min(...ar) * cell;
      const y1 = gy + (Math.max(...ar) + 1) * cell;
      // El brazo entra un poco en el cuerpo (y, si va levantado, baja hasta su hombro) para que nazca de él.
      const left = Math.min(...ac) < c0;
      const raised = Math.max(...ar) < r0;
      const xa = left ? x0 : x0 - cell * 0.6;
      const xb = left ? x1 + cell * 0.6 : x1;
      roundRect(g, xa, y0, xb - xa, (raised ? gy + (r0 + 0.8) * cell : y1) - y0, Math.min(xb - xa, y1 - y0) * 0.48);
      g.fill();
    }
    roundRect(g, gx + c0 * cell, gy + r0 * cell, (c1 - c0 + 1) * cell, (r1 - r0 + 1) * cell, cell * 1.1);
    g.fill();
    // Volumen: luz arriba y algo de sombra en la panza.
    const vol = g.createLinearGradient(0, gy + r0 * cell, 0, gy + (r1 + 1) * cell);
    vol.addColorStop(0, "rgba(255, 255, 255, 0.16)");
    vol.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    vol.addColorStop(1, "rgba(60, 20, 10, 0.18)");
    g.fillStyle = vol;
    roundRect(g, gx + c0 * cell, gy + r0 * cell, (c1 - c0 + 1) * cell, (r1 - r0 + 1) * cell, cell * 1.1);
    g.fill();
    for (const st of shape.brows) {
      g.strokeStyle = hex(rgb);
      g.lineWidth = cell * 0.8;
      g.lineCap = "round";
      st.links.forEach(([i, j]) => {
        const a = st.cells[i];
        const b = st.cells[j];
        if (!a || !b) return;
        g.beginPath();
        g.moveTo(px(a.c), py(a.r));
        g.lineTo(px(b.c), py(b.r));
        g.stroke();
      });
    }
    // Rubor bajo los ojos, a los lados.
    const eyeBottom = Math.max(-1, ...shape.face.map((st) => st.box.r1));
    if (eyeBottom >= 0 && !buddy) {
      for (const cx of [px(c0 + 0.6), px(c1 - 0.6)]) {
        const cy = py(Math.min(eyeBottom + 0.9, r1 - 1.3));
        const blush = g.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.9);
        blush.addColorStop(0, "rgba(255, 140, 150, 0.7)");
        blush.addColorStop(1, "rgba(255, 140, 150, 0)");
        g.fillStyle = blush;
        g.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
      }
    }
    const ink = (strokes: typeof shape.face, color: string) => {
      g.fillStyle = color;
      g.strokeStyle = color;
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const st of strokes) {
        const { c0: a0, c1: a1, r0: b0, r1: b1 } = st.box;
        if (st.solid && b1 > b0) {
          // Ojo: un óvalo con su brillo.
          const ex = ((a1 - a0 + 1) * cell) / 2;
          const ey = ((b1 - b0 + 1) * cell) / 2;
          const ox = gx + (a0 + (a1 - a0 + 1) / 2) * cell;
          const oy = gy + (b0 + (b1 - b0 + 1) / 2) * cell;
          g.beginPath();
          g.ellipse(ox, oy, ex * 0.9, ey * 0.94, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "rgba(255, 255, 255, 0.9)";
          g.beginPath();
          g.arc(ox - ex * 0.32, oy - ey * 0.4, Math.min(ex, ey) * 0.32, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = color;
          continue;
        }
        g.lineWidth = cell * 0.86;
        const linked = new Set<number>();
        st.links.forEach(([i, j]) => {
          const a = st.cells[i];
          const b = st.cells[j];
          if (!a || !b) return;
          linked.add(i);
          linked.add(j);
          g.beginPath();
          g.moveTo(px(a.c), py(a.r));
          g.lineTo(px(b.c), py(b.r));
          g.stroke();
        });
        st.cells.forEach((c, i) => {
          if (linked.has(i)) return;
          g.beginPath();
          g.arc(px(c.c), py(c.r), cell * 0.43, 0, Math.PI * 2);
          g.fill();
        });
      }
    };
    if (buddy) {
      g.fillStyle = "#1a1513";
      const mid = gx + ((c0 + c1 + 1) / 2) * cell;
      const half = ((c1 - c0 + 1) / 2) * cell;
      const ojoY = gy + (r0 + (r1 - r0 + 1) * 0.4) * cell;
      for (const s of [-1, 1]) {
        roundRect(g, mid + s * half * 0.5 - cell * 0.7, ojoY - cell * 0.9, cell * 1.4, cell * 1.8, cell * 0.14);
        g.fill();
      }
    } else ink(shape.face, "#1a1513");
    ink(shape.glyphs, "#2a2724");
  }
  g.fillStyle = "#f5f3ee";
  g.font = `800 34px ${MONO}`;
  g.textAlign = "center";
  g.fillText(buddy ? "Buddy" : "Clawd", dw / 2, ty + tile + 62);
  g.fillStyle = "#8a867f";
  g.font = `600 17px ${MONO}`;
  g.fillText(buddy ? IDE.portafolio : `${IDE.portafolio} · buddy`, dw / 2, ty + tile + 92);
  // Tres filas de estado.
  g.textAlign = "left";
  [0, 1, 2].forEach((i) => {
    const y = ty + tile + 124 + i * 34;
    g.fillStyle = "#3a3733";
    roundRect(g, 46, y, dw - 92, 12, 6);
    g.fill();
    g.fillStyle = ["#d97757", "#3ddc84", "#58b8ff"][i] ?? "#d97757";
    roundRect(g, 46, y, (dw - 92) * [0.82, 0.64, 0.9][i]!, 12, 6);
    g.fill();
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
}
