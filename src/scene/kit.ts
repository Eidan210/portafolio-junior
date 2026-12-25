/**
 * Kit del diorama: lo que comparten todos los módulos de la escena 3D (`lighting`, `environment`, `deskSetup`, `mascot`).
 *
 *  - Materiales PBR por rol (madera, metal, plástico, cerámica, tela…): `MeshStandardMaterial` con su rugosidad y metalicidad
 *    y sus mapas procedurales (`textures.ts`): veta en la madera, tafetán en la tela, grietas en la corteza, moteado en la
 *    piedra. En alta, además, el relieve y la rugosidad por textura (y las rayas de cepillado del metal); en media se quedan
 *    fuera porque son tres lecturas de textura más por píxel en lo que llena la pantalla. En la baja, `MeshLambertMaterial`
 *    (sin entorno ni sombras: es la que corren las pruebas con render por software) y solo el color de la veta.
 *  - Geometría continua: cajas redondeadas con normales de la propia curva (sin aristas vivas ni facetas), normales suaves por
 *    posición para superficies deformadas (sin la línea de la costura), desplazamiento orgánico y tubos que se afinan.
 *  - Fusión de piezas estáticas: las cajas y formas fijas no se crean como mallas sueltas; se acumulan por rol de material
 *    (con su color en los vértices) y `flush()` las funde en una sola malla por rol. Cientos de piezas, pocas llamadas.
 *  - Sombras de contacto: manchas suaves instanciadas bajo patas, taza, gato, cajas… que dan el oscurecimiento de las
 *    esquinas que el mapa de sombras del sol no calcula.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { barkMaps, brushedMaps, deskMaps, leatherMaps, meshMaps, plankMaps, powderMaps, sleeveMaps, stoneMaps, weaveMaps, type SurfaceMaps } from "@/scene/textures";
import type { SceneQuality } from "@/scene/world";

/* ---------- utilidades ---------- */

export { makeNoise, makeNoise3, fbm3, rng } from "@/scene/noise";

