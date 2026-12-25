/**
 * El pueblo de la portada y su molino: casas de entramado y chalets con zócalo de piedra, contraventanas, balcones, buhardillas
 * y nieve en los tejados; la iglesia con su reloj, la plaza con el abeto, el muelle con las barcas y, en lo alto de la loma, un
 * molino con galería y aspas de celosía.
 *
 * Todo se construye pieza a pieza en una sola malla (una llamada de dibujo, un material): cada edificio es distinto. La luz de
 * sus ventanas y faroles no son luces de la escena: se hornea al construirlo, vértice a vértice (`cierra`), en el atributo
 * `luz`, así que el resplandor en los muros, el alero y la nieve del suelo no cuesta nada por cuadro.
 */
import * as THREE from "three";
import type { Ctx } from "@/scene/ctx";
import { clamp01, lerp, makeNoise, mix, rng, shade } from "@/scene/kit";

const TAU = Math.PI * 2;
/** Escalas: metros → unidades de la escena. */
const S = 1.5;
const SM = 1.9;
const CALIDA = 0xffb45e;

type V3 = [number, number, number];
type Foco = { x: number; y: number; z: number; r: number; g: number; b: number; radio: number };
type Cuad = { nu?: number; nv?: number; e?: number; fuerza?: number; fase?: number; normales?: [V3, V3, V3, V3]; tono?: (u: number, v: number) => number };

const col = new THREE.Color();
const lineal = (rgb: number): V3 => {
  col.setHex(rgb);
  return [col.r, col.g, col.b];
};

/** Acumula cuadriláteros en coordenadas del edificio; `cierra` les hornea la luz y los lleva a su sitio. */
class Obra {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private e: number[] = [];
  private idx: number[] = [];
  private desde = 0;
  private focos: Foco[] = [];
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private k = new THREE.Vector3();
  private d = new THREE.Vector3();
  private q = new THREE.Vector3();
  constructor(private fino: number) {}

  /** a, b, c, d en sentido antihorario visto desde fuera. `e` = brillo propio (color) con su `fuerza` y, si titila, su `fase`. */
  cuad(f: THREE.Matrix4 | null, a: V3, b: V3, c: V3, d: V3, rgb: number, o: Cuad = {}): void {
    const { nu = 1, nv = 1, fuerza = 1, fase = 0 } = o;
    const A = this.a.set(...a);
    const B = this.b.set(...b);
    const C = this.k.set(...c);
    const D = this.d.set(...d);
    let ns: THREE.Vector3[] | null = null;
    if (o.normales) ns = o.normales.map((v) => new THREE.Vector3(...v));
    if (f) {
      for (const v of [A, B, C, D]) v.applyMatrix4(f);
      ns?.forEach((v) => v.transformDirection(f));
    }
    // Diagonales: vale también para triángulos (dos esquinas iguales).
    const N = new THREE.Vector3().crossVectors(C.clone().sub(A), D.clone().sub(B)).normalize();
    const base = this.p.length / 3;
    const [r, g, bl] = lineal(rgb);
    const em = o.e === undefined ? null : lineal(o.e);
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const v = j / nv;
        const w = this.q;
        w.set(0, 0, 0).addScaledVector(A, (1 - u) * (1 - v)).addScaledVector(B, u * (1 - v)).addScaledVector(C, u * v).addScaledVector(D, (1 - u) * v);
        this.p.push(w.x, w.y, w.z);
        if (ns) w.set(0, 0, 0).addScaledVector(ns[0]!, (1 - u) * (1 - v)).addScaledVector(ns[1]!, u * (1 - v)).addScaledVector(ns[2]!, u * v).addScaledVector(ns[3]!, (1 - u) * v).normalize();
        else w.copy(N);
        this.n.push(w.x, w.y, w.z);
        const t = o.tono ? o.tono(u, v) : 1;
        if (em) {
          this.c.push(r, g, bl);
          this.e.push(em[0] * fuerza * t, em[1] * fuerza * t, em[2] * fuerza * t, fase);
        } else {
          this.c.push(Math.min(1, r * t), Math.min(1, g * t), Math.min(1, bl * t));
          this.e.push(0, 0, 0, fase);
        }
        if (i < nu && j < nv) {
          const k = base + j * (nu + 1) + i;
          this.idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
        }
      }
  }

  /** Caja centrada en (x, y, z). `caras`: cuáles se dibujan (por defecto todas menos la de abajo). */
  caja(f: THREE.Matrix4 | null, x: number, y: number, z: number, w: number, h: number, d: number, rgb: number, o: Cuad & { caras?: string; paso?: number; giro?: number; arriba?: number } = {}): void {
    const { caras = "FBLRU", paso = 0, giro = 0, arriba } = o;
    let m = f;
    if (giro) {
      m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(giro));
      if (f) m.premultiply(f);
      x = y = z = 0;
    }
    const [X, Y, Z] = [w / 2, h / 2, d / 2];
    const k = (l: number) => (paso ? Math.max(1, Math.round((l / paso) * this.fino)) : 1);
    const pon = (a: V3, b: V3, c: V3, e: V3, nu: number, nv: number, tinte = rgb) => this.cuad(m, a, b, c, e, tinte, { ...o, nu, nv });
    if (caras.includes("F")) pon([x - X, y - Y, z + Z], [x + X, y - Y, z + Z], [x + X, y + Y, z + Z], [x - X, y + Y, z + Z], k(w), k(h));
    if (caras.includes("B")) pon([x + X, y - Y, z - Z], [x - X, y - Y, z - Z], [x - X, y + Y, z - Z], [x + X, y + Y, z - Z], k(w), k(h));
    if (caras.includes("L")) pon([x - X, y - Y, z - Z], [x - X, y - Y, z + Z], [x - X, y + Y, z + Z], [x - X, y + Y, z - Z], k(d), k(h));
    if (caras.includes("R")) pon([x + X, y - Y, z + Z], [x + X, y - Y, z - Z], [x + X, y + Y, z - Z], [x + X, y + Y, z + Z], k(d), k(h));
    if (caras.includes("U")) pon([x - X, y + Y, z + Z], [x + X, y + Y, z + Z], [x + X, y + Y, z - Z], [x - X, y + Y, z - Z], k(w), k(d), arriba ?? rgb);
    if (caras.includes("D")) pon([x - X, y - Y, z - Z], [x + X, y - Y, z - Z], [x + X, y - Y, z + Z], [x - X, y - Y, z + Z], k(w), k(d));
  }

  /** Anillo de radio r0 (abajo) a r1 (arriba), de `lados` caras. Con `liso`, normales redondas; si no, facetas. */
  anillo(f: THREE.Matrix4 | null, y0: number, r0: number, y1: number, r1: number, lados: number, rgb: number | ((i: number) => number), o: Cuad & { liso?: boolean; desfase?: number; sz?: number } = {}): void {
    const { liso = false, desfase = 0, sz = 1 } = o;
    const inc = r0 - r1;
    const alto = Math.max(1e-4, y1 - y0);
    for (let i = 0; i < lados; i++) {
      const a = ((i + desfase) / lados) * TAU;
      const b = ((i + 1 + desfase) / lados) * TAU;
      const P = (t: number, r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r * sz];
      const N = (t: number): V3 => {
        const v = new THREE.Vector3(Math.sin(t), inc / alto, Math.cos(t) / sz).normalize();
        return [v.x, v.y, v.z];
      };
      this.cuad(f, P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), typeof rgb === "function" ? rgb(i) : rgb, liso ? { ...o, normales: [N(a), N(b), N(b), N(a)] } : o);
    }
  }

  /** Una luz que solo existe al hornear. */
  foco(f: THREE.Matrix4 | null, x: number, y: number, z: number, rgb: number, fuerza: number, radio: number): void {
    const v = new THREE.Vector3(x, y, z);
    if (f) v.applyMatrix4(f);
    const [r, g, b] = lineal(rgb);
    this.focos.push({ x: v.x, y: v.y, z: v.z, r: r * fuerza, g: g * fuerza, b: b * fuerza, radio });
  }

  /** Termina un edificio: su luz se hornea en él y pasa a coordenadas del mundo. */
  cierra(mundo: THREE.Matrix4): void {
    const nm = new THREE.Matrix3().getNormalMatrix(mundo);
    const v = new THREE.Vector3();
    const { p, n, c, e, focos } = this;
    for (let i = this.desde; i < p.length / 3; i++) {
      const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
      const [nx, ny, nz] = [n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!];
      let [r, g, b] = [0, 0, 0];
      for (const q of focos) {
        const dx = q.x - x;
        const dy = q.y - y;
        const dz = q.z - z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3;
        if (d > q.radio * 5) continue;
        const l = Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * 0.85 + 0.15;
        const k = (l * (1 - d / (q.radio * 5)) ** 2) / (0.35 + (d / q.radio) ** 2);
        r += q.r * k;
        g += q.g * k;
        b += q.b * k;
      }
      e[i * 4]! += r * c[i * 3]!;
      e[i * 4 + 1]! += g * c[i * 3 + 1]!;
      e[i * 4 + 2]! += b * c[i * 3 + 2]!;
      v.set(x, y, z).applyMatrix4(mundo);
      p[i * 3] = v.x;
      p[i * 3 + 1] = v.y;
      p[i * 3 + 2] = v.z;
      v.set(nx, ny, nz).applyMatrix3(nm).normalize();
      n[i * 3] = v.x;
      n[i * 3 + 1] = v.y;
      n[i * 3 + 2] = v.z;
    }
    this.desde = p.length / 3;
    this.focos = [];
  }

  /** La malla final: normales, colores y luz comprimidos (24 octetos por vértice). */
  geometria(): THREE.BufferGeometry {
    const N = this.p.length / 3;
    const nor = new Int8Array(N * 4);
    const color = new Uint8Array(N * 4);
    const luz = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) {
        nor[i * 4 + k] = Math.round(this.n[i * 3 + k]! * 127);
        color[i * 4 + k] = Math.round(this.c[i * 3 + k]! * 255);
        // Raíz: los resplandores tenues no se ven a escalones.
        luz[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(this.e[i * 4 + k]! / 4) * 255));
      }
      color[i * 4 + 3] = 255;
      luz[i * 4 + 3] = Math.round(this.e[i * 4 + 3]! * 255);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(color, 4, true));
    g.setAttribute("luz", new THREE.BufferAttribute(luz, 4, true));
    g.setIndex(this.idx);
    return g;
  }
}

