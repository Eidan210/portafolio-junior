/**
 * Texturas procedurales del diorama: lienzos 2D pintados al cargar (sin descargar imágenes).
 *
 *  - Color (`map`, sRGB): casi blanco con el detalle algo más oscuro; se multiplica por el color de cada pieza, así que la
 *    paleta del diorama no cambia (la alfombra es la excepción: su trenzado ya trae los colores).
 *  - Datos (lineales): el canal R es el relieve (`bumpMap`) y el G, el factor de rugosidad (`roughnessMap`).
 *
 * Todas se repiten sin costura: las ondas tienen un número entero de periodos por lienzo y lo que cruza un borde se vuelve a
 * pintar al otro lado. Se miden en unidades del mundo (`units` = cuántas unidades ocupa una repetición), porque las cajas
 * redondeadas del kit llevan UV en unidades: la veta, el cepillado o el tejido tienen la misma escala en cualquier pieza.
 */
import * as THREE from "three";
import { rng } from "@/scene/noise";

export type SurfaceMaps = {
  map?: THREE.Texture;
  bump?: THREE.Texture;
  bumpScale?: number;
  rough?: THREE.Texture;
  /** Rugosidad base cuando hay `rough` (el mapa la multiplica). */
  roughness?: number;
};

type G2 = CanvasRenderingContext2D;

const canvas = (w: number, h: number): [HTMLCanvasElement, G2 | null] => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")];
};

const texture = (cv: HTMLCanvasElement, srgb: boolean, units: readonly [number, number]): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / units[0], 1 / units[1]);
  t.anisotropy = 8;
  return t;
};

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

/** Lo que se pinta cerca de un borde se repite al otro lado (para que la textura no tenga costura). */
const wrapped = (x: number, y: number, w: number, h: number, pad: number, draw: (dx: number, dy: number) => void) => {
  for (const dx of [-w, 0, w]) {
    if (x + dx < -pad || x + dx > w + pad) continue;
    for (const dy of [-h, 0, h]) {
      if (y + dy < -pad || y + dy > h + pad) continue;
      draw(dx, dy);
    }
  }
};

/* ---------- madera ---------- */

