/**
 * Azar y ruido deterministas del diorama: la escena es igual en cada visita (y en las capturas de las pruebas).
 *
 *  - `rng`: generador de números pseudoaleatorios con semilla.
 *  - `makeNoise`: ruido de valor 2D suave en [0, 1] (relieve del prado, manchas de color).
 *  - `makeNoise3` y `fbm3`: ruido de valor 3D y su suma por octavas, para deformar superficies orgánicas (follaje,
 *    piedras, la felpa del gorro) sin costuras: se evalúa en la posición, no en las UV.
 */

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

const ease = (t: number) => t * t * (3 - 2 * t);

/** Ruido de valor 2D suave y determinista, en [0, 1]. */
export function makeNoise(seed = 1): (x: number, z: number) => number {
  const hash = (ix: number, iz: number) => {
    let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 144665)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, z) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fz = ease(z - iz);
    const a = hash(ix, iz);
    const b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1);
    const d = hash(ix + 1, iz + 1);
    const top = a + (b - a) * fx;
    const bottom = c + (d - c) * fx;
    return top + (bottom - top) * fz;
  };
}

/** Ruido de valor 3D suave y determinista, en [0, 1]. */
export function makeNoise3(seed = 1): (x: number, y: number, z: number) => number {
  const hash = (ix: number, iy: number, iz: number) => {
    let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 1540483477) + Math.imul(seed, 144665)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const fz = ease(z - iz);
    const near = l(l(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), l(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy);
    const far = l(l(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), l(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy);
    return l(near, far, fz);
  };
}

/** Suma de octavas de `noise` centrada en 0 (≈ [-1, 1]): cada octava dobla la frecuencia y pesa la mitad. */
export function fbm3(noise: (x: number, y: number, z: number) => number, x: number, y: number, z: number, octaves = 3): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += (noise(x * f + o * 17.3, y * f - o * 9.1, z * f + o * 5.7) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}