/** Marco de una fachada: u a la derecha, v hacia arriba y el tercer eje hacia fuera. */
const cara = (giro: number, fondo: number, x = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeRotationY(giro)).multiply(new THREE.Matrix4().makeTranslation(0, 0, fondo));

const MUROS = [0xe9dcc2, 0xd8b086, 0xc58a70, 0xaebba9, 0x94aab8, 0xefe7d8, 0xd9c08c];
const PUERTAS = [0x8c2f2a, 0x2f5d50, 0x2c4a6b, 0x6b4226];
const MADERA = 0x4a3122;
const TABLA = 0x80573a;
const PIEDRA = 0x8d8a86;
const VIDRIO = 0x53677a;

export type Pueblo = {
  /** Bocas de las chimeneas (para el humo). */
  chimeneas: THREE.Vector3[];
  /** Dónde va un halo: faroles y puertas. */
  halos: number[];
  /** Y un resplandor pequeño: cada ventana encendida. */
  brillos: number[];
  noche: (k: number) => void;
  paso: (t: number) => void;
};

type Sitio = { x: number; z: number; giro: number; w: number; d: number; pisos: number; piso?: "tabla" | "entramado" | "liso"; muro: number; puerta: number; balcon?: boolean; buhardillas?: number; porche?: boolean; guirnalda?: boolean; pendiente?: number };

