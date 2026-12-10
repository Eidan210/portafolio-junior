/**
 * Superficies implícitas para las figuras orgánicas del diorama (el gato): un campo de distancia con signo (negativo
 * dentro) hecho de primitivas —elipsoides y conos redondeados— unidas con suavidad (`smin`), que se muestrea en una
 * rejilla y se convierte en una sola malla soldada con «surface nets»: un vértice por celda que corta la superficie y un
 * cuadrilátero por cada arista de la rejilla que la cruza. Luego cada vértice se proyecta sobre la superficie (Newton con
 * el gradiente del campo) y su normal es ese gradiente: una piel continua, sin facetas ni costuras entre las piezas.
 *
 * Cada primitiva solo se evalúa dentro de su caja, ampliada con su radio de fusión y un margen: más lejos no cambia el
 * campo cerca de la superficie, que es lo único que importa para la malla. El suelo (opcional) corta el campo con una
 * intersección suave: lo que se apoya queda plano por debajo, como un cuerpo blando sobre la alfombra.
 *
 * Sin dependencias de three: se prueba en Node (`tests/sdf.test.ts`).
 */

export type Vec3 = readonly [number, number, number];
/** [minX, minY, minZ, maxX, maxY, maxZ] */
export type Box = readonly [number, number, number, number, number, number];

export type Shape = {
  /** Distancia con signo (aproximada en el elipsoide) desde el punto. */
  d: (x: number, y: number, z: number) => number;
  /** Caja que contiene la primitiva. */
  box: Box;
  /** Radio de la unión suave con lo anterior (0 = unión dura). */
  k: number;
  /** Zona del cuerpo (para colorear). */
  tag: string;
};

/** Base ortonormal: derecha, arriba y delante de una primitiva (o de la cabeza). */
export type Frame = { r: Vec3; u: Vec3; f: Vec3 };

export const IDENTITY: Frame = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };

/** Mínimo suave polinómico (Quílez): funde dos superficies en un radio `k`. */
export function smin(a: number, b: number, k: number): number {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Máximo suave: intersección (o resta) con un chaflán redondeado de radio `k`. */
export const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

/** Elipsoide de semiejes `rad` (en su base `frame`) centrado en `c`. Distancia aproximada (exacta en la superficie). */
export function ellipsoid(c: Vec3, rad: Vec3, k: number, tag: string, frame: Frame = IDENTITY): Shape {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = rad;
  const [ax, ay, az] = frame.r;
  const [bx, by, bz] = frame.u;
  const [fx, fy, fz] = frame.f;
  const minR = Math.min(rx, ry, rz);
  // Media caja por eje del mundo: la proyección del elipsoide girado.
  const ext = (i: 0 | 1 | 2) => Math.hypot(rx * frame.r[i], ry * frame.u[i], rz * frame.f[i]);
  const [ex, ey, ez] = [ext(0), ext(1), ext(2)];
  return {
    d: (x, y, z) => {
      const px = x - cx;
      const py = y - cy;
      const pz = z - cz;
      const lx = (px * ax + py * ay + pz * az) / rx;
      const ly = (px * bx + py * by + pz * bz) / ry;
      const lz = (px * fx + py * fy + pz * fz) / rz;
      const k0 = Math.sqrt(lx * lx + ly * ly + lz * lz);
      const k1 = Math.sqrt((lx / rx) ** 2 + (ly / ry) ** 2 + (lz / rz) ** 2);
      return k1 < 1e-9 ? -minR : (k0 * (k0 - 1)) / k1;
    },
    box: [cx - ex, cy - ey, cz - ez, cx + ex, cy + ey, cz + ez],
    k,
    tag,
  };
}

/** Cono redondeado (cápsula de radio variable) de `a` (radio `r1`) a `b` (radio `r2`). Distancia exacta (Quílez). */
export function roundCone(a: Vec3, b: Vec3, r1: number, r2: number, k: number, tag: string): Shape {
  const [ax, ay, az] = a;
  const bax = b[0] - ax;
  const bay = b[1] - ay;
  const baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const sr = Math.sign(rr);
  return {
    d: (x, y, z) => {
      const pax = x - ax;
      const pay = y - ay;
      const paz = z - az;
      const yy = pax * bax + pay * bay + paz * baz;
      const zz = yy - l2;
      const qx = pax * l2 - bax * yy;
      const qy = pay * l2 - bay * yy;
      const qz = paz * l2 - baz * yy;
      const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const kk = sr * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > kk) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yy) * a2 * y2 < kk) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    },
    box: [
      Math.min(ax - r1, b[0] - r2),
      Math.min(ay - r1, b[1] - r2),
      Math.min(az - r1, b[2] - r2),
      Math.max(ax + r1, b[0] + r2),
      Math.max(ay + r1, b[1] + r2),
      Math.max(az + r1, b[2] + r2),
    ],
    k,
    tag,
  };
}