/** Veta: líneas onduladas a lo largo de u, poros cortos y algún nudo; en los datos, la veta es surco y algo más rugosa. */
function grainMaps(seed: number, w: number, h: number, lines: number, knots: number, units: readonly [number, number], ink: readonly [number, number, number]): SurfaceMaps {
  const [cc, gc] = canvas(w, h);
  const [cd, gd] = canvas(w, h);
  if (gc && gd) {
    gc.fillStyle = "#ffffff";
    gc.fillRect(0, 0, w, h);
    gd.fillStyle = "rgb(150, 190, 0)";
    gd.fillRect(0, 0, w, h);
    const rand = rng(seed);
    const [r, g, b] = ink;
    for (let i = 0; i < lines; i++) {
      const y0 = rand() * h;
      const k1 = 1 + Math.floor(rand() * 4);
      const amp = 1 + rand() * 6;
      const ph = rand() * 6.28;
      const a = 0.04 + rand() * 0.14;
      const lw = 0.6 + rand() * 2.2;
      for (const dy of [-h, 0, h]) {
        const y = y0 + dy;
        if (y < -12 || y > h + 12) continue;
        const trace = (c: G2) => {
          c.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const t = (x / w) * Math.PI * 2;
            c.lineTo(x, y + Math.sin(t * k1 + ph) * amp + Math.sin(t * k1 * 3 + ph * 1.7) * amp * 0.25);
          }
        };
        gc.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
        gc.lineWidth = lw;
        trace(gc);
        gc.stroke();
        gd.strokeStyle = `rgba(40, 255, 0, ${Math.min(0.9, a * 3.2)})`;
        gd.lineWidth = lw;
        trace(gd);
        gd.stroke();
      }
    }
    for (let i = 0; i < lines * 4; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const l = 3 + rand() * 12;
      const a = 0.04 + rand() * 0.08;
      gc.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
      gd.fillStyle = `rgba(60, 255, 0, ${Math.min(0.8, a * 4)})`;
      wrapped(x, y, w, h, 14, (dx, dy) => {
        gc.fillRect(x + dx, y + dy, l, 1);
        gd.fillRect(x + dx, y + dy, l, 1);
      });
    }
    for (let k = 0; k < knots; k++) {
      const x = 60 + rand() * (w - 120);
      const y = 30 + rand() * (h - 60);
      for (let rr = 3; rr < 24; rr += 3) {
        gc.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.13 - rr * 0.004})`;
        gc.lineWidth = 1.3;
        gc.beginPath();
        gc.ellipse(x, y, rr * 2.6, rr, 0, 0, Math.PI * 2);
        gc.stroke();
        gd.strokeStyle = `rgba(30, 255, 0, ${0.3 - rr * 0.01})`;
        gd.lineWidth = 1.3;
        gd.beginPath();
        gd.ellipse(x, y, rr * 2.6, rr, 0, 0, Math.PI * 2);
        gd.stroke();
      }
    }
  }
  const data = texture(cd, false, units);
  return { map: texture(cc, true, units), bump: data, rough: data, bumpScale: 1.1, roughness: 0.72 };
}

/** Tablas de la tarima: una repetición cada 8 unidades a lo largo y 2 a lo ancho (cada tabla toma un trozo distinto). */
export const plankMaps = () => grainMaps(41, 1024, 256, 220, 4, [8, 2], [92, 58, 28]);

/** Ruido de valor 2D periódico (se repite cada `px` × `py` celdas): para texturas sin costura. Devuelve [0, 1]. */
function periodicNoise(seed: number, px: number, py: number): (x: number, y: number) => number {
  const rand = rng(seed);
  const lattice = Float32Array.from({ length: px * py }, () => rand());
  const at = (ix: number, iy: number) => lattice[(((iy % py) + py) % py) * px + (((ix % px) + px) % px)] ?? 0;
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
    const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
    return a + (b - a) * fy;
  };
}

/**
 * Tapa del escritorio: roble encolado en listones (como un tablero de carpintero). Diez listones a lo largo de la mesa, cada
 * uno con su veta de arcos (corte plano: anillos que serpentean y se abren en «catedrales»), su tono y sus poros abiertos
 * (rayitas oscuras en la madera tardía). La línea de cola entre listón y listón apenas se ve. Una sola repetición cubre la
 * mesa entera (25,4 × 11), así que no necesita repetirse sin costura.
 * Datos: la madera tardía y los poros quedan un poco hundidos y más ásperos (el barniz satinado brilla en la temprana).
 */
export function deskMaps(): SurfaceMaps {
  const w = 1024;
  const h = 256;
  const strips = 10;
  const [cc, gc] = canvas(w, h);
  const [cd, gd] = canvas(w, h);
  if (gc && gd) {
    const col = gc.createImageData(w, h);
    const dat = gd.createImageData(w, h);
    const rand = rng(11);
    const warp = periodicNoise(12, 32, 8);
    const fine = periodicNoise(13, 256, 64);
    const S = Array.from({ length: strips }, () => ({
      ph: rand() * 40,
      freq: 5 + rand() * 5,
      arch: 0.6 + rand() * 1.4,
      archF: 1 + Math.floor(rand() * 3),
      tone: 0.9 + rand() * 0.1,
      tilt: (rand() - 0.5) * 0.6,
    }));
    for (let y = 0; y < h; y++) {
      const sv = (y / h) * strips;
      const si = Math.min(strips - 1, Math.floor(sv));
      const st = S[si] ?? { ph: 0, freq: 6, arch: 1, archF: 1, tone: 1, tilt: 0 };
      const lv = sv - si; // 0..1 dentro del listón
      const glue = Math.min(lv, 1 - lv) < 0.035 ? 1 : 0;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        // Coordenada de anillo: la distancia al «corazón» del tronco, curvada en arcos a lo largo de la tabla.
        const arch = Math.abs(Math.sin(u * Math.PI * st.archF + st.ph)) * st.arch;
        const t = (lv - 0.5 + st.tilt * (u - 0.5)) * st.freq + arch + (warp(u * 32, sv * 0.8) - 0.5) * 1.6 + st.ph;
        const ring = t - Math.floor(t);
        // Madera tardía: banda estrecha y oscura al final de cada anillo.
        const late = Math.max(0, Math.min(1, (ring - 0.62) / 0.12)) * Math.max(0, Math.min(1, (0.98 - ring) / 0.06));
        const fib = fine(u * 256, sv * 6.4);
        const pore = late > 0.3 && fib > 0.74 ? (fib - 0.74) / 0.26 : 0;
        const v = st.tone * (1 - late * 0.2 - pore * 0.22 - glue * 0.12) * (0.96 + fib * 0.06);
        const i = (y * w + x) * 4;
        col.data[i] = clamp255(v * 255);
        col.data[i + 1] = clamp255(v * 0.985 * 255);
        col.data[i + 2] = clamp255(v * 0.95 * 255);
        col.data[i + 3] = 255;
        dat.data[i] = clamp255((0.62 - late * 0.22 - pore * 0.35 - glue * 0.3) * 255);
        dat.data[i + 1] = clamp255((0.78 + late * 0.15 + pore * 0.3 + (fib - 0.5) * 0.12) * 255);
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  const data = texture(cd, false, [25.4, 11]);
  return { map: texture(cc, true, [25.4, 11]), bump: data, rough: data, bumpScale: 0.9, roughness: 0.5 };
}

/* ---------- pintura en polvo ---------- */

/** Solo datos: la «piel de naranja» de la pintura en polvo (relieve suave de dos escalas) y su rugosidad casi uniforme. */
export function powderMaps(): SurfaceMaps {
  const s = 128;
  const [cd, gd] = canvas(s, s);
  if (gd) {
    const img = gd.createImageData(s, s);
    const n1 = periodicNoise(31, 16, 16);
    const n2 = periodicNoise(32, 48, 48);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const a = n1((x / s) * 16, (y / s) * 16);
        const b = n2((x / s) * 48, (y / s) * 48);
        const i = (y * s + x) * 4;
        img.data[i] = clamp255((0.35 + a * 0.4 + b * 0.25) * 255);
        img.data[i + 1] = clamp255((0.92 + (b - 0.5) * 0.12) * 255);
        img.data[i + 2] = 0;
        img.data[i + 3] = 255;
      }
    }
    gd.putImageData(img, 0, 0);
  }
  const data = texture(cd, false, [1.6, 1.6]);
  return { bump: data, rough: data, bumpScale: 0.35, roughness: 0.62 };
}

/* ---------- cuero y malla de la silla ---------- */

const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Cuero sintético de silla: grano en celdas (Worley periódico: el relieve baja en el pliegue entre dos celdas, que además es
 * más áspero, y cada celda es una lomita) y un moteado leve en el color. Celdas de ~0,09 unidades.
 */
export function leatherMaps(): SurfaceMaps {
  const s = 128;
  const n = 10;
  const rand = rng(71);
  const pts: (readonly [number, number])[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.15 + rand() * 0.7) / n, (j + 0.15 + rand() * 0.7) / n]);
  const mottle = periodicNoise(72, 8, 8);
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    const col = gc.createImageData(s, s);
    const dat = gd.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = (x + 0.5) / s;
        const v = (y + 0.5) / s;
        const ci = Math.floor(u * n);
        const cj = Math.floor(v * n);
        let f1 = 9;
        let f2 = 9;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const ii = ci + di;
            const jj = cj + dj;
            const wi = ((ii % n) + n) % n;
            const wj = ((jj % n) + n) % n;
            const p = pts[wj * n + wi];
            if (!p) continue;
            const d = Math.hypot(u - (p[0] + (ii - wi) / n), v - (p[1] + (jj - wj) / n)) * n;
            if (d < f1) {
              f2 = f1;
              f1 = d;
            } else if (d < f2) f2 = d;
          }
        }
        const h = sstep(0, 0.32, f2 - f1) * (1 - 0.22 * Math.min(1, f1));
        const m = mottle(u * 8, v * 8);
        const i = (y * s + x) * 4;
        const c = clamp255((0.86 + h * 0.1 + (m - 0.5) * 0.08) * 255);
        col.data[i] = c;
        col.data[i + 1] = c;
        col.data[i + 2] = c;
        col.data[i + 3] = 255;
        dat.data[i] = clamp255((0.2 + h * 0.7) * 255);
        dat.data[i + 1] = clamp255((0.8 + (1 - h) * 0.2) * 255);
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  const data = texture(cd, false, [0.9, 0.9]);
  return { map: texture(cc, true, [0.9, 0.9]), bump: data, rough: data, bumpScale: 0.5, roughness: 0.6 };
}

/**
 * Malla transpirable de respaldo: hebras en las dos diagonales que dejan rombos abiertos, por los que se ve el fondo oscuro.
 * Cada hebra es una loma, y en cada cruce pasa por encima una u otra familia (en damero). Rombos de ~0,16 unidades.
 */
export function meshMaps(): SurfaceMaps {
  const s = 128;
  const per = 4;
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    const col = gc.createImageData(s, s);
    const dat = gd.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = ((x + 0.5 + (y + 0.5)) / s) * per;
        const v = ((x + 0.5 - (y + 0.5)) / s) * per;
        const d1 = Math.abs(u - Math.round(u));
        const d2 = Math.abs(v - Math.round(v));
        const a = 1 - sstep(0.09, 0.17, d1);
        const b = 1 - sstep(0.09, 0.17, d2);
        const top = (Math.round(u) + Math.round(v)) % 2 === 0;
        const strand = Math.max(a * (top ? 1 : 0.8), b * (top ? 0.8 : 1));
        const i = (y * s + x) * 4;
        const c = clamp255((0.22 + strand * 0.7) * 255);
        col.data[i] = c;
        col.data[i + 1] = c;
        col.data[i + 2] = c;
        col.data[i + 3] = 255;
        dat.data[i] = clamp255((0.08 + strand * 0.85) * 255);
        dat.data[i + 1] = 255;
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  return { map: texture(cc, true, [0.64, 0.64]), bump: texture(cd, false, [0.64, 0.64]), bumpScale: 0.8 };
}

/* ---------- funda trenzada de cable ---------- */

/**
 * Funda trenzada (la de los cables de PC y de lámparas de tela): dos familias de hebras en diagonal que se cruzan por encima
 * y por debajo en damero; cada hebra es una loma y la de arriba sale un poco más clara. En u, a lo largo del cable; en v,
 * alrededor (las UV de los tubos se pasan a unidades del mundo antes de hornearlos).
 */
export function sleeveMaps(): SurfaceMaps {
  const s = 128;
  const n = 4; // hebras por repetición en cada diagonal
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    const col = gc.createImageData(s, s);
    const dat = gd.createImageData(s, s);
    const rand = rng(37);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const v = y / s;
        const a = (u + v) * n;
        const b = (u - v + 1) * n;
        const fa = a - Math.floor(a);
        const fb = b - Math.floor(b);
        const top = (Math.floor(a) + Math.floor(b)) % 2 === 0;
        const f = top ? fa : fb;
        const ridge = Math.sin(Math.PI * f);
        const hgt = (top ? 0.55 : 0.3) + ridge * 0.45;
        const fiber = (rand() - 0.5) * 0.06;
        const i = (y * s + x) * 4;
        const c = clamp255((0.7 + ridge * 0.24 + (top ? 0.06 : 0) + fiber) * 255);
        col.data[i] = c;
        col.data[i + 1] = c;
        col.data[i + 2] = c;
        col.data[i + 3] = 255;
        dat.data[i] = clamp255(hgt * 255);
        dat.data[i + 1] = clamp255((0.85 - ridge * 0.2) * 255);
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  const data = texture(cd, false, [0.32, 0.32]);
  return { map: texture(cc, true, [0.32, 0.32]), bump: data, rough: data, bumpScale: 0.5, roughness: 0.66 };
}

/* ---------- metal cepillado ---------- */

/** Solo datos: rayas finas a lo largo de u (cada fila con su tono) que dan el reflejo estirado del aluminio cepillado. */
export function brushedMaps(): SurfaceMaps {
  const w = 512;
  const h = 64;
  const [cd, gd] = canvas(w, h);
  if (gd) {
    const img = gd.createImageData(w, h);
    const rand = rng(53);
    const rows = Array.from({ length: h }, () => rand());
    for (let y = 0; y < h; y++) {
      const row = rows[y] ?? 0.5;
      for (let x = 0; x < w; x++) {
        const v = 0.76 + row * 0.18 + (rand() - 0.5) * 0.06 + Math.sin((x / w) * Math.PI * 6 + row * 6) * 0.02;
        const i = (y * w + x) * 4;
        img.data[i] = clamp255((0.5 + (row - 0.5) * 0.35 + (rand() - 0.5) * 0.04) * 255);
        img.data[i + 1] = clamp255(v * 255);
        img.data[i + 2] = 0;
        img.data[i + 3] = 255;
      }
    }
    gd.putImageData(img, 0, 0);
  }
  const data = texture(cd, false, [2, 0.5]);
  return { bump: data, rough: data, bumpScale: 0.12, roughness: 0.44 };
}

/* ---------- tejido ---------- */

/** Tafetán: hilos que pasan por encima y por debajo en damero; cada hilo es una loma suave y lleva su fibra. */
export function weaveMaps(): SurfaceMaps {
  const s = 128;
  const cell = 8;
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    const col = gc.createImageData(s, s);
    const dat = gd.createImageData(s, s);
    const rand = rng(61);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const over = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
        const fx = ((x % cell) + 0.5) / cell;
        const fy = ((y % cell) + 0.5) / cell;
        const across = Math.sin(Math.PI * (over ? fx : fy));
        const along = 0.62 + 0.38 * Math.sin(Math.PI * (over ? fy : fx));
        const hgt = across * along;
        const fiber = (rand() - 0.5) * 0.08;
        const i = (y * s + x) * 4;
        const c = clamp255((0.84 + hgt * 0.16 + fiber) * 255);
        col.data[i] = c;
        col.data[i + 1] = c;
        col.data[i + 2] = c;
        col.data[i + 3] = 255;
        dat.data[i] = clamp255((0.2 + hgt * 0.7 + fiber) * 255);
        dat.data[i + 1] = 255;
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  const data = texture(cd, false, [0.5, 0.5]);
  return { map: texture(cc, true, [0.5, 0.5]), bump: data, bumpScale: 0.6 };
}

/* ---------- corteza ---------- */

/** Placas de corteza separadas por grietas verticales que serpentean (periódicas en los dos ejes) y alguna grieta cruzada. */
/** Lo que cambia en la portada nueva: corteza de grietas largas en vez de placas en fila. */
export const estilo = { cortezaHonda: false };

/** Corteza vieja: crestas verticales que se juntan y se separan, con grietas hondas entre ellas. Repite sin costura. */
function cortezaHonda(): SurfaceMaps {
  const w = 512;
  const h = 512;
  const [cc, gc] = canvas(w, h);
  const [cd, gd] = canvas(w, h);
  const tabla = (nx: number, ny: number, semilla: number) => {
    const r = rng(semilla);
    const v = Array.from({ length: nx * ny }, () => r());
    return (x: number, y: number) => {
      const fx = (((x % 1) + 1) % 1) * nx;
      const fy = (((y % 1) + 1) % 1) * ny;
      const x0 = Math.floor(fx) % nx;
      const y0 = Math.floor(fy) % ny;
      const sx = fx - Math.floor(fx);
      const sy = fy - Math.floor(fy);
      const u = sx * sx * (3 - 2 * sx);
      const k = sy * sy * (3 - 2 * sy);
      const at = (i: number, j: number) => v[(j % ny) * nx + (i % nx)] ?? 0;
      return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - k) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * k;
    };
  };
  if (gc && gd) {
    const col = gc.createImageData(w, h);
    const dat = gd.createImageData(w, h);
    const [a, b, c, d, e] = [tabla(9, 3, 5), tabla(21, 8, 11), tabla(5, 5, 23), tabla(64, 30, 31), tabla(128, 128, 47)] as const;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = y / h;
        const u = x / w + (c(x / w, v) - 0.5) * 0.16;
        const g1 = Math.abs(a(u, v) * 2 - 1);
        const g2 = Math.abs(b(u, v) * 2 - 1);
        // Grietas donde el ruido cruza el medio: anchas las de la primera capa, finas las de la segunda.
        const cresta = Math.min(1, Math.pow(g1 * 2.6, 0.7)) * (0.5 + 0.5 * Math.min(1, Math.pow(g2 * 2.4, 0.6)));
        const fibra = d(u, v) * 0.16 + e(x / w, v) * 0.1;
        const hgt = Math.max(0, Math.min(1, cresta * 0.82 + fibra - 0.04));
        const i = (y * w + x) * 4;
        const k = 0.34 + hgt * 0.74;
        col.data[i] = clamp255(k * 255);
        col.data[i + 1] = clamp255(k * 248);
        col.data[i + 2] = clamp255(k * 236);
        col.data[i + 3] = 255;
        dat.data[i] = clamp255(hgt * 255);
        dat.data[i + 1] = 255;
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  return { map: texture(cc, true, [4.4, 6]), bump: texture(cd, false, [4.4, 6]), bumpScale: 3.2 };
}

export function barkMaps(): SurfaceMaps {
  if (estilo.cortezaHonda) return cortezaHonda();
  const w = 256;
  const h = 512;
  const [cc, gc] = canvas(w, h);
  const [cd, gd] = canvas(w, h);
  if (gc && gd) {
    const col = gc.createImageData(w, h);
    const dat = gd.createImageData(w, h);
    const rand = rng(67);
    const K = 9;
    const ph = Array.from({ length: 4 }, () => rand() * 6.28);
    for (let y = 0; y < h; y++) {
      const ty = (y / h) * Math.PI * 2;
      const warp = Math.sin(ty * 2 + (ph[0] ?? 0)) * 0.22 + Math.sin(ty * 5 + (ph[1] ?? 0)) * 0.09;
      for (let x = 0; x < w; x++) {
        const u = (x / w) * K + warp + Math.sin((x / w) * Math.PI * 2 * 3 + ty * 4 + (ph[2] ?? 0)) * 0.08;
        const ridge = Math.abs(Math.sin(Math.PI * u));
        const plate = Math.pow(ridge, 0.45);
        const cross = Math.pow(Math.abs(Math.sin(ty * 11 + Math.floor(u) * 1.7 + (ph[3] ?? 0))), 26) * 0.5;
        const hgt = Math.max(0, plate - cross) * (0.9 + (rand() - 0.5) * 0.16);
        const i = (y * w + x) * 4;
        const c = clamp255((0.5 + hgt * 0.5) * 255);
        col.data[i] = c;
        col.data[i + 1] = clamp255(c * 0.97);
        col.data[i + 2] = clamp255(c * 0.93);
        col.data[i + 3] = 255;
        dat.data[i] = clamp255(hgt * 255);
        dat.data[i + 1] = 255;
        dat.data[i + 2] = 0;
        dat.data[i + 3] = 255;
      }
    }
    gc.putImageData(col, 0, 0);
    gd.putImageData(dat, 0, 0);
  }
  const data = texture(cd, false, [2.4, 4]);
  return { map: texture(cc, true, [2.4, 4]), bump: data, bumpScale: 1.6 };
}

/* ---------- piedra ---------- */

/** Moteado de piedra: manchas suaves y granos finos. */
export function stoneMaps(): SurfaceMaps {
  const s = 128;
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    gc.fillStyle = "#f2f0ec";
    gc.fillRect(0, 0, s, s);
    gd.fillStyle = "rgb(128, 255, 0)";
    gd.fillRect(0, 0, s, s);
    const rand = rng(71);
    for (let i = 0; i < 520; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const rr = 0.6 + rand() * rand() * 7;
      const dark = rand() > 0.45;
      const a = 0.05 + rand() * 0.16;
      gc.fillStyle = dark ? `rgba(70, 64, 58, ${a})` : `rgba(255, 255, 250, ${a * 1.4})`;
      gd.fillStyle = dark ? `rgba(40, 255, 0, ${a * 2})` : `rgba(220, 255, 0, ${a * 2})`;
      wrapped(x, y, s, s, rr, (dx, dy) => {
        gc.beginPath();
        gc.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
        gc.fill();
        gd.beginPath();
        gd.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
        gd.fill();
      });
    }
  }
  const data = texture(cd, false, [1.2, 1.2]);
  return { map: texture(cc, true, [1.2, 1.2]), bump: data, bumpScale: 0.8 };
}

/* ---------- prado ---------- */

/**
 * El suelo del prado: manchas suaves de tono, briznas cortas claras y oscuras y algún trébol; casi blanco, para que el color
 * de cada zona (los verdes del relieve) mande. En los datos, las briznas claras son relieve.
 */
export function meadowMaps(): SurfaceMaps {
  const s = 512;
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    gc.fillStyle = "#f4f6ee";
    gc.fillRect(0, 0, s, s);
    gd.fillStyle = "rgb(120, 255, 0)";
    gd.fillRect(0, 0, s, s);
    const rand = rng(83);
    // Manchas: degradados radiales que se funden.
    for (let i = 0; i < 70; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const rr = 20 + rand() * 70;
      const light = rand() > 0.5;
      const a = 0.05 + rand() * 0.09;
      wrapped(x, y, s, s, rr, (dx, dy) => {
        const grd = gc.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr);
        grd.addColorStop(0, light ? `rgba(255, 255, 228, ${a * 1.4})` : `rgba(58, 84, 40, ${a})`);
        grd.addColorStop(1, "rgba(0, 0, 0, 0)");
        gc.fillStyle = grd;
        gc.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
      });
    }
    // Briznas: tres clases de color, cada una en un solo trazo (rápido).
    const classes = [
      { c: "rgba(40, 70, 28, 0.32)", d: "rgba(30, 255, 0, 0.5)", n: 5200 },
      { c: "rgba(255, 255, 220, 0.34)", d: "rgba(235, 255, 0, 0.55)", n: 4200 },
      { c: "rgba(112, 150, 62, 0.28)", d: "rgba(170, 255, 0, 0.4)", n: 3600 },
    ];
    for (const k of classes) {
      gc.strokeStyle = k.c;
      gd.strokeStyle = k.d;
      gc.lineWidth = 1.1;
      gd.lineWidth = 1.1;
      gc.beginPath();
      gd.beginPath();
      for (let i = 0; i < k.n; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const len = 2.5 + rand() * 6;
        const a = -Math.PI / 2 + (rand() - 0.5) * 1.4;
        const ex = Math.cos(a) * len;
        const ey = Math.sin(a) * len;
        wrapped(x, y, s, s, 8, (dx, dy) => {
          gc.moveTo(x + dx, y + dy);
          gc.lineTo(x + dx + ex, y + dy + ey);
          gd.moveTo(x + dx, y + dy);
          gd.lineTo(x + dx + ex, y + dy + ey);
        });
      }
      gc.stroke();
      gd.stroke();
    }
    // Tréboles: tres hojitas redondas.
    for (let i = 0; i < 90; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const rr = 1.6 + rand() * 1.8;
      gc.fillStyle = `rgba(70, 112, 44, ${0.2 + rand() * 0.18})`;
      gd.fillStyle = "rgba(210, 255, 0, 0.5)";
      for (let l = 0; l < 3; l++) {
        const a = (l / 3) * Math.PI * 2 + rand();
        const lx = x + Math.cos(a) * rr;
        const ly = y + Math.sin(a) * rr;
        wrapped(lx, ly, s, s, 4, (dx, dy) => {
          gc.beginPath();
          gc.arc(lx + dx, ly + dy, rr, 0, Math.PI * 2);
          gc.fill();
          gd.beginPath();
          gd.arc(lx + dx, ly + dy, rr, 0, Math.PI * 2);
          gd.fill();
        });
      }
    }
  }
  const data = texture(cd, false, [7, 7]);
  return { map: texture(cc, true, [7, 7]), bump: data, bumpScale: 0.9 };
}

/* ---------- alfombra trenzada ---------- */

/**
 * Alfombra trenzada en espiral: en u la vuelta entera (0 → 1), en v del centro (0) al borde (1). Cada fila es una trenza de
 * eslabones en «V» (dos cabos inclinados) con su color de banda; las filas de fuera llevan más eslabones (la trenza tiene el
 * mismo tamaño en toda la alfombra) y entre fila y fila queda la costura, un poco hundida.
 */
export function braidMaps(bands: (r: number) => number, perimeter: (r: number) => number, rows: number, link: number): SurfaceMaps {
  const w = 2048;
  const h = 512;
  const rh = h / rows;
  const [cc, gc] = canvas(w, h);
  const [cd, gd] = canvas(w, h);
  if (gc && gd) {
    gc.fillStyle = "#5b3324";
    gc.fillRect(0, 0, w, h);
    gd.fillStyle = "rgb(0, 255, 0)";
    gd.fillRect(0, 0, w, h);
    const rand = rng(97);
    const hex = (rgb: number, k: number) => `rgb(${clamp255(((rgb >> 16) & 255) * k)}, ${clamp255(((rgb >> 8) & 255) * k)}, ${clamp255((rgb & 255) * k)})`;
    for (let row = 0; row < rows; row++) {
      const r = (row + 0.5) / rows;
      const base = bands(r);
      const n = Math.max(4, Math.round(perimeter(r) / link));
      const cw = w / n;
      const yc = (row + 0.5) * rh;
      for (let i = 0; i < n; i++) {
        const x0 = i * cw;
        for (const [dy, rot] of [
          [-0.2, 0.62],
          [0.2, -0.62],
        ] as const) {
          const k = 0.9 + rand() * 0.16;
          const cx = x0 + cw * 0.5;
          const cy = yc + dy * rh;
          const rx = cw * 0.66;
          const ry = rh * 0.3;
          wrapped(cx, cy, w, h, cw, (ox) => {
            // Color: el cabo es más claro en su lomo y se oscurece hacia los bordes.
            const grd = gc.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, Math.max(rx, ry));
            grd.addColorStop(0, hex(base, k * 1.08));
            grd.addColorStop(0.65, hex(base, k * 0.94));
            grd.addColorStop(1, hex(base, k * 0.68));
            gc.fillStyle = grd;
            gc.beginPath();
            gc.ellipse(cx + ox, cy, rx, ry, rot, 0, Math.PI * 2);
            gc.fill();
            const hd = gd.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, Math.max(rx, ry));
            hd.addColorStop(0, "rgb(255, 255, 0)");
            hd.addColorStop(0.7, "rgb(150, 255, 0)");
            hd.addColorStop(1, "rgb(40, 255, 0)");
            gd.fillStyle = hd;
            gd.beginPath();
            gd.ellipse(cx + ox, cy, rx, ry, rot, 0, Math.PI * 2);
            gd.fill();
          });
        }
      }
      // Costura entre filas.
      gc.fillStyle = "rgba(40, 22, 14, 0.35)";
      gc.fillRect(0, (row + 1) * rh - 1.5, w, 3);
      gd.fillStyle = "rgba(0, 255, 0, 0.6)";
      gd.fillRect(0, (row + 1) * rh - 1.5, w, 3);
    }
  }
  const col = texture(cc, true, [1, 1]);
  const data = texture(cd, false, [1, 1]);
  for (const t of [col, data]) t.wrapT = THREE.ClampToEdgeWrapping;
  return { map: col, bump: data, bumpScale: 1.4 };
}

/* ---------- chapa microperforada ---------- */

/**
 * Chapa microperforada del frente de la torre: agujeros redondos en tresbolillo (cuatro por fila en cada repetición, ≈ 44 %
 * de hueco). El alfa del mapa es la chapa: de lejos, los mipmaps la promedian a un velo oscuro a través del que se ven los
 * ventiladores; de cerca, se ven los agujeros. `units`: cuánto mide una repetición en el mundo.
 */
export function perforatedTexture(units = 0.32): THREE.CanvasTexture {
  const s = 64;
  const [cv, g] = canvas(s, s);
  if (g) {
    g.fillStyle = "rgba(255, 255, 255, 1)";
    g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = "destination-out";
    const n = 4;
    const pitch = s / n;
    const r = pitch * 0.4;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col <= n; col++) {
        const x = col * pitch + (row % 2 ? pitch / 2 : 0);
        const y = row * pitch + pitch / 2;
        wrapped(x, y, s, s, r, (dx, dy) => {
          g.beginPath();
          g.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          g.fill();
        });
      }
    }
    g.globalCompositeOperation = "source-over";
  }
  const t = texture(cv, true, [units, units]);
  return t;
}

/**
 * Cabeza de tornillo vista desde arriba (el disco ocupa toda la textura): acero claro con un bisel más oscuro en el borde y la
 * cruz Phillips hundida en el centro, con su fondo en sombra. El color del material la tiñe.
 */
export function screwHeadTexture(): THREE.CanvasTexture {
  const s = 64;
  const [cv, g] = canvas(s, s);
  if (g) {
    g.fillStyle = "#e9e9e9";
    g.fillRect(0, 0, s, s);
    const rim = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s * 0.5);
    rim.addColorStop(0, "rgba(0, 0, 0, 0)");
    rim.addColorStop(1, "rgba(0, 0, 0, 0.32)");
    g.fillStyle = rim;
    g.fillRect(0, 0, s, s);
    const cross = (len: number, w: number, color: string) => {
      g.fillStyle = color;
      g.fillRect((s - len) / 2, (s - w) / 2, len, w);
      g.fillRect((s - w) / 2, (s - len) / 2, w, len);
    };
    cross(36, 11, "#6b6b6b");
    cross(30, 7, "#2b2b2b");
  }
  return texture(cv, true, [1, 1]);
}

/* ---------- papel de regalo ---------- */

/**
 * Papel de regalo: el color de la caja con un estampado en el color de la cinta y un fibrado leve del papel. `motif`: 0 rayas
 * en diagonal, 1 lunares al tresbolillo, 2 estrellas, 3 copos de nieve, 4 cuadros. Una repetición cada `units` unidades, sin
 * costura (lo que pisa un borde se repite al otro lado).
 */
export function giftPaperTexture(body: number, accent: number, motif: number, seed: number, units = 1.1): THREE.CanvasTexture {
  const s = 256;
  const [cv, g] = canvas(s, s);
  if (g) {
    const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
    const rand = rng(seed);
    g.fillStyle = hex(body);
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255, 255, 255, 0.035)" : "rgba(0, 0, 0, 0.045)";
      g.fillRect(rand() * s, rand() * s, 1 + rand() * 7, 1);
    }
    g.fillStyle = hex(accent);
    g.strokeStyle = hex(accent);
    g.lineCap = "round";
    const m = motif % 5;
    if (m === 0) {
      g.lineWidth = 17;
      for (let k = -s; k <= s; k += 64) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k + s, s);
        g.stroke();
      }
    } else if (m === 1) {
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const x = col * 64 + (row % 2 ? 32 : 0);
          const y = row * 64 + 32;
          wrapped(x, y, s, s, 14, (dx, dy) => {
            g.beginPath();
            g.arc(x + dx, y + dy, 12, 0, Math.PI * 2);
            g.fill();
          });
        }
      }
    } else if (m === 2 || m === 3) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const x = col * 85.33 + (row % 2 ? 42.67 : 0) + (rand() - 0.5) * 10;
          const y = row * 85.33 + 42.67 + (rand() - 0.5) * 10;
          const R = 15 + rand() * 6;
          const rot = rand() * Math.PI;
          wrapped(x, y, s, s, R + 4, (dx, dy) => {
            g.save();
            g.translate(x + dx, y + dy);
            g.rotate(rot);
            g.beginPath();
            if (m === 2) {
              for (let i = 0; i < 10; i++) {
                const r = i % 2 === 0 ? R : R * 0.45;
                const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
                if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
              }
              g.closePath();
              g.fill();
            } else {
              g.lineWidth = 3;
              for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const [ca, sa] = [Math.cos(a), Math.sin(a)];
                g.moveTo(0, 0);
                g.lineTo(ca * R, sa * R);
                for (const f of [0.55, 0.8]) {
                  const [bx, by] = [ca * R * f, sa * R * f];
                  for (const side of [-1, 1]) {
                    const b = a + side * 0.75;
                    g.moveTo(bx, by);
                    g.lineTo(bx + Math.cos(b) * R * 0.28, by + Math.sin(b) * R * 0.28);
                  }
                }
              }
              g.stroke();
            }
            g.restore();
          });
        }
      }
    } else {
      g.globalAlpha = 0.55;
      for (let k = 0; k < s; k += 64) {
        g.fillRect(k + 20, 0, 22, s);
        g.fillRect(0, k + 20, s, 22);
      }
      g.globalAlpha = 0.9;
      g.lineWidth = 2;
      for (let k = 0; k < s; k += 64) {
        g.beginPath();
        g.moveTo(k + 4, 0);
        g.lineTo(k + 4, s);
        g.moveTo(0, k + 4);
        g.lineTo(s, k + 4);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
  return texture(cv, true, [units, units]);
}

/* ---------- pegatinas ---------- */

/** Columnas y filas del atlas de pegatinas (`stickerAtlas`). */
export const STICKER_GRID = [4, 2] as const;

/**
 * Pegatinas de vinilo troqueladas, en un atlas de 4 × 2 celdas: borde blanco de troquel, fondo de la paleta del sitio y un
 * dibujo sencillo (código, lambda, estrella, corazón, rayo, prompt). Fuera de la forma el alfa es 0: el material las
 * recorta con `alphaTest` (sin mezcla, así no hay orden de dibujo que cuidar).
 */
export function stickerAtlas(): THREE.CanvasTexture {
  const c = 128;
  const [cols, rows] = STICKER_GRID;
  const [cv, g] = canvas(c * cols, c * rows);
  if (g) {
    type Shape = "circle" | "square" | "hex" | "pill";
    const path = (shape: Shape, cx: number, cy: number, r: number) => {
      g.beginPath();
      if (shape === "circle") g.arc(cx, cy, r, 0, Math.PI * 2);
      else if (shape === "hex") {
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 6 + (k * Math.PI) / 3;
          if (k === 0) g.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
          else g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
        g.closePath();
      } else {
        const w = shape === "pill" ? r : r * 0.92;
        const h = shape === "pill" ? r * 0.62 : r * 0.92;
        g.roundRect(cx - w, cy - h, w * 2, h * 2, shape === "pill" ? h : r * 0.3);
      }
    };
    const star = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? r * 0.45 : r;
        if (k === 0) g.moveTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
        else g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
      }
      g.closePath();
      g.fill();
    };
    const heart = (cx: number, cy: number, r: number) => {
      g.beginPath();
      g.moveTo(cx, cy + r * 0.85);
      g.bezierCurveTo(cx - r * 1.3, cy - r * 0.05, cx - r * 0.55, cy - r * 1.05, cx, cy - r * 0.4);
      g.bezierCurveTo(cx + r * 0.55, cy - r * 1.05, cx + r * 1.3, cy - r * 0.05, cx, cy + r * 0.85);
      g.fill();
    };
    const bolt = (cx: number, cy: number, r: number) => {
      g.beginPath();
      g.moveTo(cx + r * 0.15, cy - r);
      g.lineTo(cx - r * 0.55, cy + r * 0.12);
      g.lineTo(cx - r * 0.02, cy + r * 0.12);
      g.lineTo(cx - r * 0.2, cy + r);
      g.lineTo(cx + r * 0.55, cy - r * 0.18);
      g.lineTo(cx + r * 0.02, cy - r * 0.18);
      g.closePath();
      g.fill();
    };
    const text = (s: string, cx: number, cy: number, px: number, color: string) => {
      g.fillStyle = color;
      g.font = `700 ${px}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(s, cx, cy + px * 0.04);
    };
    const designs: { shape: Shape; fill: string; draw: (cx: number, cy: number) => void }[] = [
      { shape: "circle", fill: "#d97757", draw: (x, y) => text("</>", x, y, 40, "#faf9f5") },
      { shape: "square", fill: "#1f1e1c", draw: (x, y) => text("{ }", x, y, 44, "#e58a68") },
      { shape: "hex", fill: "#6a9bcc", draw: (x, y) => text("λ", x, y, 58, "#faf9f5") },
      { shape: "circle", fill: "#f2efe6", draw: (x, y) => ((g.fillStyle = "#d97757"), star(x, y, 32)) },
      { shape: "square", fill: "#788c5d", draw: (x, y) => ((g.fillStyle = "#faf9f5"), heart(x, y + 4, 26)) },
      { shape: "circle", fill: "#2a2926", draw: (x, y) => ((g.fillStyle = "#e9c46a"), bolt(x, y, 30)) },
      { shape: "pill", fill: "#e8e6dc", draw: (x, y) => text("dev", x, y, 34, "#1f1e1c") },
      { shape: "hex", fill: "#1f1e1c", draw: (x, y) => text(">_", x, y, 44, "#8fd18a") },
    ];
    designs.forEach((d, i) => {
      const cx = (i % cols) * c + c / 2;
      const cy = Math.floor(i / cols) * c + c / 2;
      // Troquel: el blanco del vinilo asoma alrededor del dibujo.
      g.fillStyle = "#fbfaf6";
      path(d.shape, cx, cy, c * 0.47);
      g.fill();
      g.fillStyle = d.fill;
      path(d.shape, cx, cy, c * 0.4);
      g.fill();
      // Brillo del vinilo: una media luna clara arriba a la izquierda.
      g.save();
      path(d.shape, cx, cy, c * 0.4);
      g.clip();
      const shine = g.createLinearGradient(cx - c * 0.4, cy - c * 0.4, cx + c * 0.1, cy + c * 0.1);
      shine.addColorStop(0, "rgba(255, 255, 255, 0.22)");
      shine.addColorStop(1, "rgba(255, 255, 255, 0)");
      g.fillStyle = shine;
      g.fillRect(cx - c / 2, cy - c / 2, c, c);
      g.restore();
      d.draw(cx, cy);
    });
  }
  const t = texture(cv, true, [1, 1]);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------- pelo del gato ---------- */