export function crearPueblo(
  ctx: Ctx,
  mundo: { altura: (x: number, z: number) => number; enLago: (x: number, z: number) => number; agua: number; molino: readonly [number, number]; ojo: THREE.Vector3; casas: readonly (readonly [number, number])[]; iglesia: readonly [number, number]; plaza: readonly [number, number]; muelle: readonly [number, number]; faroles: readonly (readonly [number, number])[] },
): Pueblo {
  const { kit, scene, quality, xmas } = ctx;
  const { altura, ojo } = mundo;
  const alta = quality === "alta";
  const azar = rng(2412);
  const ruido = makeNoise(88);
  const NIEVE = 0xdce8fa;
  const tejaDe = () => shade(xmas ? 0x6a4438 : 0x8a4b38, 0.85 + azar() * 0.35);
  const chimeneas: THREE.Vector3[] = [];
  const halos: number[] = [];
  const brillos: number[] = [];
  /** Ventanas encendidas del edificio que se está haciendo. */
  let encendidas: THREE.Vector3[] = [];
  const cierra = (o: Obra, m: THREE.Matrix4) => {
    for (const p of encendidas) brillos.push(...p.applyMatrix4(m).toArray());
    encendidas = [];
    o.cierra(m);
  };
  const obra = new Obra(alta ? 1 : 0.6);

  /* ---------- piezas ---------- */
  const tibia = () => mix(0xff8420, 0xffb04c, azar());
  /** Ventana con marco, travesaños, alféizar y, si está encendida, su resplandor. */
  const ventana = (o: Obra, f: THREE.Matrix4, u: number, v: number, w: number, h: number, q: { luz?: boolean; contra?: number | null; flores?: boolean; arco?: boolean; marco?: number } = {}) => {
    const luz = q.luz ?? azar() < 0.82;
    const marco = q.marco ?? 0xe8dfce;
    const t = 0.13;
    o.caja(f, u - w / 2 - t / 2, v, 0.05, t, h + t * 2, 0.16, marco, { caras: "FLR" });
    o.caja(f, u + w / 2 + t / 2, v, 0.05, t, h + t * 2, 0.16, marco, { caras: "FLR" });
    o.caja(f, u, v + h / 2 + t / 2, 0.06, w + t * 2, t, 0.18, marco, { caras: "FU", arriba: xmas ? NIEVE : marco });
    o.caja(f, u, v - h / 2 - t / 2, 0.1, w + t * 3, t, 0.3, marco, { caras: "FULR", arriba: xmas ? NIEVE : marco });
    const e = tibia();
    const fz = 0.85 + azar() * 0.75;
    // Más clara al centro y abajo (la lámpara de dentro), con las cortinas a los lados.
    o.cuad(f, [u - w / 2, v - h / 2, 0.03], [u + w / 2, v - h / 2, 0.03], [u + w / 2, v + h / 2, 0.03], [u - w / 2, v + h / 2, 0.03], VIDRIO, luz ? { nu: 4, nv: 2, e, fuerza: fz, tono: (a, b) => (Math.abs(a - 0.5) > 0.4 ? 0.42 : 1.12) * (1.1 - b * 0.42) } : {});
    if (q.arco) {
      const P = (k: number): V3 => [u + Math.cos(k * Math.PI) * (w / 2), v + h / 2 + Math.sin(k * Math.PI) * (w / 2), 0.07];
      for (let i = 0; i < 6; i++) o.cuad(f, [u, v + h / 2, 0.07], P(i / 6), P((i + 1) / 6), [u, v + h / 2, 0.07], VIDRIO, luz ? { e, fuerza: fz * 0.9 } : {});
    }
    const oscuro = shade(marco, 0.72);
    o.caja(f, u, v, 0.07, 0.09, h, 0.05, oscuro, { caras: "F" });
    o.caja(f, u, v + h * 0.12, 0.07, w, 0.08, 0.05, oscuro, { caras: "F" });
    if (q.contra != null) for (const s of [-1, 1]) {
      o.caja(f, u + s * (w * 0.75 + t * 1.4), v, 0.06, w * 0.46, h + 0.12, 0.09, q.contra, { caras: "FLR" });
      o.caja(f, u + s * (w * 0.75 + t * 1.4), v, 0.12, w * 0.3, 0.07, 0.03, shade(q.contra, 0.62), { caras: "F" });
    }
    if (q.flores) {
      o.caja(f, u, v - h / 2 - 0.22, 0.27, w + 0.3, 0.24, 0.3, MADERA, { caras: "FLR" });
      for (let i = 0; i < 5; i++) o.caja(f, u + (i / 4 - 0.5) * w, v - h / 2 - 0.02, 0.28, 0.24, 0.24, 0.24, xmas ? (i % 2 ? 0x2f5a35 : 0xb23a34) : [0xd9534f, 0xe8a0b0, 0xf0c55a][i % 3]!, { caras: "FULR" });
    }
    if (luz) {
      o.foco(f, u, v - h * 0.1, 0.75, e, 0.5 * w * h, 1.25);
      const p = new THREE.Vector3(u, v, 0.4).applyMatrix4(f);
      encendidas.push(p);
    }
  };
  const farolito = (o: Obra, f: THREE.Matrix4, u: number, v: number, out: number, fuerza = 1) => {
    o.caja(f, u, v + 0.32, out / 2, 0.07, 0.07, out, 0x26211f, { caras: "LRUD" });
    o.caja(f, u, v, out, 0.26, 0.38, 0.26, 0x2a2523, { e: 0xffa236, fuerza: 1.7, caras: "FLR" });
    o.caja(f, u, v + 0.26, out, 0.36, 0.14, 0.36, 0x26211f, { caras: "FLRUD", arriba: xmas ? NIEVE : 0x26211f });
    o.foco(f, u, v - 0.05, out + 0.35, CALIDA, 1.7 * fuerza, 1.5);
  };
  /** Hileras de tablas (o de sillares) sobre un paño de fachada. */
  const hileras = (o: Obra, f: THREE.Matrix4, w: number, y0: number, y1: number, rgb: number, alto: number, anchoEn?: (y: number) => number, tope?: (y: number) => number) => {
    const n = Math.max(1, Math.round((y1 - y0) / alto));
    for (let i = 0; i < n; i++) {
      const a = lerp(y0, y1, i / n);
      const b = lerp(y0, y1, (i + 1) / n);
      const wa = (anchoEn ? anchoEn(a) : w) / 2;
      const wb = (anchoEn ? anchoEn(b) : w) / 2;
      const k = 0.84 + azar() * 0.3;
      o.cuad(f, [-wa, a, 0], [wa, a, 0], [wb, b, 0], [-wb, b, 0], shade(rgb, k), { nu: Math.max(1, Math.round((wa * 2) / (alta ? 0.9 : 1.6))), nv: 1, tono: (_, v) => (0.72 + 0.28 * Math.min(1, v * 2.4)) * (tope ? tope(lerp(a, b, v)) : 1) });
    }
  };
  /** Tejado a dos aguas con su grosor, el canto de madera y la nieve encima (más gruesa y ondulada en el alero). La cumbrera va por z. */
  const tejado = (o: Obra, f: THREE.Matrix4 | null, w: number, d: number, y0: number, alto: number, vuelo: number, teja: number, nieve = xmas) => {
    const L = Math.hypot(w / 2, alto);
    const nx = alto / L;
    const ny = w / 2 / L;
    const bx = w / 2 + vuelo * ny;
    const by = y0 - vuelo * nx;
    const Z = d / 2 + vuelo * 0.8;
    const cumbre = y0 + alto;
    const g = 0.2;
    for (const s of [-1, 1] as const) {
      const P = (k: number, z: number, h: number): V3 => [s * lerp(bx, 0, k) + s * nx * h, lerp(by, cumbre, k) + ny * h + (k === 1 ? 0 : 0), z];
      const lado = (a: V3, b: V3, c: V3, e: V3, rgb: number, q: Cuad = {}) => (s > 0 ? o.cuad(f, a, b, c, e, rgb, q) : o.cuad(f, b, a, e, c, rgb, q));
      // Tejas, en hileras que se notan en el canto que la nieve deja al aire.
      lado(P(0, Z, g), P(0, -Z, g), P(1, -Z, g), P(1, Z, g), teja, { nu: 3, nv: 5, tono: (_, v) => 0.8 + 0.3 * ((v * 5) % 2) });
      lado(P(0, -Z, 0), P(0, Z, 0), P(1, Z, 0), P(1, -Z, 0), shade(MADERA, 1.15), { nu: 4, nv: 2 });
      // Cantos: alero y hastiales.
      lado(P(0, Z, 0), P(0, -Z, 0), P(0, -Z, g), P(0, Z, g), shade(TABLA, 0.9), { nu: 4 });
      for (const q of [1, -1]) {
        const a = P(0, q * Z, -0.1);
        const b = P(1, q * Z, -0.1);
        const c = P(1, q * Z, g + 0.05);
        const e = P(0, q * Z, g + 0.05);
        if (s * q > 0) o.cuad(f, a, b, c, e, 0xe0d6c4, { nu: 4 });
        else o.cuad(f, b, a, e, c, 0xe0d6c4, { nu: 4 });
      }
      if (nieve) {
        const n = alta ? 9 : 5;
        const z1 = Z - 0.16;
        const h = (i: number, k: number) => g + 0.2 + 0.16 * ruido(i * 0.9 + y0 * 3 + s * 7, k * 3 + w) + (k === 0 ? 0.05 : 0);
        const borde = (i: number) => 0.035 + 0.075 * ruido(i * 1.7 + w * 5 + s * 3, y0);
        for (let i = 0; i < n; i++) {
          const za = lerp(z1, -z1, i / n);
          const zb = lerp(z1, -z1, (i + 1) / n);
          const [ka, kb] = [borde(i), borde(i + 1)];
          lado(P(ka, za, h(i, 0)), P(kb, zb, h(i + 1, 0)), P(0.5, zb, h(i + 1, 0.5)), P(0.5, za, h(i, 0.5)), NIEVE, { nv: 2, tono: (_, v) => 0.86 + 0.14 * v });
          lado(P(0.5, za, h(i, 0.5)), P(0.5, zb, h(i + 1, 0.5)), P(1.02, zb, h(i + 1, 1)), P(1.02, za, h(i, 1)), NIEVE);
          lado(P(ka - 0.012, za, g), P(kb - 0.012, zb, g), P(kb, zb, h(i + 1, 0)), P(ka, za, h(i, 0)), shade(NIEVE, 0.92));
        }
        for (const q of [1, -1]) {
          const a = P(0.05, q * z1, g);
          const b = P(1.02, q * z1, g);
          const c = P(1.02, q * z1, h(q > 0 ? 0 : n, 1));
          const e = P(0.05, q * z1, h(q > 0 ? 0 : n, 0));
          if (s * q > 0) o.cuad(f, a, b, c, e, NIEVE);
          else o.cuad(f, b, a, e, c, NIEVE);
        }
      }
    }
  };
  /** Bombillitas de colores por el borde del tejado que da al frente. */
  const guirnalda = (o: Obra, f: THREE.Matrix4 | null, a: V3, b: V3, n: number) => {
    const tonos = [0xffa53a, 0xff3a22, 0x2f9cff, 0x3dff6a];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const y = lerp(a[1], b[1], k) - 0.12 - 0.09 * Math.abs(Math.sin(k * n * 1.57));
      o.caja(f, lerp(a[0], b[0], k), y, lerp(a[2], b[2], k), 0.15, 0.17, 0.15, 0x333333, { e: tonos[i % 4]!, fuerza: 1.25, fase: 0.05 + 0.9 * azar() });
    }
  };
  const chimenea = (o: Obra, x: number, y: number, z: number, h: number): V3 => {
    for (let i = 0; i < 4; i++) o.caja(null, x, y + (h * (i + 0.5)) / 4, z, 0.72, h / 4, 0.72, shade(0x8a6a5c, 0.85 + azar() * 0.3));
    o.caja(null, x, y + h + 0.07, z, 0.92, 0.16, 0.92, 0x6e5a52, { caras: "FBLRUD" });
    if (xmas) o.caja(null, x, y + h + 0.23, z, 0.86, 0.18, 0.86, NIEVE);
    o.caja(null, x, y + h + 0.4, z, 0.3, 0.3, 0.3, 0x3a302c);
    return [x, y + h + 0.6, z];
  };

  /* ---------- una casa ---------- */
  const casa = (s: Sitio) => {
    const o = obra;
    const { w, d, pisos, muro } = s;
    const H = 2.55;
    const y0 = 0.55;
    const y1 = y0 + H;
    const yA = y0 + H * pisos;
    const alto = (w / 2) * (s.pendiente ?? 1.05);
    const madera = shade(MADERA, 0.85 + azar() * 0.4);
    const contra = azar() < 0.75 ? PUERTAS[Math.floor(azar() * 4)]! : null;
    const teja = tejaDe();
    const mira = Math.atan2(ojo.x - s.x, ojo.z - s.z);
    const caras4 = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    caras4.forEach((giro, i) => {
      const hastial = i % 2 === 0;
      const ancho = hastial ? w : d;
      const f = cara(giro, (hastial ? d : w) / 2);
      // De lo que la portada nunca enseña, solo el muro.
      const visible = Math.cos(s.giro + giro - mira) > -0.25;
      const sombra = (y: number) => 1 - 0.38 * clamp01((y - (yA - 0.9)) / 0.9) * (hastial ? 0 : 1);
      // Zócalo de sillares, hundido para las cuestas.
      const zoc = cara(giro, (hastial ? d : w) / 2 + 0.09);
      o.cuad(zoc, [-ancho / 2 - 0.09, -3, 0], [ancho / 2 + 0.09, -3, 0], [ancho / 2 + 0.09, y0, 0], [-ancho / 2 - 0.09, y0, 0], PIEDRA, { nu: Math.round(ancho / 0.7), nv: 5, tono: (u, v) => 0.62 + 0.5 * ruido(u * ancho * 2.3 + giro * 5, v * 9 + s.x) });
      o.cuad(zoc, [-ancho / 2 - 0.09, y0, 0], [ancho / 2 + 0.09, y0, 0], [ancho / 2 + 0.09, y0, -0.09], [-ancho / 2 - 0.09, y0, -0.09], shade(PIEDRA, 1.15));
      if (!visible) {
        o.cuad(f, [-ancho / 2, y0, 0], [ancho / 2, y0, 0], [ancho / 2, yA, 0], [-ancho / 2, yA, 0], muro);
        if (hastial) o.cuad(f, [-w / 2, yA, 0], [w / 2, yA, 0], [0, yA + alto, 0], [0, yA + alto, 0], muro);
        return;
      }
      // Planta baja enfoscada, con manchas de humedad abajo.
      o.cuad(f, [-ancho / 2, y0, 0], [ancho / 2, y0, 0], [ancho / 2, y1, 0], [-ancho / 2, y1, 0], muro, { nu: Math.round(ancho / (alta ? 0.6 : 1.1)), nv: alta ? 4 : 2, tono: (u, v) => (0.84 + 0.16 * Math.min(1, v * 2.5)) * (0.94 + 0.12 * ruido(u * ancho * 1.4 + s.x, v * 3 + giro)) * (pisos === 1 ? sombra(lerp(y0, y1, v)) : 1) });
      const tablas = s.piso === "tabla";
      const paño = (a: number, b: number, anchoEn?: (y: number) => number) => {
        if (tablas) hileras(o, f, ancho, a, b, TABLA, 0.36, anchoEn, sombra);
        else hileras(o, f, ancho, a, b, muro, 0.7, anchoEn, sombra);
      };
      if (pisos > 1) paño(y1, yA);
      if (hastial) paño(yA, yA + alto - 0.02, (y) => w * (1 - (y - yA) / alto));
      // Vigas: entre plantas y en las esquinas; y las del entramado.
      const viga = (u: number, v: number, l: number, g = 0.2, giroV = 0) => o.caja(f, u, v, 0.05, l, g, 0.14, madera, { giro: giroV, caras: "FULRD" });
      if (pisos > 1 || tablas) viga(0, y1, ancho + 0.16, 0.24);
      if (hastial) viga(0, yA, w + 0.1, 0.22);
      if (s.piso === "entramado") {
        for (let p = 1; p < pisos; p++) {
          const a = y0 + H * p;
          const n = Math.max(2, Math.round(ancho / 1.9));
          for (let k = 0; k <= n; k++) viga(-ancho / 2 + (ancho * k) / n, a + H / 2, 0.17, H);
          viga(0, a + H * 0.27, ancho, 0.15);
          for (const q of [-1, 1]) viga(q * (ancho / 2 - ancho / n / 2), a + H / 2, Math.hypot(ancho / n, H) * 0.97, 0.15, q * Math.atan2(H, ancho / n));
        }
        if (hastial) {
          viga(0, yA + alto * 0.45, 0.17, alto * 0.85);
          for (const q of [-1, 1]) viga(q * w * 0.2, yA + alto * 0.27, alto * 0.62, 0.15, q * -0.95);
          viga(0, yA + alto * 0.5, w * 0.5, 0.15);
        }
      }
      for (const q of [-1, 1]) viga(q * (ancho / 2 - 0.04), y0 + (yA - y0) / 2, 0.2, yA - y0);
      // Ventanas y puerta.
      const frente = i === 0;
      const cols = Math.max(2, Math.floor(ancho / 2.25));
      for (let p = 0; p < pisos; p++) {
        const v = y0 + H * p + 1.38;
        const puertaEn = frente && p === 0 ? Math.floor(cols / 2) : -1;
        for (let k = 0; k < cols; k++) {
          const u = ((k + 0.5) / cols - 0.5) * ancho * 0.94;
          if (k === puertaEn) {
            const c = s.puerta;
            o.caja(f, u, y0 + 1.02, 0.05, 1.3, 2.2, 0.16, 0xe0d6c4, { caras: "FULR" });
            o.caja(f, u, y0 + 0.98, 0.09, 1, 1.98, 0.14, c, { caras: "F" });
            o.caja(f, u, y0 + 1.5, 0.12, 0.62, 0.6, 0.12, VIDRIO, { caras: "F", e: 0xff9a38, fuerza: 1.1 });
            o.caja(f, u, y0 + 0.55, 0.12, 0.66, 0.62, 0.12, shade(c, 0.75), { caras: "F" });
            for (let e = 0; e < 3; e++) o.caja(f, u, y0 - 0.12 - e * 0.2, 0.35 + e * 0.32, 1.7 + e * 0.25, 0.22, 0.7, shade(PIEDRA, 1.05), { arriba: xmas && e ? NIEVE : shade(PIEDRA, 1.2) });
            if (xmas) {
              // Corona en la puerta.
              for (let e = 0; e < 8; e++) o.caja(f, u + Math.cos((e / 8) * TAU) * 0.27, y0 + 1.5 + Math.sin((e / 8) * TAU) * 0.27, 0.22, 0.17, 0.17, 0.12, e === 6 ? 0xc0392b : 0x2f6b3a, { caras: "FULR" });
            }
            farolito(o, f, u + 0.95, y0 + 1.95, 0.42);
            o.foco(f, u, y0 + 0.3, 1.9, CALIDA, 1.3, 1.9);
            if (s.porche) {
              const t = f.clone().multiply(new THREE.Matrix4().makeTranslation(u, 0, 0.55));
              tejado(o, t, 1.9, 1, y0 + 2.45, 0.75, 0.22, teja);
              for (const q of [-1, 1]) o.caja(f, u + q * 0.95, y0 + 1.1, 0.98, 0.15, 2.7, 0.15, madera);
            }
          } else ventana(o, f, u, v, 0.98, 1.22, { contra, flores: p > 0 && azar() < 0.6 });
        }
      }
      if (hastial) {
        // La del desván.
        ventana(o, f, 0, yA + alto * 0.34, 0.86, 0.96, { contra: null });
        // Piñón de remate y tornapuntas del alero.
        for (const q of [-1, 1]) o.caja(f, q * w * 0.36, yA + alto * 0.28 - 0.35, 0.35, 0.14, 0.14, 0.75, madera, { caras: "FLRD" });
      }
      if (s.balcon && frente && pisos > 1) {
        const y = y1 + 0.12;
        const an = w * 0.94;
        o.caja(f, 0, y, 0.62, an, 0.14, 1.2, shade(TABLA, 0.8), { caras: "FLRUD", paso: 1.2, arriba: xmas ? shade(NIEVE, 0.94) : TABLA });
        o.caja(f, 0, y + 0.98, 1.16, an, 0.12, 0.12, madera, { caras: "FULRD", arriba: xmas ? NIEVE : madera });
        const n = Math.round(an / 0.42);
        for (let k = 0; k <= n; k++) o.caja(f, (k / n - 0.5) * an, y + 0.5, 1.16, 0.2, 0.9, 0.06, shade(TABLA, 0.85 + 0.3 * (k % 2)), { caras: "F" });
        for (const q of [-1, 0, 1]) o.caja(f, q * an * 0.46, y - 0.45, 0.45, 0.14, 0.14, 1.05, madera, { caras: "FLRD" });
        if (xmas) guirnalda(o, f, [-an / 2, y + 0.9, 1.27], [an / 2, y + 0.9, 1.27], Math.round(an / 0.75));
        else for (let k = 0; k < 8; k++) o.caja(f, (k / 7 - 0.5) * an * 0.92, y + 0.98, 1.24, 0.34, 0.26, 0.26, k % 2 ? 0xd9534f : 0xe8a0b0, { caras: "FULR" });
      }
    });
    tejado(o, null, w, d, yA, alto, 0.72, teja);
    if (s.guirnalda && xmas) {
      const v = 0.72;
      const L = Math.hypot(w / 2, alto);
      const p: V3 = [w / 2 + (v * w) / 2 / L, yA - (v * alto) / L, d / 2 + v * 0.8 + 0.06];
      const n = Math.round(L / 0.7);
      guirnalda(o, null, [-p[0], p[1], p[2]], [0, yA + alto, p[2]], n);
      guirnalda(o, null, [0, yA + alto, p[2]], p, n);
      const lado = Math.cos(s.giro + Math.PI / 2 - mira) > 0 ? 1 : -1;
      guirnalda(o, null, [lado * p[0], p[1], p[2]], [lado * p[0], p[1], -p[2]], Math.round((p[2] * 2) / 0.8));
    }
    // Buhardillas en el agua que mira a la portada.
    const lado = Math.cos(s.giro + Math.PI / 2 - mira) > 0 ? 1 : -1;
    for (let k = 0; k < (s.buhardillas ?? 0); k++) {
      const z = ((k + 0.5) / (s.buhardillas ?? 1) - 0.5) * d * 0.86;
      const by = yA + alto * 0.26 + 0.12;
      const f = cara((lado * Math.PI) / 2, w * 0.37, 0, z);
      o.caja(f, 0, by + 0.72, -1.3, 1.5, 1.5, 2.6, s.piso === "tabla" ? TABLA : muro, { caras: "FLR", paso: 0.8 });
      ventana(o, f, 0, by + 0.82, 0.8, 0.86, { luz: true, contra: null });
      tejado(o, f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -1.3)), 1.6, 2.6, by + 1.45, 0.78, 0.24, teja);
    }
    const ch = chimenea(o, -lado * w * 0.2, yA + alto * 0.5, -d * 0.22, alto * 0.5 + 0.75);
    // Nieve arrimada al muro (o tierra), que recoge la luz de las ventanas.
    const y = altura(s.x, s.z);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, y + 0.2, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.giro), new THREE.Vector3(S, S, S));
    const falda = xmas ? shade(NIEVE, 0.93) : 0x5d7f52;
    caras4.forEach((giro, i) => {
      const an = (i % 2 ? d : w) / 2;
      const f = cara(giro, (i % 2 ? w : d) / 2);
      const n = alta ? 6 : 3;
      for (let k = 0; k < n; k++) {
        const u0 = lerp(-an, an, k / n);
        const u1 = lerp(-an, an, (k + 1) / n);
        const e = 1.55;
        const hy = (u: number) => 0.08 + 0.2 * ruido(u * 1.3 + s.x, giro * 3 + s.z);
        // El borde de fuera se apoya en el terreno, suba o baje.
        const suelo = (u: number): number => {
          const q = new THREE.Vector3(u, 0, 2.5).applyMatrix4(f).applyMatrix4(m);
          return Math.max(-2.6, Math.min(1.2, (altura(q.x, q.z) - y - 0.2) / S - 0.06));
        };
        o.cuad(f, [u0 * e, suelo(u0 * e), 2.5], [u1 * e, suelo(u1 * e), 2.5], [u1 * 1.02, hy(u1), 0.05], [u0 * 1.02, hy(u0), 0.05], falda, { nv: 4 });
      }
    });
    cierra(o, m);
    const h = new THREE.Vector3(0.9, y0 + 1.8, d / 2 + 0.7).applyMatrix4(m);
    halos.push(h.x, h.y, h.z);
    if (chimeneas.length < 7 && azar() < 0.5) chimeneas.push(new THREE.Vector3(...ch).applyMatrix4(m));
  };

  mundo.casas.forEach(([x, z], i) => {
    const r = azar();
    const mira = Math.atan2(ojo.x - x, ojo.z - z);
    const larga = i % 3 === 1;
    const w = 5.4 + azar() * 1.5;
    casa({
      x,
      z,
      // De hastial o de costado, según la casa: el tejado se ve de las dos formas.
      giro: mira + (larga ? (i % 2 ? 1.2 : -1.15) : (azar() - 0.5) * 0.95),
      w,
      d: larga ? 8.4 + azar() * 1.6 : 6.4 + azar() * 1.6,
      pisos: r < 0.62 ? 2 : r < 0.8 ? 3 : 1,
      piso: i % 3 === 0 ? "tabla" : i % 3 === 1 ? "entramado" : azar() < 0.5 ? "entramado" : "liso",
      muro: MUROS[(i * 3 + 1) % MUROS.length]!,
      puerta: PUERTAS[i % 4]!,
      balcon: i % 3 === 0 || i % 5 === 2,
      buhardillas: larga ? 2 : azar() < 0.3 ? 1 : 0,
      porche: i % 2 === 1,
      guirnalda: i % 5 < 3,
      pendiente: 0.95 + azar() * 0.4,
    });
  });

  /* ---------- la iglesia ---------- */
  {
    const o = obra;
    const [x, z] = mundo.iglesia;
    const giro = Math.atan2(ojo.x - x, ojo.z - z) - 0.62;
    const muro = 0xe6dfd0;
    const [w, d, yA, alto] = [6.4, 12, 5, 4.6];
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((g, i) => {
      const an = i % 2 ? d : w;
      const f = cara(g, (i % 2 ? w : d) / 2);
      o.cuad(f, [-an / 2, -3, 0], [an / 2, -3, 0], [an / 2, 0.8, 0], [-an / 2, 0.8, 0], PIEDRA, { nu: Math.round(an / 0.7), nv: 5, tono: (u, v) => 0.65 + 0.5 * ruido(u * an * 2, v * 8 + g) });
      hileras(o, f, an, 0.8, yA, muro, 0.8);
      if (i % 2 === 0) hileras(o, f, w, yA, yA + alto - 0.02, muro, 0.8, (y) => w * (1 - (y - yA) / alto));
      if (i % 2)
        for (let k = 0; k < 4; k++) {
          const u = ((k + 0.5) / 4 - 0.5) * d * 0.94;
          ventana(o, f, u, 2.7, 0.95, 2, { luz: true, arco: true, contra: null, marco: 0xb9b2a4 });
          // Contrafuertes con su caperuza.
          o.caja(f, u + d * 0.117, 1.9, 0.35, 0.55, 4.6, 0.8, shade(PIEDRA, 1.15), { caras: "FLRU", paso: 1, arriba: xmas ? NIEVE : PIEDRA });
        }
    });
    tejado(o, null, w, d, yA, alto, 0.6, tejaDe());
    // Torre: en la fachada, con el reloj, el campanario y el chapitel.
    const T = 3.7;
    const tz = d / 2 + T / 2 - 0.4;
    const hT = 11.4;
    for (const g of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const f = cara(g, T / 2, 0, tz);
      hileras(o, f, T, -3, hT, shade(muro, 0.97), 0.62);
      for (const s of [-1, 1]) o.caja(f, (s * T) / 2, hT / 2 - 1.5, 0, 0.42, hT + 3, 0.42, shade(PIEDRA, 1.2), { caras: "FLR", paso: 1.4 });
      for (const y of [4.6, 8.1, hT]) o.caja(f, 0, y, 0.1, T + 0.5, 0.26, 0.46, shade(PIEDRA, 1.25), { caras: "FUD", arriba: xmas ? NIEVE : PIEDRA });
      // Reloj encendido.
      const R = 1.05;
      const P = (k: number, r: number, out: number): V3 => [Math.sin(k * TAU) * r, 6.4 + Math.cos(k * TAU) * r, out];
      for (let k = 0; k < 16; k++) {
        o.cuad(f, [0, 6.4, 0.14], P((k + 1) / 16, R, 0.14), P(k / 16, R, 0.14), [0, 6.4, 0.14], 0xf4ecd8, { e: 0xffb860, fuerza: 0.62 });
        o.cuad(f, P(k / 16, R, 0.2), P((k + 1) / 16, R, 0.2), P((k + 1) / 16, R + 0.2, 0.2), P(k / 16, R + 0.2, 0.2), 0x3b2f28);
      }
      for (const [k, l, g2] of [[0.028, 0.55, 0.16], [0.42, 0.85, 0.11]] as const) o.caja(f, Math.sin(k * TAU) * l * 0.5, 6.4 + Math.cos(k * TAU) * l * 0.5, 0.2, g2, l, 0.05, 0x241c18, { caras: "F", giro: -k * TAU });
      o.foco(f, 0, 6.4, 1, 0xffe2ad, 0.8, 1.3);
      // Campanario: vanos en arco con la luz de dentro.
      for (const s of [-1, 1]) ventana(o, f, s * 0.75, 9.45, 0.72, 1.25, { luz: true, arco: true, contra: null, marco: 0xb9b2a4 });
      if (g === 0) {
        o.caja(f, 0, 1.45, 0.08, 1.9, 2.9, 0.3, 0xb9b2a4, { caras: "FLR" });
        o.caja(f, 0, 1.3, 0.14, 1.4, 2.6, 0.24, 0x5a3622, { caras: "F" });
        o.caja(f, 0, 1.3, 0.2, 0.07, 2.6, 0.16, 0x2b1a12, { caras: "F" });
        ventana(o, f, 0, 3.55, 0.7, 0.5, { luz: true, arco: true, contra: null, marco: 0xb9b2a4 });
        for (const s of [-1, 1]) farolito(o, f, s * 1.35, 2.6, 0.45, 1.3);
      }
    }
    const t = new THREE.Matrix4().makeTranslation(0, 0, tz);
    const chap = 0x55657a;
    const R0 = T * 0.82;
    o.anillo(t, hT + 0.1, R0, hT + 1.3, R0 * 0.62, 8, (i) => shade(chap, 0.9 + 0.12 * (i % 2)), { desfase: 0.5, nv: 2 });
    const F = 12;
    for (let k = 0; k < F; k++) {
      const [a, b] = [k / F, (k + 1) / F];
      const R = (v: number) => lerp(R0 * 0.62, 0.06, v);
      o.anillo(t, hT + 1.3 + a * 5.9, R(a) + 0.05, hT + 1.3 + b * 5.9, R(b), 8, (i) => shade(xmas && ruido(i * 1.9 + 4, k * 0.8) > 0.42 + 0.02 * k ? NIEVE : chap, 0.82 + 0.2 * ((i + k) % 2)), { desfase: 0.5 });
    }
    o.caja(t, 0, hT + 7.9, 0, 0.12, 1.7, 0.12, 0xd9b45a);
    o.caja(t, 0, hT + 8.2, 0, 0.8, 0.12, 0.12, 0xd9b45a, { caras: "FBLRUD" });
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, altura(x, z) + 0.2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro), new THREE.Vector3(S, S, S));
    cierra(o, m);
    const h = new THREE.Vector3(0, 6.4, tz + T / 2 + 0.4).applyMatrix4(m);
    halos.push(h.x, h.y, h.z);
  }

  /* ---------- la plaza: el abeto con sus luces, faroles, el muelle y las barcas ---------- */
  const enMundo = (x: number, y: number, z: number, giro = 0, e = S) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro), new THREE.Vector3(e, e, e));
  {
    const o = obra;
    const [x, z] = mundo.plaza;
    o.anillo(null, -1, 0.35, 1.3, 0.3, 7, 0x4a3426);
    const pisos = 7;
    for (let i = 0; i < pisos; i++) {
      const y = 0.9 + i * 1.18;
      const r = 3 * (1 - i / (pisos + 0.6));
      const n = 11;
      const verde = shade(0x2f5e3c, 0.85 + 0.05 * i);
      o.anillo(null, y - 0.35, r, y + 1.75, 0.12, n, (k) => (xmas && k % 3 === 0 ? mix(verde, NIEVE, 0.55) : shade(verde, 0.85 + 0.25 * (k % 2))), { desfase: i * 0.37, nv: 2 });
      if (xmas)
        for (let k = 0; k < n; k++) {
          const a = ((k + i * 0.5) / n) * TAU;
          o.caja(null, Math.sin(a) * r * 0.97, y - 0.28, Math.cos(a) * r * 0.97, 0.21, 0.21, 0.21, 0x333333, { e: [0xffb040, 0xff3a22, 0x2f9cff, 0xffb040, 0x3dff6a][(k + i * 2) % 5]!, fuerza: 1.35, fase: 0.05 + 0.9 * azar() });
        }
      o.foco(null, 0, y + 0.4, r + 1.2, CALIDA, 0.35, 1.6);
    }
    if (xmas) for (let k = 0; k < 5; k++) o.caja(null, Math.sin((k / 5) * TAU) * 0.28, 9.7 + Math.cos((k / 5) * TAU) * 0.28, 0, 0.26, 0.42, 0.2, 0xffd873, { giro: (-k / 5) * TAU, e: 0xffb52e, fuerza: 2, caras: "FBLRUD" });
    o.anillo(null, -0.6, 4.2, 0.1, 1.4, 14, xmas ? shade(NIEVE, 0.95) : 0x6b7a58, { liso: true, nv: 3 });
    o.foco(null, 0, 1.2, 3, 0xffc070, 1.5, 2.4);
    const y = altura(x, z);
    o.cierra(enMundo(x, y + 0.3, z));
    halos.push(x, y + 14.8, z);
  }
  {
    // La senda empedrada: del muelle a la plaza y de ahí a la iglesia, echada sobre el terreno.
    const o = obra;
    const [ix, iz] = mundo.iglesia;
    const c = new THREE.CatmullRomCurve3([mundo.muelle, [mundo.muelle[0] - 1, (mundo.muelle[1] + mundo.plaza[1]) / 2], [mundo.plaza[0] + 6, mundo.plaza[1] + 3], [ix + 9, iz + 14], [ix + 5, iz + 9]].map(([x = 0, z = 0]) => new THREE.Vector3(x, 0, z)));
    const n = 46;
    for (let i = 0; i < n; i++) {
      const p = c.getPointAt(i / n);
      const q = c.getPointAt((i + 1) / n);
      const l = new THREE.Vector3(q.z - p.z, 0, p.x - q.x).normalize();
      for (let k = 0; k < 4; k++) {
        const P = (v: THREE.Vector3, u: number): V3 => [v.x + l.x * u, Math.max(altura(v.x + l.x * u, v.z + l.z * u), altura(v.x, v.z)) + 0.34, v.z + l.z * u];
        const [u0, u1] = [(k / 4 - 0.5) * 3.4, ((k + 1) / 4 - 0.5) * 3.4];
        o.cuad(null, P(p, u1), P(p, u0), P(q, u0), P(q, u1), shade(mix(0x8d8478, xmas ? NIEVE : 0x8d8478, azar() * 0.5), 0.7 + azar() * 0.4));
      }
    }
    for (const [x, z] of [...mundo.faroles, mundo.plaza]) o.foco(null, x, altura(x, z) + 4, z, CALIDA, 1.6, 3.4);
    o.cierra(new THREE.Matrix4());
  }
  const farol = (o: Obra, f: THREE.Matrix4 | null, x: number, y: number, z: number) => {
    o.anillo(f ? f.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)) : new THREE.Matrix4().makeTranslation(x, y, z), -1.4, 0.11, 2.9, 0.08, 5, 0x2a2624);
    o.caja(f, x, y + 3.15, z, 0.4, 0.52, 0.4, 0x2a2523, { e: 0xffa236, fuerza: 1.7, caras: "FBLR" });
    o.caja(f, x, y + 3.5, z, 0.56, 0.16, 0.56, 0x26211f, { arriba: xmas ? NIEVE : 0x26211f });
    o.foco(f, x, y + 2.7, z, CALIDA, 2.2, 1.9);
  };
  for (const [x, z] of mundo.faroles) {
    const o = obra;
    farol(o, null, 0, 0, 0);
    // El corro de nieve que ilumina a sus pies.
    o.anillo(null, -0.75, 3.1, 0.12, 0.05, 12, xmas ? shade(NIEVE, 0.9) : 0x5d7f52, { liso: true, nv: 4 });
    const y = altura(x, z);
    o.cierra(enMundo(x, y, z));
    halos.push(x, y + 3.15 * S, z);
  }
  {
    // Muelle: sale de la orilla hacia la portada.
    const o = obra;
    const [x, z] = mundo.muelle;
    const giro = Math.atan2(ojo.x - x, ojo.z - z) - 0.35;
    const largo = 13;
    const n = 26;
    for (let i = 0; i < n; i++) o.caja(null, 0, 0.62 + 0.03 * Math.sin(i * 2.1), -3 + (i * largo) / n, 2.1, 0.12, largo / n - 0.07, shade(TABLA, 0.75 + azar() * 0.4), { caras: "FLRU", arriba: xmas && azar() < 0.55 ? shade(NIEVE, 0.9) : shade(TABLA, 0.8 + azar() * 0.3) });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) o.anillo(new THREE.Matrix4().makeTranslation(s * 1.02, 0, -2 + i * 2.8), -2, 0.15, 1.05, 0.14, 6, 0x3d2c20);
    farol(o, null, 1.02, 0.6, 9.4);
    farol(o, null, -1.02, 0.6, 3.4);
    // Barcas: casco, borda, bancos y un farol a proa.
    for (const [bx, bz, bg, c] of [[2.9, 5.6, 0.2, 0x9c3a30], [-3, 8, -0.25, 0x2f5d74], [3.5, 0.6, 0.9, 0x3e6b4c]] as const) {
      const f = new THREE.Matrix4().makeTranslation(bx, 0, bz).multiply(new THREE.Matrix4().makeRotationY(bg));
      const m = 7;
      const an = (t: number) => 0.82 * Math.pow(Math.sin(Math.min(1, 0.16 + t * 0.92) * Math.PI), 0.7);
      const al = (t: number) => 0.55 + 0.35 * (t - 0.5) ** 2 * 4;
      for (let i = 0; i < m; i++) {
        const [ta, tb] = [i / m, (i + 1) / m];
        const [za, zb] = [(ta - 0.5) * 4.2, (tb - 0.5) * 4.2];
        for (const s of [1, -1] as const) {
          const q = (a: V3, b: V3, k: V3, e: V3, rgb: number) => (s > 0 ? o.cuad(f, a, b, k, e, rgb) : o.cuad(f, b, a, e, k, rgb));
          q([s * an(tb) * 0.62, -0.15, zb], [s * an(ta) * 0.62, -0.15, za], [s * an(ta), al(ta), za], [s * an(tb), al(tb), zb], c);
          q([s * an(ta) * 0.9, al(ta), za], [s * an(tb) * 0.9, al(tb), zb], [s * an(tb) * 1.04, al(tb) + 0.03, zb], [s * an(ta) * 1.04, al(ta) + 0.03, za], 0xe0d6c4);
          q([s * an(ta) * 0.9, al(ta), za], [s * an(tb) * 0.9, al(tb), zb], [0, 0.12, zb], [0, 0.12, za], 0x6f4d33);
        }
      }
      for (const t of [-0.8, 0.5]) o.caja(f, 0, 0.42, t, 1.35, 0.08, 0.34, TABLA, { caras: "FBU" });
      o.caja(f, 0, 1.05, 1.75, 0.26, 0.36, 0.26, 0x2a2523, { e: 0xffa236, fuerza: 1.7 });
      o.foco(f, 0, 1.1, 1.4, CALIDA, 1.2, 1.2);
    }
    const mm = enMundo(x, mundo.agua, z, giro);
    o.cierra(mm);
    const a = new THREE.Vector3(1.02, 3.75, 9.4).applyMatrix4(mm);
    const b = new THREE.Vector3(-1.02, 3.75, 3.4).applyMatrix4(mm);
    halos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }

  /* ---------- el molino ---------- */
  const [mx, mz] = mundo.molino;
  const my = altura(mx, mz) - 0.3;
  const mGiro = Math.atan2(ojo.x - mx, ojo.z - mz) + 0.42;
  const buje: V3 = [0, 12.7, 3.55];
  {
    const o = obra;
    const L = 16;
    // Base de piedra, sillar a sillar.
    for (let k = 0; k < 9; k++) {
      const y0 = -2.6 + k * 0.72;
      const r = (y: number) => 3.95 - (y + 2.6) * 0.055;
      o.anillo(null, y0, r(y0), y0 + 0.72, r(y0 + 0.72), L, () => shade(mix(0x97928b, 0x7c7470, azar()), 0.8 + azar() * 0.4), { desfase: (k % 2) * 0.5, liso: true, nv: 1 });
    }
    // Cuerpo de tablas, ochavado y con esquinales.
    const yG = 3.9;
    const yT = 11.8;
    const rC = (y: number) => lerp(3.25, 2.05, (y - yG) / (yT - yG));
    const filas = alta ? 20 : 11;
    for (let k = 0; k < filas; k++) {
      const a = lerp(yG, yT, k / filas);
      const b = lerp(yG, yT, (k + 1) / filas);
      const t = 0.86 + azar() * 0.2;
      o.anillo(null, a, rC(a), b, rC(b), 8, (i) => shade(0xd9cbb0, t * (0.95 + 0.1 * (i % 2))), { desfase: 0.5, nu: 3, tono: (_, v) => 0.74 + 0.26 * Math.min(1, v * 2.2) });
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      const e = new THREE.Matrix4().makeRotationY(a);
      const w = 0.17;
      o.cuad(e, [-w, yG, rC(yG) + 0.05], [w, yG, rC(yG) + 0.05], [w, yT, rC(yT) + 0.05], [-w, yT, rC(yT) + 0.05], 0x6a4a34, { nv: 8 });
    }
    // Galería: tarima, tornapuntas y barandilla con luces.
    const RG = 5.35;
    for (let i = 0; i < 24; i++) {
      const [a, b] = [(i / 24) * TAU, ((i + 1) / 24) * TAU];
      const P = (t: number, r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r];
      const m = shade(TABLA, 0.75 + azar() * 0.4);
      o.cuad(null, P(a, RG, yG), P(b, RG, yG), P(b, 3, yG), P(a, 3, yG), xmas && azar() < 0.6 ? shade(NIEVE, 0.92) : m, { nv: 3 });
      o.cuad(null, P(b, RG, yG - 0.2), P(a, RG, yG - 0.2), P(a, 3, yG - 0.2), P(b, 3, yG - 0.2), shade(m, 0.7), { nv: 3 });
      o.cuad(null, P(a, RG, yG - 0.24), P(b, RG, yG - 0.24), P(b, RG, yG + 0.03), P(a, RG, yG + 0.03), shade(TABLA, 0.85));
      const e = new THREE.Matrix4().makeRotationY(a);
      if (i % 2 === 0) {
        const t = e.clone().multiply(new THREE.Matrix4().makeTranslation(0, yG - 1.15, 4.35)).multiply(new THREE.Matrix4().makeRotationX(0.78));
        o.caja(t, 0, 0, 0, 0.17, 2.35, 0.17, MADERA, { caras: "FBLR" });
      }
      o.caja(e, 0, yG + 0.55, RG - 0.12, 0.13, 1.1, 0.13, 0xe3d8c2, { caras: "FBLR" });
      for (const y of [0.55, 1.1]) o.cuad(null, P(a, RG - 0.05, yG + y - 0.06), P(b, RG - 0.05, yG + y - 0.06), P(b, RG - 0.05, yG + y + 0.06), P(a, RG - 0.05, yG + y + 0.06), 0xe3d8c2);
      if (xmas) o.cuad(null, P(a, RG + 0.02, yG + 1.16), P(b, RG + 0.02, yG + 1.16), P(b, RG - 0.2, yG + 1.2), P(a, RG - 0.2, yG + 1.2), NIEVE);
      const la = a + TAU / 48;
      o.caja(null, Math.sin(la) * (RG + 0.05), yG + 0.93, Math.cos(la) * (RG + 0.05), 0.17, 0.19, 0.17, 0x333333, { e: 0xff9a30, fuerza: 1.5, fase: 0.05 + 0.9 * azar() });
    }
    // Lo que alumbra la galería el cuerpo, de abajo arriba.
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.25) / 8) * TAU;
      o.foco(null, Math.sin(a) * 4.9, yG + 0.5, Math.cos(a) * 4.9, CALIDA, 0.95, 2.1);
    }
    // Puerta abajo, y ventanas por el cuerpo (en caras distintas, como la escalera que sube).
    const f0 = cara(0, 3.72);
    o.caja(f0, 0, 1.15, 0.06, 1.7, 2.7, 0.36, 0xb9b2a4, { caras: "FLRU", arriba: xmas ? NIEVE : 0xb9b2a4 });
    o.caja(f0, 0, 1.02, 0.12, 1.25, 2.4, 0.34, 0x8c2f2a, { caras: "F" });
    for (const v of [0.4, 1.7]) o.caja(f0, 0, v, 0.17, 1.25, 0.12, 0.3, 0x3a2219, { caras: "F" });
    o.caja(f0, 0, 1.55, 0.16, 0.5, 0.5, 0.32, VIDRIO, { caras: "F", e: 0xff9a38, fuerza: 1.1 });
    farolito(o, f0, 1.35, 2.05, 0.6, 1.4);
    farolito(o, f0, -1.35, 2.05, 0.6, 1.4);
    o.foco(f0, 0, 0.3, 2.2, CALIDA, 1.4, 2.2);
    for (const [g, y, w, h] of [[-Math.PI / 4, 1.2, 0.9, 1.1], [Math.PI / 4, 1.2, 0.9, 1.1], [-Math.PI / 2, 1.2, 0.9, 1.1]] as const) ventana(o, cara(g, 3.72), 0, y, w, h, { luz: true, contra: 0x2f5d50 });
    const incl = Math.atan2(3.25 - 2.05, yT - yG);
    const enCuerpo = (g: number, y: number) => new THREE.Matrix4().makeRotationY(g).multiply(new THREE.Matrix4().makeTranslation(0, y, rC(y) * Math.cos(Math.PI / 8) + 0.02)).multiply(new THREE.Matrix4().makeRotationX(-incl));
    for (const [g, y] of [[0, 5.9], [-Math.PI / 4, 7.4], [Math.PI / 4, 8.6], [-Math.PI / 2, 5.9], [0, 9], [-Math.PI / 4, 10.2]] as const) ventana(o, enCuerpo(g, y), 0, 0, 0.78, 1, { luz: true, contra: y < 6 ? 0x2f5d50 : null });
    // Puerta de la galería.
    // Caperuza: barco invertido, con el alero de tablas, y nieve arriba.
    const capa = (t: number): [number, number] => [2.62 * Math.cos((t * Math.PI) / 2) ** 0.62, yT + 0.15 + 3 * Math.sin((t * Math.PI) / 2)];
    const C = 7;
    o.anillo(null, yT - 0.1, 2.5, yT + 0.15, 2.72, 20, shade(MADERA, 1.3), { sz: 1.22 });
    o.anillo(null, yT + 0.12, 2.72, yT + 0.16, 2.6, 20, xmas ? NIEVE : MADERA, { sz: 1.22 });
    for (let k = 0; k < C; k++) {
      const [ra, ya] = capa(k / C);
      const [rb, yb] = capa((k + 1) / C);
      const nevada = xmas && k > 1;
      o.anillo(null, ya, ra, yb, Math.max(0.01, rb), 20, (i) => (nevada || (xmas && k === 1 && ruido(i * 0.8, 3) > 0.45) ? shade(NIEVE, 0.96) : shade(0x7a5138, 0.8 + 0.3 * ((i + k) % 2))), { sz: 1.22, liso: nevada });
    }
    // Eje, y el timón con que se orienta, detrás.
    const eje = new THREE.Matrix4().makeTranslation(0, buje[1], 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    o.anillo(eje, 1.5, 0.42, buje[2] + 0.1, 0.34, 8, shade(MADERA, 1.2), { liso: true });
    for (const s of [-1, 1]) {
      const t = new THREE.Matrix4().makeTranslation(s * 1.1, 8.1, -4.6).multiply(new THREE.Matrix4().makeRotationX(0.5)).multiply(new THREE.Matrix4().makeRotationZ(s * 0.12));
      o.caja(t, 0, 0, 0, 0.2, 9, 0.2, MADERA, { caras: "FBLR" });
    }
    // Sacos, un carro de leña y la valla junto a la puerta.
    for (const [sx, sz, h] of [[2.6, 5, 0.9], [3.3, 4.5, 0.8], [2.95, 5.3, 0.6]] as const) o.anillo(new THREE.Matrix4().makeTranslation(sx, 0, sz), -0.6, 0.45, h, 0.22, 7, 0xc9b48c, { liso: true });
    for (let i = 0; i < 9; i++) {
      const a = 0.75 + i * 0.16;
      const e = new THREE.Matrix4().makeRotationY(-a);
      o.caja(e, 0, 0.35, 8, 0.16, 1.7, 0.16, shade(TABLA, 0.9), { arriba: xmas ? NIEVE : TABLA });
      for (const y of [0.45, 0.95]) o.caja(e, -0.62, y, 8, 1.3, 0.13, 0.09, shade(TABLA, 1.05), { caras: "FBU", arriba: xmas ? NIEVE : TABLA });
    }
    o.anillo(null, -2, 9, 0.1, 3.4, 22, xmas ? shade(NIEVE, 0.92) : 0x5d7f52, { liso: true, nv: 5 });
    const m = enMundo(mx, my, mz, mGiro, SM);
    cierra(o, m);
    for (const s of [-1.35, 1.35]) {
      const h = new THREE.Vector3(s, 2.05, 4.4).applyMatrix4(m);
      halos.push(h.x, h.y, h.z);
    }
  }
  // Las aspas: palo que se afina, celosía completa, la tabla del borde de ataque, la lona hinchada y una hilera de luces.
  const aspa = new Obra(1);
  {
    const o = aspa;
    const R = 9;
    o.anillo(new THREE.Matrix4().makeRotationX(Math.PI / 2), -0.5, 0.6, 0.55, 0.5, 10, shade(MADERA, 1.25), { liso: true });
    o.anillo(new THREE.Matrix4().makeRotationX(Math.PI / 2), 0.55, 0.5, 0.85, 0.05, 10, 0xb08a4a, { liso: true });
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Matrix4().makeRotationZ((i / 4) * TAU);
      const palo = 0x6b4a33;
      for (const [z, s] of [[0.17, 1], [-0.12, -1]] as const) {
        const [a, b]: [V3, V3] = [[-0.19 * s, 0, z], [0.19 * s, 0, z]];
        o.cuad(f, a, b, [0.1 * s, R, z], [-0.1 * s, R, z], palo);
      }
      for (const s of [-1, 1]) o.cuad(f, [0.19 * s, 0, 0.17 * s], [0.19 * s, 0, -0.12 * s - (s < 0 ? 0.05 : 0)], [0.1 * s, R, -0.12 * s], [0.1 * s, R, 0.17 * s], shade(palo, 0.75));
      const [y0, y1, w] = [1.9, R - 0.15, 1.75];
      const n = 13;
      for (let k = 0; k <= n; k++) o.caja(f, w / 2 - 0.06, lerp(y0, y1, k / n), 0.02, w + 0.24, 0.1, 0.09, k % 2 ? 0x8a6546 : 0x9b7450, { caras: "FBUD" });
      for (const u of [w * 0.52, w]) o.caja(f, u, (y0 + y1) / 2, 0.02, 0.1, y1 - y0, 0.1, 0x9b7450, { caras: "FBLR" });
      // Borde de ataque.
      o.cuad(f, [-0.62, y0 + 0.2, 0.24], [-0.1, y0 + 0.2, 0.05], [-0.1, y1, 0.05], [-0.5, y1, 0.2], 0xb18a62, { nv: 6, tono: (_, v) => 0.85 + 0.25 * ((v * 6) % 2) });
      o.cuad(f, [-0.1, y0 + 0.2, 0.04], [-0.62, y0 + 0.2, 0.23], [-0.5, y1, 0.19], [-0.1, y1, 0.04], 0x7c5b3f);
      // Lona: recogida en espiral hacia la punta en dos de ellas.
      const hasta = i % 2 ? y1 - 0.2 : y1 - 1.6;
      const m = 6;
      const P = (a: number, b: number, back: number): V3 => {
        const an = lerp(1, i % 2 ? 0.96 : 0.62, b) * w;
        return [0.12 + a * an, lerp(y0 + 0.1, hasta, b), 0.09 + 0.3 * Math.sin(a * Math.PI) * Math.sin(b * Math.PI) - back];
      };
      const lona = xmas ? 0xf0e6d2 : 0xe9e0cc;
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < m; b++) {
          const k = 0.88 + 0.14 * ((a + b) % 2);
          const [q, r2, s2, t] = [P(a / 4, b / m, 0), P((a + 1) / 4, b / m, 0), P((a + 1) / 4, (b + 1) / m, 0), P(a / 4, (b + 1) / m, 0)];
          o.cuad(f, q, r2, s2, t, shade(lona, k), { e: 0xffc48a, fuerza: 0.03 });
          o.cuad(f, r2, q, t, s2, shade(lona, k * 0.9), { e: 0xffc48a, fuerza: 0.03 });
        }
      if (xmas) for (let k = 0; k < 11; k++) o.caja(f, 0, lerp(1.2, R - 0.1, k / 10), 0.26, 0.2, 0.2, 0.16, 0x333333, { e: k === 10 ? 0xff4a2a : 0xffa236, fuerza: 1.4 });
    }
    o.cierra(new THREE.Matrix4());
  }

  /* ---------- a la escena ---------- */
  const uN = { value: 1 };
  const uT = { value: 0 };
  const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  mat.onBeforeCompile = (s) => {
    s.uniforms.uLuzN = uN;
    s.uniforms.uLuzT = uT;
    s.vertexShader = `attribute vec4 luz;\nvarying vec3 vLuz;\nuniform float uLuzN, uLuzT;\n${s.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  vLuz = luz.rgb * luz.rgb * 5.6 * uLuzN * (luz.w > 0.02 ? 0.72 + 0.42 * sin(uLuzT * (1.6 + luz.w * 2.2) + luz.w * 41.0) : 1.0);",
    );
    s.fragmentShader = `varying vec3 vLuz;\n${s.fragmentShader}`.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += vLuz;");
  };
  mat.customProgramCacheKey = () => "pueblo-luz";
  const pone = (o: Obra) => {
    const m = kit.mesh(o.geometria(), mat, 0, 0, 0, undefined, false, false);
    m.name = "terrain"; // no tapa ninguna bombilla: el halo lo salta
    m.userData.capa = 3;
    return m;
  };
  pone(obra).frustumCulled = false;
  const giroM = new THREE.Group();
  giroM.position.set(mx, my, mz);
  giroM.rotation.y = mGiro;
  giroM.scale.setScalar(SM);
  scene.add(giroM);
  const aspas = pone(aspa);
  aspas.position.set(...buje);
  // El eje mira un poco hacia arriba, como en los de verdad.
  aspas.rotation.x = -0.07;
  aspas.rotation.order = "XYZ";
  giroM.add(aspas);

  return {
    chimeneas,
    halos,
    brillos,
    noche: (k) => {
      uN.value = 0.02 + 0.98 * k;
    },
    paso: (t) => {
      uT.value = t;
      aspas.rotation.z = 0.35 - t * 0.42;
    },
  };
}