/** Oscurece (k < 1) o aclara (k > 1) un color 0xRRGGBB. */
export function shade(rgb: number, k: number): number {
  const r = Math.min(255, Math.round(((rgb >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((rgb >> 8) & 255) * k));
  const b = Math.min(255, Math.round((rgb & 255) * k));
  return (r << 16) | (g << 8) | b;
}

/** Mezcla dos colores 0xRRGGBB (k = 0 → a, k = 1 → b). */
export function mix(a: number, b: number, k: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* ---------- geometría continua ---------- */

const boxCache = new Map<string, THREE.BufferGeometry>();

/**
 * Caja redondeada de `w × h × d` centrada en el origen: la suma de Minkowski de una caja interior y una esfera de radio `r`.
 * Cada cara es una rejilla cuyas filas exteriores se curvan hasta la mitad de la arista, y la normal de cada vértice es la
 * de la propia curva: el borde se sombrea continuo, sin facetas ni aristas vivas. Las UV van en unidades del mundo,
 * proyectadas por la cara (en la de arriba, x y z; en las laterales, la horizontal y la altura), así que la veta, el
 * cepillado o el tejido tienen la misma escala en cualquier pieza. `seg` = tramos de la curva por media arista; `flat` =
 * tramos por unidad en la parte plana (0: una sola cara plana). La geometría es compartida: se clona antes de deformarla.
 */
export function roundedBox(w: number, h: number, d: number, radius: number, seg?: number, flat = 0): THREE.BufferGeometry {
  const r = Math.max(0, Math.min(radius, Math.min(w, h, d) * 0.5));
  const n = r < 0.006 ? 0 : (seg ?? (r >= 0.2 ? 3 : r >= 0.07 ? 2 : 1));
  const key = `${w}|${h}|${d}|${r}|${n}|${flat}`;
  const hit = boxCache.get(key);
  if (hit) return hit;
  const half = [w / 2, h / 2, d / 2] as const;
  const inner = [half[0] - r, half[1] - r, half[2] - r] as const;
  const samples = (axis: 0 | 1 | 2): number[] => {
    const H = half[axis];
    const I = inner[axis];
    if (n === 0) return [-H, H];
    const out: number[] = [];
    for (let m = 0; m <= n; m++) out.push(-H + (r * m) / n);
    // La parte plana también se puede subdividir (`flat` tramos por unidad): para deformarla después (un cuerpo mullido).
    const f = flat > 0 ? Math.max(1, Math.round(2 * I * flat)) : 1;
    for (let m = 1; m < f; m++) out.push(-I + (2 * I * m) / f);
    for (let m = 0; m <= n; m++) {
      if (m === 0 && I < 1e-6) continue;
      out.push(I + (r * m) / n);
    }
    return out;
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const q = [0, 0, 0];
  const p = [0, 0, 0];
  const dir = [0, 0, 0];
  /** Punto de la caja exterior → punto de la superficie redondeada y su normal. */
  const round = (axis: 0 | 1 | 2, sign: number) => {
    let len = 0;
    for (let a = 0; a < 3; a++) {
      const I = inner[a as 0 | 1 | 2];
      const c = Math.max(-I, Math.min(I, q[a] ?? 0));
      dir[a] = (q[a] ?? 0) - c;
      p[a] = c;
      len += (dir[a] ?? 0) ** 2;
    }
    len = Math.sqrt(len);
    for (let a = 0; a < 3; a++) {
      const v = len > 1e-9 ? (dir[a] ?? 0) / len : a === axis ? sign : 0;
      dir[a] = v;
      p[a] = (p[a] ?? 0) + v * r;
    }
    if (r === 0) for (let a = 0; a < 3; a++) p[a] = q[a] ?? 0;
  };
  type V = { p: [number, number, number]; n: [number, number, number]; uv: [number, number] };
  const vert = (axis: 0 | 1 | 2, sign: number): V => {
    round(axis, sign);
    const px = p[0] ?? 0;
    const py = p[1] ?? 0;
    const pz = p[2] ?? 0;
    const uv: [number, number] = axis === 1 ? [px, pz] : axis === 0 ? [pz, py] : [px, py];
    return { p: [px, py, pz], n: [dir[0] ?? 0, dir[1] ?? 0, dir[2] ?? 0], uv };
  };
  const emit = (a: V, b: V, c: V, axis: 0 | 1 | 2, sign: number) => {
    const e1 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
    const e2 = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]];
    const cr = [(e1[1] ?? 0) * (e2[2] ?? 0) - (e1[2] ?? 0) * (e2[1] ?? 0), (e1[2] ?? 0) * (e2[0] ?? 0) - (e1[0] ?? 0) * (e2[2] ?? 0), (e1[0] ?? 0) * (e2[1] ?? 0) - (e1[1] ?? 0) * (e2[0] ?? 0)];
    const area = Math.hypot(cr[0] ?? 0, cr[1] ?? 0, cr[2] ?? 0);
    if (area < 1e-12) return;
    const list = (cr[axis] ?? 0) * sign < 0 ? [a, c, b] : [a, b, c];
    for (const v of list) {
      pos.push(...v.p);
      nor.push(...v.n);
      uvs.push(...v.uv);
    }
  };
  for (const axis of [0, 1, 2] as const) {
    const j = ((axis + 1) % 3) as 0 | 1 | 2;
    const k = ((axis + 2) % 3) as 0 | 1 | 2;
    const sj = samples(j);
    const sk = samples(k);
    for (const sign of [-1, 1]) {
      const grid: V[][] = [];
      for (const a of sj) {
        const row: V[] = [];
        for (const b of sk) {
          q[axis] = sign * half[axis];
          q[j] = a;
          q[k] = b;
          row.push(vert(axis, sign));
        }
        grid.push(row);
      }
      for (let ia = 0; ia + 1 < grid.length; ia++) {
        const r0 = grid[ia];
        const r1 = grid[ia + 1];
        if (!r0 || !r1) continue;
        for (let ib = 0; ib + 1 < r0.length; ib++) {
          const v00 = r0[ib];
          const v01 = r0[ib + 1];
          const v10 = r1[ib];
          const v11 = r1[ib + 1];
          if (!v00 || !v01 || !v10 || !v11) continue;
          emit(v00, v10, v11, axis, sign);
          emit(v00, v11, v01, axis, sign);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  boxCache.set(key, geo);
  return geo;
}

/** Libera las geometrías compartidas (al cerrar la escena). */
export function disposeGeoCache(): void {
  boxCache.forEach((g) => g.dispose());
  boxCache.clear();
}

/**
 * Normales suaves por posición: promedia las de todas las caras que tocan un punto, aunque la malla lo repita (costura de
 * UV de una esfera o un torno). Así una superficie deformada se sombrea continua, sin la línea de la costura.
 */
export function smoothNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const index = geo.getIndex();
  const count = pos.count;
  const keyOf = (i: number) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  const ids = new Map<string, number>();
  const slot = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const k = keyOf(i);
    let s = ids.get(k);
    if (s === undefined) {
      s = ids.size;
      ids.set(k, s);
    }
    slot[i] = s;
  }
  const acc = new Float32Array(ids.size * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const tris = index ? index.count / 3 : count / 3;
  for (let t = 0; t < tris; t++) {
    const ia = index ? index.getX(t * 3) : t * 3;
    const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib);
    c.fromBufferAttribute(pos, ic);
    // Mismo convenio que `computeVertexNormals`: (C − B) × (A − B), hacia fuera en un triángulo antihorario.
    c.sub(b);
    a.sub(b);
    c.cross(a);
    for (const i of [ia, ib, ic]) {
      const s = (slot[i] ?? 0) * 3;
      acc[s] = (acc[s] ?? 0) + c.x;
      acc[s + 1] = (acc[s + 1] ?? 0) + c.y;
      acc[s + 2] = (acc[s + 2] ?? 0) + c.z;
    }
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const s = (slot[i] ?? 0) * 3;
    a.set(acc[s] ?? 0, acc[s + 1] ?? 0, acc[s + 2] ?? 1).normalize();
    out[i * 3] = a.x;
    out[i * 3 + 1] = a.y;
    out[i * 3 + 2] = a.z;
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return geo;
}

/**
 * Desplaza cada vértice a lo largo de su normal `f(x, y, z)` unidades y recalcula las normales suaves: piedras, follaje,
 * la felpa del gorro. La geometría debe traer normales (las de una esfera o un tubo).
 */
export function displace(geo: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const cache = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Los vértices repetidos (costuras) se mueven igual: la superficie sigue cerrada.
    const k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let d = cache.get(k);
    if (d === undefined) {
      d = f(x, y, z);
      cache.set(k, d);
    }
    pos.setXYZ(i, x + nor.getX(i) * d, y + nor.getY(i) * d, z + nor.getZ(i) * d);
  }
  pos.needsUpdate = true;
  const before = Float32Array.from(nor.array as ArrayLike<number>);
  smoothNormals(geo);
  // Si el sentido de giro de la geometría dejara las normales hacia dentro, se dan la vuelta (deben seguir a las de antes).
  const after = geo.getAttribute("normal");
  let agree = 0;
  for (let i = 0; i < after.count; i++) agree += after.getX(i) * (before[i * 3] ?? 0) + after.getY(i) * (before[i * 3 + 1] ?? 0) + after.getZ(i) * (before[i * 3 + 2] ?? 0);
  if (agree < 0) {
    for (let i = 0; i < after.count; i++) after.setXYZ(i, -after.getX(i), -after.getY(i), -after.getZ(i));
    after.needsUpdate = true;
  }
  return geo;
}

/**
 * Tubo que se afina de `r0` a `r1` a lo largo de una curva (raíces, ramas, la cola del gato): un `TubeGeometry` cuyos anillos
 * se escalan alrededor de su centro; `profile` permite otra ley de grosor (0 → 1 a lo largo).
 */
export function taperTube(curve: THREE.Curve<THREE.Vector3>, segments: number, radial: number, r0: number, r1: number, profile?: (u: number) => number): THREE.TubeGeometry {
  const geo = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const pos = geo.getAttribute("position");
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, c);
    const rr = profile ? profile(u) : lerp(r0, r1, u);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(rr).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  return geo;
}

/**
 * Tubo a lo largo de una curva con las UV en unidades del mundo (u a lo largo, v alrededor): la trenza de los cables o el
 * tejido tienen la misma escala en cualquier tubo, sea cual sea su largo o su grosor.
 */
export function cableGeometry(curve: THREE.Curve<THREE.Vector3>, r: number, seg = 64, radial = 8, closed = false): THREE.TubeGeometry {
  const geo = new THREE.TubeGeometry(curve, seg, r, radial, closed);
  const uv = geo.getAttribute("uv");
  const L = curve.getLength();
  const C = 2 * Math.PI * r;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * L, uv.getY(k) * C);
  return geo;
}

/**
 * Hélice alrededor de una curva guía (muelles, cable rizado, cable trenzado): `turns` vueltas de radio `r` entre `t0` y `t1` de
 * la guía, empezando en el ángulo `phase`; fuera de ese tramo, el camino sigue la guía recto. Devuelve los puntos (para un
 * tubo por ellos).
 */
export function helixAround(guide: THREE.Curve<THREE.Vector3>, r: number, turns: number, t0 = 0, t1 = 1, samples = 0, phase = 0): THREE.Vector3[] {
  const n = samples || Math.max(24, Math.round(turns * 14));
  const frames = guide.computeFrenetFrames(n, false);
  const out: THREE.Vector3[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const p = guide.getPointAt(t);
    const inside = t >= t0 && t <= t1;
    if (inside) {
      const a = phase + ((t - t0) / Math.max(1e-6, t1 - t0)) * turns * Math.PI * 2;
      // Entra y sale de la hélice con suavidad (el radio crece en el primer y el último 4 % del tramo).
      const e = Math.min(1, Math.min(t - t0, t1 - t) / Math.max(1e-6, (t1 - t0) * 0.04));
      const N = frames.normals[k] ?? new THREE.Vector3(1, 0, 0);
      const B = frames.binormals[k] ?? new THREE.Vector3(0, 0, 1);
      p.addScaledVector(N, Math.cos(a) * r * e).addScaledVector(B, Math.sin(a) * r * e);
    }
    out.push(p);
  }
  return out;
}

/**
 * Funde piezas en una geometría no indexada con solo los atributos `keep` (las que no traen color lo ponen blanco). Para
 * modelos de varias piezas que se mueven juntos (Clawd, el gato): una malla, una llamada de dibujo.
 */
/** Ordena las instancias de la más cercana a `ojo` a la más lejana (con sus atributos): las de delante tapan antes a las de atrás. */
export function deCercaALejos(im: THREE.InstancedMesh, ojo: THREE.Vector3): void {
  const n = im.count;
  const a = im.instanceMatrix.array;
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = (a[i * 16 + 12]! - ojo.x) ** 2 + (a[i * 16 + 13]! - ojo.y) ** 2 + (a[i * 16 + 14]! - ojo.z) ** 2;
  const orden = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x]! - d[y]!);
  const mueve = (at: THREE.BufferAttribute | null | undefined) => {
    if (!at) return;
    const s = at.itemSize;
    const de = at.array.slice(0, n * s);
    orden.forEach((k, i) => {
      for (let c = 0; c < s; c++) at.array[i * s + c] = de[k * s + c]!;
    });
    at.needsUpdate = true;
  };
  mueve(im.instanceMatrix);
  mueve(im.instanceColor);
  for (const at of Object.values(im.geometry.attributes)) if (at instanceof THREE.InstancedBufferAttribute) mueve(at);
}