/**
 * Pelo corto: miles de hebras finas, casi todas a lo largo de v (con algo de giro y de curva), con la punta más clara. En
 * los datos cada hebra es una loma (relieve en R) y deja la superficie un poco menos áspera (rugosidad en G, mate de todos
 * modos); en el color, un claroscuro leve entre hebras que se multiplica por el atigrado de los vértices. El gato no tiene
 * UV: se lee en triplanar desde su posición de reposo, así que repite en los dos ejes sin costura.
 */
export function furMaps(): SurfaceMaps {
  const s = 256;
  const [cc, gc] = canvas(s, s);
  const [cd, gd] = canvas(s, s);
  if (gc && gd) {
    gc.fillStyle = "rgb(222, 222, 222)";
    gc.fillRect(0, 0, s, s);
    gd.fillStyle = "rgb(70, 250, 0)";
    gd.fillRect(0, 0, s, s);
    gc.lineCap = "round";
    gd.lineCap = "round";
    const rand = rng(83);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const len = 9 + rand() * 15;
      const ang = (rand() - 0.5) * 0.6;
      const bend = (rand() - 0.5) * 5;
      const dx = Math.sin(ang) * len;
      const dy = Math.cos(ang) * len;
      const lw = 0.9 + rand() * 1.1;
      const lit = 228 + rand() * 27;
      const tip = 0.55 + rand() * 0.25;
      wrapped(x, y, s, s, len + 6, (ox, oy) => {
        const ax = x + ox;
        const ay = y + oy;
        const curve = (g: G2, k: number) => {
          g.beginPath();
          g.moveTo(ax, ay);
          g.quadraticCurveTo(ax + dx * 0.5 * k + bend, ay + dy * 0.5 * k, ax + dx * k, ay + dy * k);
        };
        // La hebra entera, y su mitad de arriba otra vez: la punta queda más alta y más clara.
        gc.strokeStyle = `rgba(${lit | 0}, ${lit | 0}, ${lit | 0}, 0.55)`;
        gc.lineWidth = lw;
        curve(gc, 1);
        gc.stroke();
        gd.strokeStyle = "rgba(150, 225, 0, 0.6)";
        gd.lineWidth = lw;
        curve(gd, 1);
        gd.stroke();
        gc.strokeStyle = "rgba(255, 255, 255, 0.35)";
        gc.lineWidth = lw * 0.8;
        curve(gc, tip);
        gc.stroke();
        gd.strokeStyle = "rgba(235, 215, 0, 0.5)";
        gd.lineWidth = lw * 0.8;
        curve(gd, tip);
        gd.stroke();
      });
    }
  }
  const data = texture(cd, false, [1, 1]);
  return { map: texture(cc, true, [1, 1]), bump: data, rough: data, bumpScale: 0.9, roughness: 1 };
}

