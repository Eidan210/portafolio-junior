/**
 * Teselas de nieve en tres profundidades para la nevada navideña (hero y resto de la página). Cada capa es un SVG que se
 * repite y cae con `transform`; con tres capas a velocidades distintas la nieve gana profundidad (paralaje) sin pintar
 * nada nuevo en cada cuadro.
 *
 *   - lejos: muchos puntos diminutos y tenues, caen despacio;
 *   - medio: cristales de tres dibujos (ramitas, placa estrellada y puntas con bolitas) y puntos medianos;
 *   - cerca: pocos cristales grandes con un halo suave, caen rápido.
 *
 * El azar es un generador con semilla fija: la misma nieve en cada carga y en cada prueba. Sin dependencias del DOM, así
 * que se prueba en Node. `XmasDecor` las pone como variables CSS (`--xmas-snow-far`, `--xmas-snow`, `--xmas-snow-near`).
 */

export type SnowLayer = "far" | "mid" | "near";

/** Lado de cada tesela (px): distinto por capa para que las repeticiones no se alineen entre sí. */
export const SNOW_TILE: Record<SnowLayer, number> = { far: 450, mid: 600, near: 900 };

/** Generador congruencial (Park-Miller): determinista y suficiente para repartir copos. */
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Un brazo por dibujo; el cristal son seis brazos girados 60°. Coordenadas para un copo de radio ~11. */
const ARMS = {
  // Dendrita: tallo con dos pares de ramitas.
  fern: "M0 0V-11M0-4l-2.6-2.4M0-4l2.6-2.4M0-7.5l-2.2-2.1M0-7.5l2.2-2.1",
  // Placa estrellada: tallo corto con punta en flecha y un hexágono en el centro (se dibuja aparte).
  plate: "M0-3.4V-10.5M0-10.5l-2-2M0-10.5l2-2M0-6.8l-1.6 1.2M0-6.8l1.6 1.2",
  // Aguja con bolita en la punta (la bolita va aparte).
  bead: "M0 0V-9M0-5l-1.8-1.6M0-5l1.8-1.6",
} as const;

const HEX = "M0-3.4L2.94-1.7L2.94 1.7L0 3.4L-2.94 1.7L-2.94-1.7Z";

function defs(): string {
  const arm = (id: keyof typeof ARMS) =>
    [0, 60, 120, 180, 240, 300].map((deg) => `<path transform='rotate(${deg})' d='${ARMS[id]}'/>`).join("");
  const beads = [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const a = ((deg - 90) * Math.PI) / 180;
      return `<circle cx='${r1(Math.cos(a) * 10)}' cy='${r1(Math.sin(a) * 10)}' r='1.3' fill='%23faf9f5' stroke='none'/>`;
    })
    .join("");
  const stroke = "fill='none' stroke='%23faf9f5' stroke-width='1.1' stroke-linecap='round' stroke-linejoin='round'";
  return (
    `<defs>` +
    `<radialGradient id='h'><stop offset='0' stop-color='%23eaf3ff' stop-opacity='0.55'/><stop offset='1' stop-color='%23eaf3ff' stop-opacity='0'/></radialGradient>` +
    `<g id='a' ${stroke}>${arm("fern")}</g>` +
    `<g id='b' ${stroke}>${arm("plate")}<path d='${HEX}'/></g>` +
    `<g id='c' ${stroke}>${arm("bead")}${beads}</g>` +
    `</defs>`
  );
}

/** El SVG de una capa, ya con los `#` escapados (`%23`) para ir dentro de `url("data:…")`. */
export function snowTileSvg(layer: SnowLayer): string {
  const size = SNOW_TILE[layer];
  const rand = rng(layer === "far" ? 7 : layer === "mid" ? 41 : 97);
  const parts: string[] = [];
  /** Coloca algo dentro de la tesela, repitiéndolo al otro lado si toca un borde, para que la costura no se note. */
  const place = (x: number, y: number, pad: number, draw: (x: number, y: number) => string) => {
    for (const dx of [0, -size, size]) {
      for (const dy of [0, -size, size]) {
        const px = x + dx;
        const py = y + dy;
        if (px < -pad || px > size + pad || py < -pad || py > size + pad) continue;
        parts.push(draw(r1(px), r1(py)));
      }
    }
  };

  if (layer === "far") {
    for (let i = 0; i < 70; i++) {
      const r = r1(0.5 + rand() * 0.8);
      const o = r1(0.3 + rand() * 0.35);
      place(rand() * size, rand() * size, 2, (x, y) => `<circle cx='${x}' cy='${y}' r='${r}' opacity='${o}'/>`);
    }
    return wrap(size, `<g fill='%23faf9f5'>${parts.join("")}</g>`);
  }

  if (layer === "mid") {
    for (let i = 0; i < 26; i++) {
      const r = r1(1 + rand() * 1.3);
      const o = r1(0.5 + rand() * 0.4);
      place(rand() * size, rand() * size, 3, (x, y) => `<circle cx='${x}' cy='${y}' r='${r}' fill='%23faf9f5' opacity='${o}'/>`);
    }
    const kinds = ["a", "b", "c"] as const;
    for (let i = 0; i < 12; i++) {
      const id = kinds[i % kinds.length]!;
      const s = r1(0.55 + rand() * 0.5);
      const rot = Math.round(rand() * 60);
      const o = r1(0.65 + rand() * 0.3);
      place(rand() * size, rand() * size, 14, (x, y) => `<use href='%23${id}' transform='translate(${x} ${y}) rotate(${rot}) scale(${s})' opacity='${o}'/>`);
    }
    return wrap(size, `${defs()}${parts.join("")}`);
  }

  const kinds = ["b", "a", "c", "a", "b", "c", "a"] as const;
  for (let i = 0; i < kinds.length; i++) {
    const id = kinds[i]!;
    const s = r1(1.35 + rand() * 0.75);
    const rot = Math.round(rand() * 60);
    place(rand() * size, rand() * size, 30, (x, y) =>
      `<circle cx='${x}' cy='${y}' r='${r1(14 * s)}' fill='url(%23h)'/>` +
      `<use href='%23${id}' transform='translate(${x} ${y}) rotate(${rot}) scale(${s})' opacity='0.92'/>`,
    );
  }
  return wrap(size, `${defs()}${parts.join("")}`);
}

function wrap(size: number, body: string): string {
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${size} ${size}'>${body}</svg>`;
}

/** El valor de `background-image` de una capa. */
export function snowTileUrl(layer: SnowLayer): string {
  return `url("data:image/svg+xml,${snowTileSvg(layer).replace(/"/g, "'").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;
}