export function fuse(parts: readonly THREE.BufferGeometry[], keep: readonly ("position" | "normal" | "uv" | "color")[] = ["position", "normal"]): THREE.BufferGeometry {
  const ready = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    if (keep.includes("normal") && !g.getAttribute("normal")) g.computeVertexNormals();
    const n = g.getAttribute("position").count;
    if (keep.includes("color") && !g.getAttribute("color")) g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    if (keep.includes("uv") && !g.getAttribute("uv")) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name as (typeof keep)[number])) g.deleteAttribute(name);
    return g;
  });
  return mergeGeometries(ready, false) ?? new THREE.BufferGeometry();
}

/** Pinta una geometría con un color por vértice calculado (posición y normal en el espacio de la pieza). */
export function paint(geo: THREE.BufferGeometry, f: (p: THREE.Vector3, n: THREE.Vector3) => number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    if (nor) n.fromBufferAttribute(nor, i);
    c.setHex(f(p, n));
    out[i * 3] = c.r;
    out[i * 3 + 1] = c.g;
    out[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}

/** Esfera unitaria deformada punto a punto (`f` recibe la posición y la cambia): cuerpos orgánicos (el gato, el patito, el ratón). */
export function sculpt(wSeg: number, hSeg: number, f: (p: THREE.Vector3) => void): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, wSeg, hSeg);
  const pos = geo.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    f(p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return smoothNormals(geo);
}