/* ---------- hoja del árbol ---------- */
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};


/**
 * La hoja del árbol, una por textura (la base abajo, la punta arriba): `map` (sRGB) es el limbo casi blanco, más claro en
 * el nervio central y los secundarios y algo más oscuro hacia el borde, y `alpha` (lineal, canal G) su silueta: aovada,
 * con la punta aguda, el borde apenas dentado y el pecíolo. El color de `map` sigue más allá de la silueta, así el filtrado
 * no mete un ribete oscuro en el borde. Los mipmaps se pintan a cada tamaño desde el mismo dibujo: con recorte alfa
 * (`alphaTest`), los promediados adelgazan las hojas lejanas hasta borrarlas; pintados, cada nivel conserva su superficie.
 */
export function leafMaps(): { map: THREE.CanvasTexture; alpha: THREE.CanvasTexture } {
  const W = 128;
  const H = 256;
  const STEM = 0.075;
  // Semiancho del limbo (en fracción del ancho) a la altura s ∈ [0, 1] del limbo, por lado: un poco asimétrica y dentada.
  const half = (s: number, side: number) => {
    const body = 0.47 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.74)), 0.92) * (1 + side * 0.035 * Math.sin(s * Math.PI * 2));
    return body * (1 - 0.05 * smooth01((s - 0.12) / 0.2) * Math.abs(Math.sin(s * Math.PI * 12.5)));
  };
  // (u, s) → píxeles del lienzo base (W × H): s = 0 en la base del limbo (abajo), 1 en la punta (arriba).
  const px = (u: number, s: number): [number, number] => [u * W, H * (1 - (STEM + s * (1 - STEM - 0.012)))];
  const outline = (g: G2) => {
    const N = 64;
    g.beginPath();
    g.moveTo(...px(0.5, 0));
    for (let i = 1; i <= N; i++) g.lineTo(...px(0.5 + half(i / N, 1), i / N));
    for (let i = N - 1; i >= 0; i--) g.lineTo(...px(0.5 - half(i / N, -1), i / N));
    g.closePath();
  };
  const stem = (g: G2) => {
    g.beginPath();
    g.moveTo(...px(0.5, -STEM / (1 - STEM)));
    g.lineTo(...px(0.5, 0.06));
    g.lineWidth = 4.2;
    g.lineCap = "round";
    g.stroke();
  };
  const levels = Math.log2(H) + 1;
  const maps: HTMLCanvasElement[] = [];
  const alphas: HTMLCanvasElement[] = [];
  for (let l = 0; l < levels; l++) {
    const w = Math.max(1, W >> l);
    const h = Math.max(1, H >> l);
    const [cc, gc] = canvas(w, h);
    const [ca, ga] = canvas(w, h);
    maps.push(cc);
    alphas.push(ca);
    if (!gc || !ga) continue;
    gc.setTransform(w / W, 0, 0, h / H, 0, 0);
    ga.setTransform(w / W, 0, 0, h / H, 0, 0);
    // Silueta: blanco sobre negro.
    ga.fillStyle = "#000";
    ga.fillRect(0, 0, W, H);
    ga.fillStyle = "#fff";
    ga.strokeStyle = "#fff";
    outline(ga);
    ga.fill();
    stem(ga);
    // Color: el fondo ya es el del limbo; encima, el degradado del nervio al borde, los nervios y el canto.
    gc.fillStyle = "rgb(214, 220, 200)";
    gc.fillRect(0, 0, W, H);
    gc.save();
    outline(gc);
    gc.clip();
    const across = gc.createLinearGradient(0, 0, W, 0);
    across.addColorStop(0, "rgb(196, 204, 182)");
    across.addColorStop(0.5, "rgb(236, 240, 222)");
    across.addColorStop(1, "rgb(192, 200, 178)");
    gc.fillStyle = across;
    gc.fillRect(0, 0, W, H);
    const tip = gc.createLinearGradient(0, H, 0, 0);
    tip.addColorStop(0, "rgba(255, 250, 215, 0.18)");
    tip.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    tip.addColorStop(1, "rgba(40, 60, 30, 0.12)");
    gc.fillStyle = tip;
    gc.fillRect(0, 0, W, H);
    // Nervios secundarios: salen del central hacia arriba y se curvan hacia el borde.
    gc.lineCap = "round";
    gc.strokeStyle = "rgba(250, 252, 232, 0.55)";
    gc.lineWidth = 1.6;
    for (let k = 1; k <= 7; k++) {
      const s = 0.06 + k * 0.115;
      for (const side of [-1, 1]) {
        const reach = half(Math.min(1, s + 0.1), side) * 0.92;
        gc.beginPath();
        gc.moveTo(...px(0.5, s));
        gc.quadraticCurveTo(...px(0.5 + side * reach * 0.55, s + 0.05), ...px(0.5 + side * reach, s + 0.15));
        gc.stroke();
      }
    }
    // El nervio central, amarillento, más grueso en la base.
    gc.strokeStyle = "rgba(255, 250, 214, 0.95)";
    for (const [s0, s1, lw] of [
      [0, 0.35, 3.4],
      [0.3, 0.7, 2.4],
      [0.65, 0.97, 1.4],
    ] as const) {
      gc.beginPath();
      gc.moveTo(...px(0.5, s0));
      gc.lineTo(...px(0.5, s1));
      gc.lineWidth = lw;
      gc.stroke();
    }
    // Canto algo más oscuro: le da borde a cada hoja sobre las de detrás.
    gc.strokeStyle = "rgba(60, 72, 44, 0.32)";
    gc.lineWidth = 5;
    outline(gc);
    gc.stroke();
    gc.restore();
    gc.strokeStyle = "rgb(226, 230, 204)";
    stem(gc);
  }
  const make = (list: HTMLCanvasElement[], srgb: boolean) => {
    const t = new THREE.CanvasTexture(list[0] ?? canvas(1, 1)[0]);
    t.mipmaps = list;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: make(maps, true), alpha: make(alphas, false) };
}