export type FieldOpts = {
  /** Altura del suelo: por debajo, el campo es «fuera» (con un chaflán de radio `floorK`). */
  floor?: number;
  floorK?: number;
  /** Margen extra de las cajas (al menos dos o tres celdas de la rejilla con que se vaya a muestrear). */
  pad: number;
};

export type Field = {
  shapes: readonly Shape[];
  opts: FieldOpts;
  at: (x: number, y: number, z: number) => number;
  /** Gradiente (sin normalizar) en `out[0..2]` y, en `out[3]`, el valor del campo estimado con las mismas muestras. */
  grad: (x: number, y: number, z: number, out: number[]) => number[];
  /** Lleva `p` a la superficie con unos pasos de Newton. */
  project: (p: number[], iters?: number) => number[];
};

const FAR = 1e3;

/** Caja de culling de una primitiva: la suya, ampliada con su radio de fusión y el margen. */
const reach = (s: Shape, pad: number): Box => {
  const m = s.k + pad;
  const [a, b, c, d, e, f] = s.box;
  return [a - m, b - m, c - m, d + m, e + m, f + m];
};

export function field(shapes: readonly Shape[], opts: FieldOpts): Field {
  const boxes = shapes.map((s) => reach(s, opts.pad));
  const floorK = opts.floorK ?? 0;
  const at = (x: number, y: number, z: number) => {
    let v = FAR;
    for (let i = 0; i < shapes.length; i++) {
      const b = boxes[i];
      const s = shapes[i];
      if (!b || !s) continue;
      if (x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) continue;
      v = smin(v, s.d(x, y, z), s.k);
    }
    return opts.floor === undefined ? v : smax(v, opts.floor - y, floorK);
  };
  // Gradiente con cuatro muestras en tetraedro (Quílez): la misma precisión que las seis de diferencias centrales, y su
  // media es el valor del campo en el centro (para el paso de Newton sin una quinta muestra).
  const e = opts.pad * 0.08;
  const grad = (x: number, y: number, z: number, out: number[]) => {
    const a = at(x + e, y - e, z - e);
    const b = at(x - e, y - e, z + e);
    const c = at(x - e, y + e, z - e);
    const d = at(x + e, y + e, z + e);
    const s = 1 / (4 * e);
    out[0] = (a - b - c + d) * s;
    out[1] = (-a - b + c + d) * s;
    out[2] = (-a + b - c + d) * s;
    out[3] = (a + b + c + d) * 0.25;
    return out;
  };
  const g = [0, 0, 0, 0];
  const project = (p: number[], iters = 3) => {
    for (let it = 0; it < iters; it++) {
      const x = p[0] ?? 0;
      const y = p[1] ?? 0;
      const z = p[2] ?? 0;
      const v = at(x, y, z);
      grad(x, y, z, g);
      const gx = g[0] ?? 0;
      const gy = g[1] ?? 0;
      const gz = g[2] ?? 0;
      const l2 = gx * gx + gy * gy + gz * gz;
      if (l2 < 1e-12) break;
      const s = v / l2;
      p[0] = x - gx * s;
      p[1] = y - gy * s;
      p[2] = z - gz * s;
      if (Math.abs(v) < 1e-5) break;
    }
    return p;
  };
  return { shapes, opts, at, grad, project };
}

export type Polygon = {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  /** Muestras del campo evaluadas (para medir el coste). */
  samples: number;
};

/**
 * Malla de la superficie `field = 0` dentro de `bounds`, con celdas de lado `h` (surface nets). Los vértices quedan sobre
 * la superficie y las normales son el gradiente del campo. Las caras miran hacia fuera (antihorario visto desde fuera).
 */