/**
 * Lazo horizontal de esquinas redondeadas (semiejes `ax` × `az`, radio de esquina `rc`, a la altura `y`), muestreado por
 * longitud de arco: el camino del ribete del gorro, de la costura de la alfombrilla o de la tira de luz del teclado.
 */
export function roundedRectPath(ax: number, az: number, rc: number, y: number, n: number): THREE.CatmullRomCurve3 {
  const sx = ax - rc;
  const sz = az - rc;
  const sh = new THREE.Shape();
  sh.moveTo(-sx, -az);
  sh.lineTo(sx, -az);
  sh.absarc(sx, -sz, rc, -Math.PI / 2, 0, false);
  sh.lineTo(ax, sz);
  sh.absarc(sx, sz, rc, 0, Math.PI / 2, false);
  sh.lineTo(-sx, az);
  sh.absarc(-sx, sz, rc, Math.PI / 2, Math.PI, false);
  sh.lineTo(-ax, -sz);
  sh.absarc(-sx, -sz, rc, Math.PI, Math.PI * 1.5, false);
  const pts = sh.getSpacedPoints(n).slice(0, n);
  return new THREE.CatmullRomCurve3(
    pts.map((q) => new THREE.Vector3(q.x, y, q.y)),
    true,
    "centripetal",
  );
}

/**
 * Arcoíris en una tira (la u recorre el círculo de tonos): las luces RGB continuas del teclado y la torre lo usan como mapa
 * y lo hacen correr moviendo `offset.x`, sin tocar un solo vértice.
 */