export function polygonize(fld: Field, bounds: Box, h: number): Polygon {
  const [x0, y0, z0, x1, y1, z1] = bounds;
  const nx = Math.max(2, Math.ceil((x1 - x0) / h) + 1);
  const ny = Math.max(2, Math.ceil((y1 - y0) / h) + 1);
  const nz = Math.max(2, Math.ceil((z1 - z0) / h) + 1);
  const val = new Float32Array(nx * ny * nz).fill(FAR);
  let samples = 0;

  // Cada primitiva, solo dentro de su caja de alcance; en el mismo orden que `field.at`, así que el resultado es idéntico.
  const { shapes, opts } = fld;
  for (const s of shapes) {
    const b = reach(s, opts.pad);
    const i0 = Math.max(0, Math.ceil((b[0] - x0) / h));
    const j0 = Math.max(0, Math.ceil((b[1] - y0) / h));
    const k0 = Math.max(0, Math.ceil((b[2] - z0) / h));
    const i1 = Math.min(nx - 1, Math.floor((b[3] - x0) / h));
    const j1 = Math.min(ny - 1, Math.floor((b[4] - y0) / h));
    const k1 = Math.min(nz - 1, Math.floor((b[5] - z0) / h));
    for (let k = k0; k <= k1; k++) {
      const z = z0 + k * h;
      for (let j = j0; j <= j1; j++) {
        const y = y0 + j * h;
        let o = i0 + nx * (j + ny * k);
        for (let i = i0; i <= i1; i++, o++) {
          val[o] = smin(val[o] ?? FAR, s.d(x0 + i * h, y, z), s.k);
          samples++;
        }
      }
    }
  }
  if (opts.floor !== undefined) {
    // Más arriba del chaflán (y un margen), el suelo no cambia el campo cerca de la superficie: solo las filas de abajo.
    const fk = opts.floorK ?? 0;
    const top = Math.min(ny - 1, Math.ceil((opts.floor + fk + 3 * h - y0) / h));
    for (let k = 0; k < nz; k++) for (let j = 0; j <= top; j++) {
      const y = y0 + j * h;
      for (let i = 0, o = nx * (j + ny * k); i < nx; i++, o++) val[o] = smax(val[o] ?? FAR, opts.floor - y, fk);
    }
  }

  // Un vértice por celda con cambio de signo: la media de los cortes en sus aristas.
  const cx = nx - 1;
  const cy = ny - 1;
  const cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const pos: number[] = [];
  const corner = new Float64Array(8);
  const BITS = [1, 2, 4] as const;
  const slab = nx * ny;
  const off = [0, 1, nx, nx + 1, slab, slab + 1, slab + nx, slab + nx + 1];
  for (let k = 0; k < cz; k++) {
    for (let j = 0; j < cy; j++) {
      let o = nx * (j + ny * k);
      for (let i = 0; i < cx; i++, o++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = val[o + (off[c] ?? 0)] ?? FAR;
          corner[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        for (let c = 0; c < 8; c++) {
          for (const bit of BITS) {
            if (c & bit) continue;
            const d = c | bit;
            const va = corner[c] ?? 0;
            const vb = corner[d] ?? 0;
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            sx += (c & 1) + ((d & 1) - (c & 1)) * t;
            sy += ((c >> 1) & 1) + (((d >> 1) & 1) - ((c >> 1) & 1)) * t;
            sz += ((c >> 2) & 1) + (((d >> 2) & 1) - ((c >> 2) & 1)) * t;
            n++;
          }
        }
        cellVert[i + cx * (j + cy * k)] = pos.length / 3;
        pos.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
      }
    }
  }

  // Un cuadrilátero por arista de la rejilla que cruza la superficie, con las cuatro celdas que la rodean.
  const idx: number[] = [];
  const cell = (i: number, j: number, k: number) => cellVert[i + cx * (j + cy * k)] ?? -1;
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) [b, d] = [d, b];
    // La diagonal más corta, para triángulos menos alargados.
    const dist = (p: number, q: number) => (pos[p * 3]! - pos[q * 3]!) ** 2 + (pos[p * 3 + 1]! - pos[q * 3 + 1]!) ** 2 + (pos[p * 3 + 2]! - pos[q * 3 + 2]!) ** 2;
    if (dist(a, c) <= dist(b, d)) idx.push(a, b, c, a, c, d);
    else idx.push(a, b, d, b, c, d);
  };
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      let o = nx * (j + ny * k);
      for (let i = 0; i < nx; i++, o++) {
        const in0 = (val[o] ?? FAR) < 0;
        if (i < cx && j >= 1 && j < cy && k >= 1 && k < cz && in0 !== (val[o + 1] ?? FAR) < 0) {
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !in0);
        }
        if (j < cy && i >= 1 && i < cx && k >= 1 && k < cz && in0 !== (val[o + nx] ?? FAR) < 0) {
          quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !in0);
        }
        if (k < cz && i >= 1 && i < cx && j >= 1 && j < cy && in0 !== (val[o + slab] ?? FAR) < 0) {
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !in0);
        }
      }
    }
  }

  // Sobre la superficie: un paso de Newton desde el vértice de la celda (que ya está a menos de una celda), con el mismo
  // gradiente como normal. Sin alejarse más de una celda (en pliegues muy cerrados, Newton podría saltar a otra hoja).
  const count = pos.length / 3;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const g = [0, 0, 0, 0];
  for (let v = 0; v < count; v++) {
    let x = pos[v * 3]!;
    let y = pos[v * 3 + 1]!;
    let z = pos[v * 3 + 2]!;
    fld.grad(x, y, z, g);
    const f = g[3]!;
    const gx = g[0]!;
    const gy = g[1]!;
    const gz = g[2]!;
    const l2 = gx * gx + gy * gy + gz * gz;
    if (l2 > 1e-12) {
      let s = f / l2;
      const step = Math.abs(s) * Math.sqrt(l2);
      if (step > h) s *= h / step;
      x -= gx * s;
      y -= gy * s;
      z -= gz * s;
    }
    position[v * 3] = x;
    position[v * 3 + 1] = y;
    position[v * 3 + 2] = z;
    const gl = Math.sqrt(l2) || 1;
    normal[v * 3] = gx / gl;
    normal[v * 3 + 1] = l2 > 1e-12 ? gy / gl : 1;
    normal[v * 3 + 2] = gz / gl;
  }
  return { position, normal, index: Uint32Array.from(idx), samples };
}