export function hueTexture(sat = 0.85, light = 0.55): THREE.CanvasTexture {
  const w = 256;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = 2;
  const g = cv.getContext("2d");
  if (g) {
    for (let x = 0; x < w; x++) {
      g.fillStyle = `hsl(${((x + 0.5) / w) * 360}, ${sat * 100}%, ${light * 100}%)`;
      g.fillRect(x, 0, 1, 2);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* ---------- materiales ---------- */

/** Capa de los emisores con halo (bloom selectivo): se añade con `kit.glow` además de la 0, así que clics y sombras no cambian. */
export const BLOOM_LAYER = 1;

export type Kind = "wood" | "deskwood" | "metal" | "chrome" | "plastic" | "matte" | "fabric" | "ceramic" | "leaf" | "paper" | "bark" | "stone" | "powder" | "braid" | "rubber" | "leather" | "mesh";

const PRESET: Record<Kind, { rough: number; metal: number }> = {
  wood: { rough: 0.6, metal: 0 },
  deskwood: { rough: 0.5, metal: 0 },
  metal: { rough: 0.38, metal: 0.85 },
  chrome: { rough: 0.16, metal: 1 },
  plastic: { rough: 0.48, metal: 0 },
  matte: { rough: 0.92, metal: 0 },
  fabric: { rough: 1, metal: 0 },
  ceramic: { rough: 0.22, metal: 0 },
  leaf: { rough: 0.78, metal: 0 },
  paper: { rough: 0.95, metal: 0 },
  bark: { rough: 0.96, metal: 0 },
  stone: { rough: 0.88, metal: 0 },
  // Pintura en polvo (marco de la mesa, brazos de monitor): dieléctrica y satinada, con piel de naranja en alta.
  powder: { rough: 0.6, metal: 0 },
  // Funda trenzada de los cables.
  braid: { rough: 0.66, metal: 0 },
  // Goma (patas, ruedas del ratón, juntas).
  rubber: { rough: 0.85, metal: 0 },
  // Cuero sintético (cojines y cabecero de la silla): satinado, con su grano.
  leather: { rough: 0.55, metal: 0 },
  // Malla transpirable (respaldo de la silla): hebras mates sobre un fondo oscuro.
  mesh: { rough: 0.85, metal: 0 },
};

export type MatExtra = {
  emissive?: number;
  emissiveIntensity?: number;
  map?: THREE.Texture | null;
  transparent?: boolean;
  opacity?: number;
  rough?: number;
  metal?: number;
  flat?: boolean;
  side?: THREE.Side;
};

export type BakeOpts = {
  bevel?: number;
  /** Tramos de la curva del borde (por defecto, según el radio). */
  seg?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  /** Desplazamiento de las UV (cada tabla toma un trozo distinto de la veta). */
  u0?: number;
  v0?: number;
};

/** Color «propio»: la pieza conserva los colores por vértice que ya trae su geometría. */
export const KEEP = -1;

/** Una pieza de un conjunto que se mueve unido (cabeza, cola…): su geometría, color y posición dentro del grupo. */
export type PartSpec = { geo: THREE.BufferGeometry; rgb: number; x: number; y: number; z: number; o?: BakeOpts };

export type KitOptions = { scene: THREE.Scene; quality: SceneQuality; shadows: boolean };

/** Degradado radial en un canvas: la base de los brillos (puntos aditivos) y de los charcos de luz. */
export function radialTexture(stops: readonly (readonly [number, string])[]): THREE.CanvasTexture {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const g = cv.getContext("2d");
  if (g) {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (const [o, c] of stops) grd.addColorStop(o, c);
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Mancha suave para las sombras de contacto (alfa radial). */
function blobTexture(): THREE.CanvasTexture {
  const s = 128;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const g = cv.getContext("2d");
  if (g) {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, "rgba(0,0,0,1)");
    grd.addColorStop(0.45, "rgba(0,0,0,0.6)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKit(opts: KitOptions) {
  const { scene, quality, shadows } = opts;
  const pbr = quality !== "baja";
  // Relieve (`bumpMap`) y rugosidad por textura, solo en alta: son tres lecturas de textura más por píxel en superficies que
  // llenan la pantalla (prado, tarima, mesa), lo que más pesa en un teléfono. En media y baja queda la veta, que es color.
  const relief = quality === "alta";
  const disposables: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  /* --- mapas procedurales por rol (se pintan la primera vez que alguien los usa) --- */
  const surfaces = new Map<Kind, SurfaceMaps | null>();
  const surfaceOf = (kind: Kind): SurfaceMaps | null => {
    if (surfaces.has(kind)) return surfaces.get(kind) ?? null;
    let s: SurfaceMaps | null = null;
    // En baja solo la veta (es color: no cuesta luz); en media también el tejido y la piedra; el relieve y la rugosidad,
    // solo en alta (el cepillado del metal no tiene color, así que fuera de alta ni se pinta).
    if (kind === "deskwood") s = deskMaps();
    else if (kind === "wood") s = plankMaps();
    else if (kind === "bark") s = barkMaps();
    else if (relief && kind === "metal") s = brushedMaps();
    else if (pbr && kind === "fabric") s = weaveMaps();
    else if (pbr && kind === "stone") s = stoneMaps();
    else if (relief && kind === "powder") s = powderMaps();
    else if (pbr && kind === "braid") s = sleeveMaps();
    else if (pbr && kind === "leather") s = leatherMaps();
    else if (pbr && kind === "mesh") s = meshMaps();
    if (s) for (const t of new Set([s.map, s.bump, s.rough])) if (t) own(t);
    surfaces.set(kind, s);
    return s;
  };

  /* --- materiales con color propio (piezas que se mueven o brillan solas) --- */
  const matCache = new Map<string, THREE.Material>();
  const build = (kind: Kind, rgb: number, vertex: boolean, extra: MatExtra = {}): THREE.Material => {
    const p = PRESET[kind];
    const surf = extra.map === undefined ? surfaceOf(kind) : null;
    const rough = extra.rough ?? (relief && surf?.rough ? (surf.roughness ?? p.rough) : p.rough);
    const metal = extra.metal ?? p.metal;
    const common = {
      color: vertex ? 0xffffff : rgb,
      vertexColors: vertex,
      map: extra.map ?? surf?.map ?? null,
      transparent: extra.transparent ?? false,
      opacity: extra.opacity ?? 1,
      side: extra.side ?? THREE.FrontSide,
    };
    if (!pbr) {
      // Sin entorno que reflejar, un metal sería casi negro: en calidad baja se aclara su color base.
      const m = new THREE.MeshLambertMaterial({
        ...common,
        color: vertex ? 0xffffff : metal > 0.5 ? shade(rgb, 1.35) : rgb,
        emissive: extra.emissive ?? 0x000000,
        emissiveIntensity: extra.emissiveIntensity ?? 1,
      });
      return own(m);
    }
    const m = new THREE.MeshStandardMaterial({
      ...common,
      roughness: rough,
      metalness: metal,
      roughnessMap: relief ? (surf?.rough ?? null) : null,
      bumpMap: relief ? (surf?.bump ?? null) : null,
      bumpScale: surf?.bumpScale ?? 1,
      emissive: extra.emissive ?? 0x000000,
      emissiveIntensity: extra.emissiveIntensity ?? 1,
      flatShading: extra.flat ?? false,
    });
    return own(m);
  };
  const mat = (kind: Kind, rgb: number, extra?: MatExtra): THREE.Material => {
    const key = `${kind}|${rgb}|${extra ? JSON.stringify({ ...extra, map: extra.map ? extra.map.uuid : null }) : ""}`;
    let m = matCache.get(key);
    if (!m) {
      m = build(kind, rgb, false, extra);
      matCache.set(key, m);
    }
    return m;
  };
  /** Material de los acumulados (color en los vértices): uno por rol, con los mapas de su rol. */
  const vmatCache = new Map<Kind, THREE.Material>();
  const vmat = (kind: Kind): THREE.Material => {
    let m = vmatCache.get(kind);
    if (!m) {
      m = build(kind, 0xffffff, true);
      vmatCache.set(kind, m);
    }
    return m;
  };
  /** Marca un emisor para el bloom selectivo (en calidad alta le sale un halo). */
  const glow = <O extends THREE.Object3D>(o: O): O => {
    o.layers.enable(BLOOM_LAYER);
    return o;
  };
  /** Brillo propio, sin luces ni tone mapping: bombillas, LEDs, pantallas. */
  const emit = (rgb: number, extra: { transparent?: boolean; opacity?: number } = {}): THREE.MeshBasicMaterial =>
    own(new THREE.MeshBasicMaterial({ color: rgb, toneMapped: false, transparent: extra.transparent ?? false, opacity: extra.opacity ?? 1 }));

  /* --- piezas estáticas acumuladas por rol --- */
  type Bucket = { geos: THREE.BufferGeometry[]; solidKind: Kind };
  const buckets = new Map<Kind, Bucket>();
  const col = new THREE.Color();
  const tmpM = new THREE.Matrix4();
  const tmpW = new THREE.Matrix4();
  const tmpL = new THREE.Matrix4();
  const tmpE = new THREE.Euler();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3();

  const worldOf = (parent: THREE.Object3D | undefined, out: THREE.Matrix4) => {
    if (!parent) return out.identity();
    parent.updateWorldMatrix(true, false);
    return out.copy(parent.matrixWorld);
  };

  /** Prepara una copia de `geo` colocada (en `world` ∘ local), con color por vértice y solo los atributos comunes. */
  const prepare = (geo: THREE.BufferGeometry, rgb: number, x: number, y: number, z: number, world: THREE.Matrix4 | null, o: BakeOpts): THREE.BufferGeometry => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.getAttribute("position")?.count ?? 0) * 2), 2));
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    tmpE.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
    tmpQ.setFromEuler(tmpE);
    tmpP.set(x, y, z);
    tmpS.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    tmpL.compose(tmpP, tmpQ, tmpS);
    g.applyMatrix4(world ? tmpM.copy(world).multiply(tmpL) : tmpL);
    const n = g.getAttribute("position").count;
    if (o.u0 || o.v0) {
      const uv = g.getAttribute("uv");
      for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) + (o.u0 ?? 0), uv.getY(i) + (o.v0 ?? 0));
    }
    if (rgb !== KEEP || !g.getAttribute("color")) {
      col.setHex(rgb === KEEP ? 0xffffff : rgb);
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    }
    // Solo los atributos comunes: así todas las piezas se pueden fundir.
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) g.deleteAttribute(name);
    return g;
  };

  /** Mete una geometría cualquiera (sin tocarla) en el acumulado de su rol, ya colocada y teñida. */
  const put = (geo: THREE.BufferGeometry, kind: Kind, rgb: number, x: number, y: number, z: number, parent?: THREE.Object3D, o: BakeOpts = {}) => {
    const g = prepare(geo, rgb, x, y, z, parent ? worldOf(parent, tmpW) : null, o);
    let b = buckets.get(kind);
    if (!b) {
      b = { geos: [], solidKind: kind };
      buckets.set(kind, b);
    }
    b.geos.push(g);
  };

  /** Funde un conjunto de piezas en UNA malla (color por vértice), colocada en `parent`: una llamada de dibujo por conjunto. */
  const bake = (list: readonly PartSpec[], kind: Kind, parent?: THREE.Object3D, cast = true): THREE.Mesh => {
    const geos = list.map((p) => prepare(p.geo, p.rgb, p.x, p.y, p.z, null, p.o ?? {}));
    const merged = mergeGeometries(geos, false) ?? new THREE.BufferGeometry();
    geos.forEach((g) => g.dispose());
    own(merged);
    const m = new THREE.Mesh(merged, vmat(kind));
    (parent ?? scene).add(m);
    return shadowed(m, cast, true);
  };

  /** Caja redondeada como pieza de un conjunto (para `bake`). */
  const part = (w: number, h: number, d: number, rgb: number, x: number, y: number, z: number, o: BakeOpts = {}): PartSpec => ({
    geo: roundedBox(w, h, d, o.bevel ?? Math.min(0.08, Math.min(w, h, d) * 0.22), o.seg),
    rgb,
    x,
    y,
    z,
    o,
  });

  /** Caja redondeada, fija: va al acumulado de su rol. `bevel` es el radio de sus bordes. */
  const box = (w: number, h: number, d: number, kind: Kind, rgb: number, x: number, y: number, z: number, parent?: THREE.Object3D, o: BakeOpts = {}) => {
    const bevel = o.bevel ?? Math.min(0.08, Math.min(w, h, d) * 0.22);
    put(roundedBox(w, h, d, bevel, o.seg), kind, rgb, x, y, z, parent, o);
  };

  /** Caja redondeada como malla suelta (para lo que se mueve o cambia de color). */
  const solid = (w: number, h: number, d: number, kind: Kind, rgb: number, x: number, y: number, z: number, parent?: THREE.Object3D, o: BakeOpts & { extra?: MatExtra } = {}) => {
    const bevel = o.bevel ?? Math.min(0.08, Math.min(w, h, d) * 0.22);
    const m = new THREE.Mesh(roundedBox(w, h, d, bevel, o.seg), mat(kind, rgb, o.extra));
    m.position.set(x, y, z);
    m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
    if (o.sx !== undefined || o.sy !== undefined || o.sz !== undefined) m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    (parent ?? scene).add(m);
    return shadowed(m);
  };

  /** Malla suelta con una geometría propia (se libera con el kit). */
  const mesh = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, castShadow = true, receiveShadow = true) => {
    own(geo);
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    (parent ?? scene).add(m);
    return shadowed(m, castShadow, receiveShadow);
  };

  const shadowed = <T extends THREE.Object3D>(o: T, cast = true, receive = true): T => {
    if (shadows) {
      o.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = cast;
          c.receiveShadow = receive;
        }
      });
    }
    return o;
  };

  /** Malla instanciada con las banderas de sombra puestas. */
  const instanced = (geo: THREE.BufferGeometry, material: THREE.Material, count: number, cast = true, receive = true, parent?: THREE.Object3D) => {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, count));
    m.count = count;
    if (shadows) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
    (parent ?? scene).add(m);
    return m;
  };

  /* --- sombras de contacto --- */
  const blobs: { x: number; y: number; z: number; rx: number; rz: number; a: number; rot: number }[] = [];
  const blob = (x: number, y: number, z: number, rx: number, rz: number, a = 1, rot = 0) => {
    blobs.push({ x, y, z, rx, rz, a, rot });
  };
  /** Funde lo acumulado: una malla por rol de material, más las sombras de contacto. */
  const flush = () => {
    buckets.forEach((b, kind) => {
      const merged = mergeGeometries(b.geos, false);
      b.geos.forEach((g) => g.dispose());
      b.geos.length = 0;
      if (!merged) return;
      own(merged);
      const m = new THREE.Mesh(merged, vmat(kind));
      m.name = `baked-${kind}`;
      scene.add(shadowed(m));
    });
    buckets.clear();
    if (blobs.length) {
      const tex = own(blobTexture());
      const plane = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
      const dummy = new THREE.Object3D();
      // En alta el sol ya proyecta sombras: las manchas solo oscurecen las esquinas; en las demás son la sombra.
      const base = shadows ? 0.26 : 0.4;
      // Tres intensidades (suave, normal y fuerte): una llamada de dibujo por cada una que se use.
      const classes: { max: number; k: number }[] = [
        { max: 0.6, k: 0.6 },
        { max: 1.2, k: 1 },
        { max: Infinity, k: 1.5 },
      ];
      let from = -Infinity;
      for (const cls of classes) {
        const list = blobs.filter((b) => b.a > from && b.a <= cls.max);
        from = cls.max;
        if (!list.length) continue;
        const mt = own(
          new THREE.MeshBasicMaterial({
            map: tex,
            color: 0x000000,
            transparent: true,
            opacity: Math.min(0.85, base * cls.k),
            depthWrite: false,
            toneMapped: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          }),
        );
        const im = new THREE.InstancedMesh(plane, mt, list.length);
        list.forEach((b, i) => {
          dummy.position.set(b.x, b.y + 0.02, b.z);
          dummy.rotation.set(0, b.rot, 0);
          dummy.scale.set(b.rx * 2, 1, b.rz * 2);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        });
        im.renderOrder = 1;
        im.name = "contact-shadows";
        scene.add(im);
      }
      blobs.length = 0;
    }
  };

  /* --- brillos: puntos con mezcla aditiva (bombillas, luciérnagas, la bombilla de la lámpara) --- */
  let glowTex: THREE.CanvasTexture | null = null;
  const glowPoints = (positions: Float32Array, size: number, color = 0xffffff) => {
    if (!glowTex) {
      glowTex = own(
        radialTexture([
          [0, "rgba(255, 244, 205, 1)"],
          [0.28, "rgba(255, 214, 140, 0.55)"],
          [1, "rgba(255, 190, 110, 0)"],
        ]),
      );
    }
    const geo = own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = own(
      new THREE.PointsMaterial({ map: glowTex, size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color, opacity: 0, fog: false, toneMapped: false }),
    );
    const pts = new THREE.Points(geo, material);
    pts.frustumCulled = false;
    scene.add(pts);
    return { pts, material, geo };
  };

  /* --- puntos suaves con tamaño y opacidad propios por partícula (vapor, polvo) --- */
  /** Píxeles por unidad de mundo a distancia 1: lo fija `world.ts` en cada `resize` (alto en px · dpr / 2·tan(fov/2)). */
  const pointScale = { value: 600 };
  const softPoints = (count: number, color: number) => {
    const geo = own(new THREE.BufferGeometry());
    const position = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const alpha = new Float32Array(count);
    geo.setAttribute("position", new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const uColor = { value: new THREE.Color(color) };
    const material = own(
      new THREE.ShaderMaterial({
        uniforms: { uColor, uScale: pointScale },
        vertexShader: `
          attribute float aSize;
          attribute float aAlpha;
          uniform float uScale;
          varying float vA;
          void main() {
            vA = aAlpha;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = max(1.0, aSize * uScale / -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor;
          varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float a = 1.0 - smoothstep(0.15, 1.0, d);
            gl_FragColor = vec4(uColor, a * a * vA);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    const pts = new THREE.Points(geo, material);
    pts.frustumCulled = false;
    scene.add(pts);
    const touch = () => {
      (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute("aSize") as THREE.BufferAttribute).needsUpdate = true;
      (geo.getAttribute("aAlpha") as THREE.BufferAttribute).needsUpdate = true;
    };
    return { pts, position, size, alpha, color: uColor.value, touch };
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    disposables.length = 0;
    disposeGeoCache();
  };

  return { quality, pbr, relief, shadows, scene, own, mat, vmat, emit, glow, put, bake, part, box, solid, mesh, shadowed, instanced, blob, glowPoints, softPoints, pointScale, flush, dispose };
}

export type Kit = ReturnType<typeof createKit>;
