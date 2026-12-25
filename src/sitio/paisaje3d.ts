/**
 * El paisaje de la portada: el escritorio está en lo alto de una colina que baja hacia un valle con un lago, un pueblo y un
 * bosque, y al fondo sube una cordillera nevada. El suelo es una sola superficie continua desde la tarima hasta el pie de
 * las montañas (una malla polar: fina donde se pisa, ancha donde se pierde de vista), así que no hay borde que ver desde
 * ningún giro de la cámara. Encima van la hierba, las flores, las piedras, el camino con sus faroles y los pinos.
 *
 * La misma función de altura (`altura`) dibuja la malla y asienta todo lo demás: nada flota.
 */
import * as THREE from "three";
import type { Ctx, Part } from "@/scene/ctx";
import { bladeGeometry, blocked, flowerGeometry, greenAt, swayPatch } from "@/scene/environment";
import { clamp01, deCercaALejos, displace, fbm3, fuse, lerp, makeNoise, makeNoise3, mix, rng, roundedBox, shade, smooth } from "@/scene/kit";
import { DECK, GIFTS, TREE } from "@/scene/layout";
import { meadowMaps } from "@/scene/textures";
import { GLSL_AGUA, LUNA, VALLE } from "./cielo3d";

const n1 = makeNoise(5);
const n2 = makeNoise(9);
const tono = makeNoise(17);
const dens = makeNoise(13);
const lejos = makeNoise(29);
const roca = makeNoise(41);
const bosque = makeNoise(57);

const TAU = Math.PI * 2;
/** Nivel del agua. El fondo del valle queda alrededor de `VALLE`. */
const AGUA = VALLE - 0.9;
const LAGO = { x: -196, z: -152, rx: 96, rz: 74 };
const PUEBLO = { x: -150, z: -214 };

/** Distancia (0 en el centro, 1 en la orilla) al lago, con la orilla ondulada. */
const enLago = (x: number, z: number) => {
  const dx = (x - LAGO.x) / LAGO.rx;
  const dz = (z - LAGO.z) / LAGO.rz;
  return Math.hypot(dx, dz) + (lejos(x * 0.022 + 8, z * 0.022 - 3) - 0.5) * 0.55;
};

/** El camino: sale de la esquina trasera de la tarima y baja serpenteando hasta el pueblo. */
const CAMINO = new THREE.CatmullRomCurve3(
  [
    [-19.6, -2.5],
    [-26, -5.5],
    [-33.5, -14],
    [-37, -28],
    [-49, -44],
    [-57, -68],
    [-80, -96],
    [-96, -134],
    [-122, -176],
    [PUEBLO.x + 14, PUEBLO.z + 14],
  ].map(([x = 0, z = 0]) => new THREE.Vector3(x, 0, z)),
  false,
  "centripetal",
);
const PASOS = CAMINO.getSpacedPoints(180);
const alCamino = (x: number, z: number) => {
  if (z > 6 || x > -10) return 99;
  let m = 1e9;
  for (const p of PASOS) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2);
  return Math.sqrt(m);
};

/** Distancia a lo que tiene que estar plano: la tarima y el pie del árbol. */
const plano = (x: number, z: number) => {
  const rx = Math.max(DECK.x0 - 2 - x, 0, x - (DECK.x1 + 3));
  const rz = Math.max(DECK.z0 - 3 - z, 0, z - (DECK.z1 + 3));
  return Math.min(Math.hypot(rx, rz), Math.max(0, Math.hypot(x - TREE.x, z - TREE.z) - 6));
};

export function altura(x: number, z: number): number {
  const dx = Math.max(DECK.x0 - 4 - x, 0, x - (DECK.x1 + 9));
  const dz = Math.max(DECK.z0 - 12 - z, 0, z - (DECK.z1 + 5));
  const d = Math.hypot(dx, dz);
  // Lomas suaves cerca (las de siempre), que respiran un poco junto a la tarima.
  const n = n1(x * 0.085, z * 0.085) * 0.65 + n1(x * 0.21 + 9, z * 0.21 - 4) * 0.35;
  const w = (n - 0.32) * smooth(3, 24, d) * 2.4;
  let h = w > 0 ? (w * w) / (w + 0.15) : w * 0.25;
  h += (n2(x * 0.3, z * 0.3) - 0.5) * 0.18 * smooth(0, 5, plano(x, z));
  // La colina baja al valle con una pendiente que se ve entera desde la cámara: nunca hay un filo.
  const r = Math.hypot(x - 2, z - 2) + (lejos(x * 0.013 + 3, z * 0.013) - 0.5) * 60 * smooth(30, 110, Math.hypot(x, z));
  h += VALLE * smooth(34, 168, r);
  h += (lejos(x * 0.021 - 5, z * 0.021 + 2) - 0.5) * 9 * smooth(60, 150, r) * (1 - smooth(300, 420, r) * 0.4);
  // Pie de monte.
  h += 34 * smooth(300, 560, r) * (0.35 + lejos(x * 0.009 + 1, z * 0.009 - 7));
  // El lago.
  const l = enLago(x, z);
  h = lerp(Math.min(h, AGUA - 2.2), Math.max(h, AGUA + 0.4), smooth(0.9, 1.06, l));
  // El camino, un poco hundido.
  const c = alCamino(x, z);
  if (c < 4) h -= 0.13 * (1 - smooth(0.9, 2.2, c)) * smooth(0.5, 4, plano(x, z) + 0.6);
  return h;
}

/** Cordillera: crestas de ruido plegado, más bajas donde sale la luna. */
function cima(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let s = 0;
  let a = 1;
  let f = 0.0052;
  let prev = 1;
  let norm = 0;
  for (let o = 0; o < 6; o++) {
    let v = 1 - Math.abs(roca(x * f + o * 19.7, z * f - o * 7.3) * 2 - 1);
    v *= v;
    s += v * a * prev;
    norm += a;
    prev = clamp01(v * 1.6);
    a *= 0.5;
    f *= 2.07;
  }
  const m = (x * LUNA.x + z * LUNA.z) / Math.max(1, r) / Math.hypot(LUNA.x, LUNA.z);
  const hueco = 1 - 0.5 * smooth(0.93, 0.995, m);
  const macizo = 0.55 + 0.75 * roca(x * 0.0024 + 60, z * 0.0024 + 12);
  // El borde de la malla queda enterrado en el pie de monte: no asoma.
  return lerp(-34, 6, smooth(440, 520, r)) + (s / norm) * 128 * macizo * hueco * smooth(430, 760, r) * (1 - 0.35 * smooth(1000, 1250, r));
}

export type Paisaje = Part & { altura: typeof altura };

/** Desde dónde se mira la escena en casa: con eso se ordenan las instancias. */
const OJO = new THREE.Vector3(26, 18, 55);

export function crearPaisaje(ctx: Ctx, despejado: (x: number, z: number) => boolean): Paisaje {
  const { kit, scene, quality, xmas } = ctx;
  const alta = quality === "alta";
  const rand = rng(77);
  const c = new THREE.Color();
  const o = new THREE.Object3D();
  const partes: ((t: number) => void)[] = [];
  const noches: ((k: number) => void)[] = [];
  const time = { value: 0 };
  /** Lo que no tapa ninguna bombilla: el halo lo salta. */
  const suelo = <M extends THREE.Object3D>(m: M): M => {
    m.name = "terrain";
    m.userData.capa ??= 4;
    return m;
  };

  /* ---------- el suelo, de la tarima al pie de las montañas ---------- */
  const verdeEn = (x: number, z: number, y: number) => {
    const r = Math.hypot(x, z);
    let rgb = greenAt(tono(x * 0.045 + 3, z * 0.045 - 7) * 1.25 - 0.12);
    rgb = mix(rgb, 0xa9bb62, smooth(0.6, 0.85, dens(x * 0.11 - 11, z * 0.11 + 5)) * 0.35);
    rgb = mix(rgb, 0x5f9a45, smooth(0.62, 0.9, n1(x * 0.16 + 21, z * 0.16 - 13)) * 0.3);
    // Lejos: pastos más apagados, manchas de bosque y la orilla húmeda del lago.
    rgb = mix(rgb, 0x5d7f52, smooth(60, 200, r) * 0.7);
    rgb = mix(rgb, 0x2c4738, smooth(0.5, 0.62, bosque(x * 0.021, z * 0.021)) * smooth(70, 150, r) * 0.85);
    rgb = mix(rgb, 0x3c4c56, smooth(330, 500, r) * 0.8);
    rgb = mix(rgb, 0x4f5642, (1 - smooth(1.02, 1.14, enLago(x, z))) * 0.9);
    // Tierra pisada: el camino y el borde de la tarima.
    const camino = alCamino(x, z);
    const borde = Math.max(DECK.x0 - x, x - DECK.x1, DECK.z0 - z, z - DECK.z1);
    const grano = n2(x * 1.3, z * 1.3);
    rgb = mix(rgb, mix(0x8a7658, 0xa8946f, grano), (1 - smooth(0.8, 2.1 + (grano - 0.5) * 1.6, camino)) * 0.92);
    if (borde > -1) rgb = mix(rgb, 0x4c4430, (1 - smooth(0.1, 1.5 + grano * 1.3, borde)) * 0.75);
    return shade(rgb, 1.04 + Math.max(-1.5, Math.min(1.5, y)) * 0.05);
  };
  {
    const seg = alta ? 264 : 176;
    const radios: number[] = [];
    for (let r = 0; r < 44; r += alta ? 0.85 : 1.25) radios.push(r);
    for (let r = 44; r < 620; r *= alta ? 1.042 : 1.06) radios.push(r);
    const cols = seg + 1;
    const pos = new Float32Array(radios.length * cols * 3);
    const uv = new Float32Array(radios.length * cols * 2);
    const col = new Float32Array(radios.length * cols * 3);
    const idx: number[] = [];
    radios.forEach((r, i) => {
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU;
        const x = 2 + Math.cos(a) * r;
        const z = 2 + Math.sin(a) * r;
        const y = altura(x, z);
        const k = i * cols + j;
        pos.set([x, y, z], k * 3);
        uv.set([x, z], k * 2);
        c.setHex(verdeEn(x, z, y));
        col.set([c.r, c.g, c.b], k * 3);
        if (i && j < seg) idx.push(k - cols, k - cols + 1, k + 1, k - cols, k + 1, k);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nor = geo.getAttribute("normal");
    // La costura del círculo: las dos orillas comparten normal.
    radios.forEach((_, i) => {
      const a = i * cols;
      const b = a + seg;
      const nx = nor.getX(a) + nor.getX(b);
      const ny = nor.getY(a) + nor.getY(b);
      const nz = nor.getZ(a) + nor.getZ(b);
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(a, nx / l, ny / l, nz / l);
      nor.setXYZ(b, nx / l, ny / l, nz / l);
    });
    const maps = meadowMaps();
    for (const t of [maps.map, maps.bump]) if (t) kit.own(t);
    const m = kit.mesh(
      geo,
      kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, map: maps.map ?? null, bumpMap: kit.relief ? (maps.bump ?? null) : null, bumpScale: maps.bumpScale ?? 1, roughness: 0.96, metalness: 0 })),
      0,
      0,
      0,
      undefined,
      false,
      true,
    );
    m.userData.capa = 3;
    suelo(m);
  }

  /* ---------- cordillera ---------- */
  {
    // Solo el arco que la cámara puede llegar a ver (con margen).
    const [a0, a1] = [-Math.PI / 2 - 0.37 - 2.0, -Math.PI / 2 - 0.37 + 2.0];
    const seg = alta ? 640 : 300;
    const filas = alta ? 72 : 36;
    const cols = seg + 1;
    const pos = new Float32Array((filas + 1) * cols * 3);
    const col = new Float32Array((filas + 1) * cols * 3);
    const idx: number[] = [];
    for (let i = 0; i <= filas; i++) {
      const r = 440 * Math.pow(1180 / 440, i / filas);
      for (let j = 0; j <= seg; j++) {
        const a = lerp(a0, a1, j / seg);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const k = i * cols + j;
        const y = cima(x, z);
        pos.set([x, y, z], k * 3);
        if (i && j < seg) idx.push(k - cols, k - cols + 1, k + 1, k - cols, k + 1, k);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nor = geo.getAttribute("normal");
    const nev = new Float32Array(pos.length / 3);
    for (let k = 0; k < pos.length / 3; k++) {
      const x = pos[k * 3] ?? 0;
      const y = pos[k * 3 + 1] ?? 0;
      const z = pos[k * 3 + 2] ?? 0;
      const g = roca(x * 0.05, z * 0.05 + y * 0.04);
      // Nieve en lo alto y donde la ladera la aguanta; roca en las paredes; bosque oscuro al pie.
      const nieve = smooth(18, 46, y + (g - 0.5) * 34) * smooth(0.5, 0.8, nor.getY(k) + (g - 0.5) * 0.3);
      const rgb = mix(0x2b3f39, mix(0x36405a, 0x5a6684, g), smooth(8, 40, y + (g - 0.5) * 22));
      nev[k] = nieve;
      c.setHex(rgb);
      col.set([c.r, c.g, c.b], k * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aNieve", new THREE.BufferAttribute(nev, 1));
    const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    const uN = { value: 1 };
    // El detalle se calcula por píxel: la nieve se mete en las grietas, la roca tiene estratos y las auroras la tiñen de verde.
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNoc = uN;
      sh.vertexShader = `attribute float aNieve;\nvarying float vNi;\nvarying vec3 vPm;\n${sh.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vNi = aNieve;\n  vPm = position;");
      sh.fragmentShader = `uniform float uNoc;\nvarying float vNi;\nvarying vec3 vPm;
float mH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mH(i), mH(i + vec2(1,0)), f.x), mix(mH(i + vec2(0,1)), mH(i + vec2(1,1)), f.x), f.y); }
float mF(vec2 p) { return mN(p * 0.07) * 0.5 + mN(p * 0.19 + 9.0) * 0.3 + mN(p * 0.47 + 4.0) * 0.2; }
${sh.fragmentShader}`
        .replace("#include <color_fragment>", `#include <color_fragment>
  float mR = mF(vPm.xz + vec2(vPm.y * 0.6, 0.0));
  float mNi = smoothstep(0.36, 0.6, vNi + (mR - 0.5) * 1.15);
  diffuseColor.rgb *= 0.62 + 0.75 * mN(vec2(vPm.y * 0.42 + mR * 5.0, (vPm.x + vPm.z) * 0.02));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.84, 1.0), mNi);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  {
    vec2 q = vPm.xz + vec2(vPm.y * 0.6, 0.0);
    vec3 gr = vec3(mF(q + vec2(2.0, 0.0)) - mR, 0.0, mF(q + vec2(0.0, 2.0)) - mR) * (3.4 - 1.6 * mNi);
    normal = normalize(normal - (viewMatrix * vec4(gr, 0.0)).xyz);
  }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(0.006, 0.05, 0.036) * (0.25 + mNi) * smoothstep(10.0, 80.0, vPm.y) * uNoc;`);
    };
    noches.push((k) => (uN.value = k));
    suelo(kit.mesh(geo, mat, 0, 0, 0, undefined, false, false));
  }

  /* ---------- lago ---------- */
  {
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uNoche: { value: 1 } }]) as Record<string, THREE.IUniform>;
    u.uLuces = { value: [[-168, -226], [-160, -212], [-150, -200], [-142, -190], [-132, -184], [-120, -176], [-178, -236]].map(([x = 0, z = 0]) => new THREE.Vector3(x, z, 0)) };
    const geo = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(LAGO.rx * 1.4, 1, LAGO.rz * 1.4);
    const mat = kit.own(
      new THREE.ShaderMaterial({
        uniforms: u,
        fog: true,
        toneMapped: false,
        vertexShader: `#include <fog_pars_vertex>
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `uniform float uT, uNoche;
varying vec3 vP;
#include <fog_pars_fragment>
float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
uniform vec3 uLuces[7];
${GLSL_AGUA}
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1,0)), f.x), mix(hs(i + vec2(0,1)), hs(i + vec2(1,1)), f.x), f.y); }
float ola(vec2 p) { return ns(p * 0.16 + uT * vec2(0.1, 0.06)) * 0.6 + ns(p * 0.47 - uT * vec2(0.13, 0.2)) * 0.3 + ns(p * 1.3 + uT * vec2(0.3, -0.2)) * 0.12; }
void main() {
  vec3 v = normalize(vP - cameraPosition);
  float e = 0.6, a = ola(vP.xz), b = ola(vP.xz + vec2(e, 0.0)), c = ola(vP.xz + vec2(0.0, e));
  vec3 n = normalize(vec3((a - b) * 0.16, 1.0, (a - c) * 0.16));
  vec3 r = reflect(v, n);
  r.y = abs(r.y);
  float fr = 0.12 + 0.88 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
  // Lo que refleja: la cordillera oscura abajo y el cielo encima.
  vec3 cielo = mix(fogColor * mix(0.72, 0.62, uNoche), fogColor * mix(0.92, 0.75, uNoche), smoothstep(0.05, 0.16, r.y));
  vec3 fondo = mix(vec3(0.24, 0.42, 0.46), vec3(0.035, 0.06, 0.12), uNoche);
  vec3 col = mix(fondo, cielo, fr);
  // La estela de la luna: un reguero de destellos, no una mancha.
  vec3 l = ${`vec3(${LUNA.x.toFixed(5)},${LUNA.y.toFixed(5)},${LUNA.z.toFixed(5)})`};
  vec2 rh = normalize(r.xz), lh = normalize(l.xz);
  float lado = max(dot(rh, lh), 0.0);
  float chispa = smoothstep(0.52, 0.86, ns(vP.xz * vec2(0.9, 0.9) + uT * vec2(0.5, 0.35)) * 0.55 + ns(vP.xz * 2.3 - uT * vec2(0.6, 0.8)) * 0.5);
  float estela = pow(lado, 700.0) * 0.55 + pow(lado, 160.0) * 0.3;
  col += vec3(0.86, 0.88, 0.95) * estela * (0.25 + 1.5 * chispa) * uNoche;
  col += vec3(1.0) * chispa * 0.12 * (1.0 - uNoche);
  if (uNoche > 0.01) {
    col += aurora(normalize(vec3(r.x, r.y * 0.72, r.z)), uT) * 0.7 * smoothstep(0.02, 0.09, r.y) * uNoche;
    for (int i = 0; i < 7; i++) {
      vec2 al = uLuces[i].xy - vP.xz;
      float dl = length(al);
      col += vec3(1.0, 0.66, 0.32) * pow(max(dot(rh, al / dl), 0.0), 5200.0) * (0.25 + 1.3 * chispa) * exp(-dl / 62.0) * 1.9 * uNoche;
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`,
      }),
    );
    suelo(kit.mesh(geo, mat, LAGO.x, AGUA, LAGO.z, undefined, false, false));
    partes.push((t) => (u.uT!.value = t));
    noches.push((k) => (u.uNoche!.value = k));
  }

  /* ---------- pinos ---------- */
  {
    const n3 = makeNoise3(83);
    /** Un pino: tronco y pisos de ramas caídas, con el borde en picos y algo de nieve en los hombros. */
    const pino = (pisos: number, picos: number, semilla: number) => {
      const pos: number[] = [];
      const col: number[] = [];
      const nor: number[] = [];
      const p = new THREE.Vector3();
      const tri = (vs: [THREE.Vector3, THREE.Color, THREE.Vector3][]) => vs.forEach(([a, b, n]) => (pos.push(a.x, a.y, a.z), col.push(b.r, b.g, b.b), nor.push(n.x, n.y, n.z)));
      const tr = 0.028;
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU;
        const b = ((j + 1) / 6) * TAU;
        const A = new THREE.Vector3(Math.cos(a) * tr, -0.05, Math.sin(a) * tr);
        const B = new THREE.Vector3(Math.cos(b) * tr, -0.05, Math.sin(b) * tr);
        const C = B.clone().setY(0.22);
        const D = A.clone().setY(0.22);
        const br = new THREE.Color(0x3a2c22);
        const n = new THREE.Vector3(Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2));
        tri([[A, br, n], [D, br, n], [C, br, n], [A, br, n], [C, br, n], [B, br, n]]);
      }
      const hondo = new THREE.Color(0x14251d);
      const punta = new THREE.Color(0x3f6a4a);
      const nieve = new THREE.Color(0xe9f0fa);
      for (let i = 0; i < pisos; i++) {
        const f = i / pisos;
        const y0 = 0.12 + f * 0.86 * (0.9 + 0.1 * f);
        const alto = (0.34 - 0.2 * f) * (pisos < 6 ? 1.25 : 1);
        const rad = 0.235 * Math.pow(1 - f, 0.86) + 0.012;
        const giro = i * 1.37 + semilla;
        const top = new THREE.Vector3(0, y0 + alto, 0);
        const aro: THREE.Vector3[] = [];
        for (let j = 0; j < picos * 2; j++) {
          const a = (j / (picos * 2)) * TAU + giro;
          const fuera = j % 2 === 0;
          const rr = rad * (fuera ? 1 : 0.66) * (0.86 + 0.3 * n3(Math.cos(a) * 3 + i, i * 2.1 + semilla, Math.sin(a) * 3));
          aro.push(p.set(Math.cos(a) * rr, y0 - (fuera ? 0.035 : 0.0) * (1 - f * 0.5), Math.sin(a) * rr).clone());
        }
        aro.forEach((A, j) => {
          const B = aro[(j + 1) % aro.length] ?? A;
          const na = A.clone().setY(0).normalize().multiplyScalar(0.8).setY(0.55).normalize();
          const nb = B.clone().setY(0).normalize().multiplyScalar(0.8).setY(0.55).normalize();
          const nt = na.clone().add(nb).normalize();
          const ca = j % 2 === 0 ? punta : hondo;
          const cb = j % 2 === 0 ? hondo : punta;
          // El hombro de la rama, donde cuaja la nieve.
          const MA = top.clone().lerp(A, 0.62);
          const MB = top.clone().lerp(B, 0.62);
          const s = xmas ? 0.62 * n3(MA.x * 14 + semilla, i * 3.3, MA.z * 14) : 0;
          const cm = hondo.clone().lerp(punta, 0.45).lerp(nieve, s);
          const ct = hondo.clone().lerp(nieve, xmas ? 0.12 : 0);
          tri([[top, ct, nt], [MB, cm, nb], [MA, cm, na], [MA, cm, na], [MB, cm, nb], [B, cb, nb], [MA, cm, na], [B, cb, nb], [A, ca, na]]);
        });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      return kit.own(g);
    };
    const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    const cerca: THREE.Matrix4[] = [];
    const lejanos: THREE.Matrix4[] = [];
    const pon = (x: number, z: number, h: number, lista: THREE.Matrix4[]) => {
      o.position.set(x, altura(x, z) - 0.15, z);
      o.rotation.set((rand() - 0.5) * 0.05, rand() * TAU, (rand() - 0.5) * 0.05);
      const w = h * (0.85 + rand() * 0.35);
      o.scale.set(w, h, w);
      o.updateMatrix();
      lista.push(o.matrix.clone());
    };
    // Los que enmarcan la escena, a mano: detrás de la tarima, nunca entre ella y la cámara.
    const marco: [number, number, number][] = [
      [-88, -24, 16], [-90, -8, 18], [-80, 4, 12],
      [16, -58, 15], [23, -64, 18], [30, -56, 12.5], [44, -42, 17], [51, -34, 13.5], [57, -47, 20], [39, -52, 14], [64, -30, 15], [60, -12, 12.5], [68, 2, 15],
    ];
    for (const [x, z, h] of marco) pon(x, z, h, cerca);
    const cuantos = alta ? 760 : 330;
    for (let i = 0, k = 0; i < cuantos && k < cuantos * 14; k++) {
      const r = 66 + Math.pow(rand(), 0.8) * 330;
      const a = rand() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Delante anda la cámara: ahí solo hay prado.
      if (z > -x * 0.4 + 6 && r < 130) continue;
      // La ventana hacia el lago y el pueblo queda abierta.
      const ang = Math.atan2(-(x - 26), -(z - 55));
      if (ang > 0.36 && ang < 1.02 && r < 150) continue;
      if (enLago(x, z) < 1.12 || alCamino(x, z) < 6 || Math.hypot(x - PUEBLO.x, z - PUEBLO.z) < 34) continue;
      const m = bosque(x * 0.021, z * 0.021);
      if (m + rand() * 0.16 < 0.52) continue;
      pon(x, z, (r < 120 ? 9 : 10) + rand() * 8, r < 105 ? cerca : lejanos);
      i++;
    }
    for (const [lista, geo] of [[cerca, pino(9, 9, 0.4)], [lejanos, pino(5, 6, 2.2)]] as const) {
      const im = kit.instanced(geo, mat, lista.length, false, false);
      lista.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.setScalar(0.78 + rand() * 0.5));
      });
      deCercaALejos(im, OJO);
      im.userData.capa = 3;
      im.frustumCulled = false;
    }
  }

  /* ---------- pueblo ---------- */
  const chimeneas: THREE.Vector3[] = [];
  {
    const casa: { pared: THREE.Matrix4[]; techo: THREE.Matrix4[]; luz: THREE.Matrix4[] } = { pared: [], techo: [], luz: [] };
    const luces: number[] = [];
    const m = new THREE.Matrix4();
    const g = new THREE.Object3D();
    const casas = alta ? 34 : 22;
    const mete = (x: number, z: number, w: number, h: number, d: number, giro: number) => {
      g.position.set(x, altura(x, z) - 0.4, z);
      g.rotation.set(0, giro, 0);
      g.scale.set(1, 1, 1);
      g.updateMatrix();
      casa.pared.push(g.matrix.clone().multiply(m.makeScale(w, h, d)));
      casa.techo.push(g.matrix.clone().multiply(m.makeTranslation(0, h, 0)).multiply(new THREE.Matrix4().makeScale(w * 1.14, w * 0.62, d * 1.1)));
      for (const s of [-1, 1]) for (const f of [-0.24, 0.24]) if (rand() < 0.8) casa.luz.push(g.matrix.clone().multiply(m.makeTranslation((s * w) / 2 + s * 0.02, h * 0.52, f * d)).multiply(new THREE.Matrix4().makeScale(0.06, h * 0.42, d * 0.22)));
      for (const s of [-1, 1]) if (rand() < 0.85) casa.luz.push(g.matrix.clone().multiply(m.makeTranslation((rand() - 0.5) * w * 0.3, h * 0.52, (s * d) / 2 + s * 0.02)).multiply(new THREE.Matrix4().makeScale(w * 0.3, h * 0.42, 0.06)));
      luces.push(x, altura(x, z) + h * 0.6, z);
      if (h < 4.6 && luces.length % 9 === 0) chimeneas.push(new THREE.Vector3(x, altura(x, z) + h + w * 0.55, z));
    };
    for (let i = 0, k = 0; i < casas && k < 900; k++) {
      const a = rand() * TAU;
      const r = 4 + Math.sqrt(rand()) * 30;
      const x = PUEBLO.x + Math.cos(a) * r * 1.35;
      const z = PUEBLO.z + Math.sin(a) * r;
      if (enLago(x, z) < 1.1 || luces.some((_, j) => j % 3 === 0 && Math.hypot((luces[j] ?? 0) - x, (luces[j + 2] ?? 0) - z) < 8)) continue;
      mete(x, z, 3.6 + rand() * 1.6, 2.6 + rand() * 1.6, 4.6 + rand() * 2.6, Math.round(rand() * 3) * 0.8 + rand() * 0.3);
      i++;
    }
    // La iglesia, con su torre.
    mete(PUEBLO.x + 2, PUEBLO.z + 1, 5.4, 5, 10, 0.5);
    mete(PUEBLO.x + 5.2, PUEBLO.z + 6.6, 3.2, 11, 3.2, 0.5);
    const prisma = kit.own(new THREE.CylinderGeometry(0.577, 0.577, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 1, 1).translate(0, 0.289, 0));
    const cubo = kit.own(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    const hoja = kit.own(new THREE.BoxGeometry(1, 1, 1));
    const ventana = kit.emit(0xffc271);
    const junta = (geo: THREE.BufferGeometry, mat: THREE.Material, lista: THREE.Matrix4[], tinte?: () => number) => {
      const im = kit.instanced(geo, mat, lista.length, false, false);
      lista.forEach((x, i) => {
        im.setMatrixAt(i, x);
        if (tinte) im.setColorAt(i, c.setHex(tinte()));
      });
      im.frustumCulled = false;
      return im;
    };
    const paredes = [0xb9a88c, 0xa08a70, 0xc7bda8, 0x8d7a69];
    junta(cubo, kit.own(new THREE.MeshStandardMaterial({ roughness: 0.95 })), casa.pared, () => paredes[Math.floor(rand() * 4)] ?? 0xb9a88c);
    junta(prisma, kit.own(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true })), casa.techo, () => (xmas ? mix(0xdfe8f4, 0x7a4a3a, rand() * 0.35) : 0x7a4a3a));
    junta(hoja, ventana, casa.luz, () => (rand() < 0.8 ? 0xffffff : 0xffd9b0));
    // Farolas y ventanas a lo lejos: puntos de luz con su halo.
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU;
      const r = 10 + rand() * 44;
      const x = PUEBLO.x + Math.cos(a) * r * 1.3;
      const z = PUEBLO.z + Math.sin(a) * r;
      if (enLago(x, z) > 1.06) luces.push(x, altura(x, z) + 1.8, z);
    }
    const halo = kit.glowPoints(new Float32Array(luces), 9, 0xffb868);
    noches.push((k) => {
      halo.material.opacity = 0.85 * k;
      ventana.color.setHex(mix(0x6d7f8c, 0xffd28a, k));
    });
  }

  /* ---------- molino: en la loma de detrás del pueblo, con las aspas al viento ---------- */
  {
    // En pantallas de celular va al otro lado del pueblo: a la izquierda quedaría detrás del título.
    const [x, z] = alta ? [-191, -262] : [-130, -252];
    const y = altura(x, z) - 0.5;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = 0.75;
    g.scale.setScalar(1.9);
    scene.add(g);
    const muro = kit.own(new THREE.MeshStandardMaterial({ color: 0xc9bda6, roughness: 0.95 }));
    const oscuro = kit.own(new THREE.MeshStandardMaterial({ color: 0x4b3527, roughness: 0.9 }));
    kit.mesh(new THREE.CylinderGeometry(2.2, 3.3, 12, 12).translate(0, 6, 0), muro, 0, 0, 0, g, false, false);
    kit.mesh(new THREE.ConeGeometry(2.8, 3.2, 12).translate(0, 13.6, 0), kit.own(new THREE.MeshStandardMaterial({ color: xmas ? 0xc9d6ea : 0x7a4a3a, roughness: 0.9 })), 0, 0, 0, g, false, false);
    const luz = kit.emit(0xffd28a);
    kit.mesh(fuse([new THREE.BoxGeometry(0.9, 1.3, 0.1).translate(0, 7.6, 2.72), new THREE.BoxGeometry(0.9, 1.3, 0.1).translate(0, 3.4, 3.12)], ["position", "normal"]), luz, 0, 0, 0, g, false, false);
    const aspas = new THREE.Group();
    aspas.position.set(0, 12, 3.1);
    g.add(aspas);
    const palos: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.4, 0.4, 1.4, 8).rotateX(Math.PI / 2)];
    const lonas: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      palos.push(new THREE.BoxGeometry(0.26, 8.6, 0.2).translate(0, 4.3, 0).rotateZ(a));
      for (let k = 0; k < 6; k++) palos.push(new THREE.BoxGeometry(1.7, 0.12, 0.12).translate(0.75, 2.2 + k * 1.2, 0.02).rotateZ(a));
      lonas.push(new THREE.PlaneGeometry(1.5, 6.4).translate(0.85, 5.2, 0.1).rotateZ(a));
    }
    kit.mesh(fuse(palos, ["position", "normal"]), oscuro, 0, 0, 0, aspas, false, false);
    kit.mesh(fuse(lonas, ["position", "normal"]), kit.own(new THREE.MeshStandardMaterial({ color: 0xe9e0cc, roughness: 0.9, side: THREE.DoubleSide })), 0, 0, 0, aspas, false, false);
    partes.push((t) => (aspas.rotation.z = -t * 0.42));
    noches.push((k) => luz.color.setHex(mix(0x6d7f8c, 0xffd28a, k)));
  }

  /* ---------- el tren: un viaducto de piedra cruza el valle por detrás del pueblo y pasa un tren con las ventanas encendidas ---------- */
  {
    const Y = VALLE + 10;
    const via = new THREE.CatmullRomCurve3(
      [
        [-498, -40], [-400, -110], [-306, -196], [-232, -246], [-160, -274], [-84, -290], [0, -304], [90, -318], [190, -372], [300, -470],
      ].map(([x = 0, z = 0]) => new THREE.Vector3(x, Y, z)),
      false,
      "centripetal",
    );
    const largo = via.getLength();
    const tramos = Math.floor(largo / 12);
    const piedra = kit.own(new THREE.MeshStandardMaterial({ color: 0x7e7f86, roughness: 0.95 }));
    const deckG = kit.own(fuse([new THREE.BoxGeometry(12.2, 1.1, 3.4).translate(0, -0.55, 0), new THREE.BoxGeometry(12.2, 0.5, 0.25).translate(0, 0.25, 1.6), new THREE.BoxGeometry(12.2, 0.5, 0.25).translate(0, 0.25, -1.6), new THREE.TorusGeometry(5.1, 0.8, 4, 9, Math.PI).scale(1, 0.72, 3.4).translate(0, -5.2, 0)], ["position", "normal"]));
    const pilaG = kit.own(new THREE.BoxGeometry(2, 1, 3).translate(0, -0.5, 0));
    const deck = kit.instanced(deckG, piedra, tramos, false, false);
    const pilas = kit.instanced(pilaG, piedra, tramos, false, false);
    for (let i = 0; i < tramos; i++) {
      const u = (i + 0.5) / tramos;
      const p = via.getPointAt(u);
      const t = via.getTangentAt(u);
      o.position.copy(p);
      o.rotation.set(0, Math.atan2(-t.z, t.x), 0);
      o.scale.set(largo / tramos / 12, 1, 1);
      o.updateMatrix();
      deck.setMatrixAt(i, o.matrix);
      const q = via.getPointAt(i / tramos);
      o.position.copy(q);
      o.scale.set(1, Math.max(1, Y - altura(q.x, q.z) + 3), 1);
      o.updateMatrix();
      pilas.setMatrixAt(i, o.matrix);
    }
    deck.frustumCulled = pilas.frustumCulled = false;
    const VAG = 8;
    const cuerpo = kit.instanced(kit.own(fuse([roundedBox(8.4, 2.7, 2.6, 0.3, 2).clone().translate(0, 1.75, 0), new THREE.BoxGeometry(7.4, 0.5, 2).translate(0, 0.3, 0)], ["position", "normal"])), kit.own(new THREE.MeshStandardMaterial({ color: 0x9c2f2a, roughness: 0.45, metalness: 0.2 })), VAG, false, false);
    const vent: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) vent.push(new THREE.BoxGeometry(1.05, 0.95, 2.66).translate(-3 + k * 1.5, 2.1, 0));
    const luzTren = kit.emit(0xffd68f);
    const ventanas = kit.instanced(kit.own(fuse(vent, ["position", "normal"])), luzTren, VAG, false, false);
    cuerpo.frustumCulled = ventanas.frustumCulled = false;
    const foco = kit.glowPoints(new Float32Array([0, 0, 0]), 11, 0xffe2b0);
    const V = 26;
    const vuelta = largo + 330;
    const p = new THREE.Vector3();
    const t3 = new THREE.Vector3();
    const pasa = (t: number) => {
      // Va y viene: una vuelta hacia cada lado.
      const s0 = t * V + 250;
      const ida = Math.floor(s0 / vuelta) % 2 === 0;
      const s = s0 % vuelta;
      for (let i = 0; i < VAG; i++) {
        const d = s - i * 9;
        const dentro = d > 0 && d < largo;
        const u = clamp01((ida ? d : largo - d) / largo);
        via.getPointAt(u, p);
        via.getTangentAt(u, t3);
        o.position.copy(p);
        o.rotation.set(0, Math.atan2(-t3.z, t3.x), 0);
        o.scale.setScalar(dentro ? 1.1 : 0.0001);
        o.updateMatrix();
        cuerpo.setMatrixAt(i, o.matrix);
        ventanas.setMatrixAt(i, o.matrix);
        if (i === 0) {
          foco.pts.position.copy(p).addScaledVector(t3, ida ? 5 : -5).setY(p.y + 1.6);
          foco.pts.visible = dentro;
        }
      }
      cuerpo.instanceMatrix.needsUpdate = true;
      ventanas.instanceMatrix.needsUpdate = true;
    };
    pasa(0);
    partes.push(pasa);
    noches.push((k) => {
      luzTren.color.setHex(mix(0x8fa3ad, 0xffd68f, k));
      foco.material.opacity = 0.9 * k;
    });
  }

  /* ---------- vapores: bancos de niebla en el valle y al pie de las montañas, humo de las chimeneas y luz en el aire ---------- */
  {
    const P: number[] = [];
    const S: number[] = [];
    const A: number[] = [];
    /** tipo: 0 niebla, 1 humo que sube, 2 luz cálida suspendida. */
    const pon = (x: number, y: number, z: number, w: number, h: number, tipo: number, vel: number, alfa: number) => {
      P.push(x, y, z);
      S.push(w, h);
      A.push(rand(), vel, tipo, alfa);
    };
    const arco = (r: number, da: number): [number, number] => {
      const a = -Math.PI / 2 - 0.42 + da;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const n = alta ? 1 : 0.6;
    for (let i = 0; i < 13 * n; i++) {
      const [x, z] = arco(560 + rand() * 200, (i / (13 * n) - 0.5) * 3.1);
      pon(x, 6 + rand() * 26, z, 260 + rand() * 120, 44 + rand() * 26, 0, 0.02 + rand() * 0.02, 0.5);
    }
    for (let i = 0; i < 12 * n; i++) pon(LAGO.x + (rand() - 0.5) * 190, AGUA + 3 + rand() * 3, LAGO.z + (rand() - 0.5) * 140, 90 + rand() * 60, 9 + rand() * 6, 0, 0.03 + rand() * 0.03, 0.42);
    for (let i = 0; i < 14 * n; i++) {
      const [x, z] = arco(120 + rand() * 210, (i / (14 * n) - 0.5) * 2.7);
      pon(x, altura(x, z) + 4 + rand() * 4, z, 80 + rand() * 70, 10 + rand() * 9, 0, 0.03 + rand() * 0.04, 0.4);
    }
    for (let i = 0; i < 9 * n; i++) {
      const [x, z] = arco(48 + rand() * 34, (i / (9 * n) - 0.5) * 2.2);
      pon(x, altura(x, z) + 1.9, z, 34 + rand() * 18, 4 + rand() * 2.4, 0, 0.05 + rand() * 0.04, 0.17);
    }
    for (const q of chimeneas) for (let i = 0; i < 7; i++) pon(q.x, q.y, q.z, 1.1, 6.2, 1, 0.055, 0.5);
    pon(PUEBLO.x, AGUA + 13, PUEBLO.z, 170, 60, 2, 0.1, 0.3);
    pon(3, 11, -12, 62, 30, 2, 0.07, 0.13);
    const geo = new THREE.InstancedBufferGeometry();
    const plano_ = new THREE.PlaneGeometry(1, 1);
    geo.setIndex(plano_.getIndex());
    geo.setAttribute("position", plano_.getAttribute("position"));
    geo.setAttribute("aP", new THREE.InstancedBufferAttribute(new Float32Array(P), 3));
    geo.setAttribute("aS", new THREE.InstancedBufferAttribute(new Float32Array(S), 2));
    geo.setAttribute("aV", new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    geo.instanceCount = P.length / 3;
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uNoche: { value: 1 }, uLuz: { value: 1 } }]) as Record<string, THREE.IUniform>;
    const mat = kit.own(
      new THREE.ShaderMaterial({
        uniforms: u,
        fog: true,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        vertexShader: `attribute vec3 aP;
attribute vec2 aS;
attribute vec4 aV;
uniform float uT;
varying vec2 vQ;
varying vec4 vV;
varying float vA;
#include <fog_pars_vertex>
void main() {
  vec3 c = aP;
  vec2 s = aS;
  vA = aV.w;
  if (aV.z > 0.5 && aV.z < 1.5) {
    float p = fract(uT * aV.y + aV.x);
    c += vec3(p * p * 9.0 + sin(p * 7.0 + aV.x * 20.0) * 0.5 * p, p * 15.0, p * 2.0);
    s = vec2(mix(aS.x, aS.y, p));
    vA *= smoothstep(0.0, 0.1, p) * pow(1.0 - p, 1.4);
  } else if (aV.z < 0.5) {
    c.x += sin(uT * aV.y + aV.x * 6.28) * aS.x * 0.22;
    vA *= 0.78 + 0.22 * sin(uT * aV.y * 1.7 + aV.x * 40.0);
  }
  vQ = position.xy * 2.0;
  vV = aV;
  vec4 mvPosition = viewMatrix * vec4(c, 1.0);
  mvPosition.xy += position.xy * s;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `uniform float uT, uNoche, uLuz;
varying vec2 vQ;
varying vec4 vV;
varying float vA;
#include <fog_pars_fragment>
float vH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vH(i), vH(i + vec2(1,0)), f.x), mix(vH(i + vec2(0,1)), vH(i + vec2(1,1)), f.x), f.y); }
void main() {
  float r = length(vQ);
  float a = pow(max(0.0, 1.0 - r), 1.35);
  if (a < 0.004) discard;
  vec3 col;
  if (vV.z > 1.5) {
    col = vec3(1.0, 0.66, 0.34);
    a *= a * uNoche * uLuz;
  } else {
    vec2 q = vQ * (vV.z > 0.5 ? vec2(1.3) : vec2(3.2, 1.1)) + vV.x * 37.0 + vec2(uT * 0.05, 0.0);
    float h = vN(q) * 0.6 + vN(q * 2.3 + 5.0) * 0.4;
    a *= smoothstep(0.12, 0.72, h) * 1.5;
    col = mix(vec3(0.93, 0.96, 1.0), fogColor * 1.45 + vec3(0.075, 0.105, 0.15), uNoche);
    if (vV.z < 0.5 && uNoche > 0.01) col += resplandor(normalize(vBruma), fogColor) * 0.9;
  }
  gl_FragColor = vec4(col, clamp(a * vA, 0.0, 0.85));
}`,
      }),
    );
    const m = new THREE.Mesh(kit.own(geo), mat);
    m.frustumCulled = false;
    m.renderOrder = 2;
    scene.add(suelo(m));
    partes.push((t) => (u.uT!.value = t));
    noches.push((k) => {
      u.uNoche!.value = k;
      u.uLuz!.value = ctx.portada?.luces.guirnalda ?? 1;
    });
  }

  /* ---------- camino: losas y faroles ---------- */
  const faros: THREE.Vector3[] = [];
  {
    const losas: THREE.Matrix4[] = [];
    for (let i = 0; i < 26; i++) {
      const u = 0.004 + (i / 26) * 0.2;
      const p = CAMINO.getPointAt(u);
      const t = CAMINO.getTangentAt(u);
      const s = (rand() - 0.5) * 0.9;
      const x = p.x - t.z * s;
      const z = p.z + t.x * s;
      o.position.set(x, altura(x, z) + 0.02, z);
      o.rotation.set((rand() - 0.5) * 0.07, rand() * TAU, (rand() - 0.5) * 0.07);
      const e = 0.95 + rand() * 0.65;
      o.scale.set(e, 0.24, e * (0.75 + rand() * 0.3));
      o.updateMatrix();
      losas.push(o.matrix.clone());
    }
    const n3 = makeNoise3(19);
    const losa = kit.own(displace(new THREE.CylinderGeometry(0.86, 0.92, 1, 14, 2), (x, y, z) => fbm3(n3, x * 1.7, y, z * 1.7, 2) * 0.16));
    const im = kit.instanced(losa, kit.mat("stone", 0xffffff), losas.length, false, true);
    losas.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.setHex([0x9b968d, 0x8a867e, 0xaaa59a][i % 3] ?? 0x9b968d));
    });
    // Faroles: poste de madera, brazo y una caja con su vela.
    const POSTE = 0x4a3526;
    [0.035, 0.1, 0.17, 0.25, 0.34, 0.44].forEach((u, i) => {
      const p = CAMINO.getPointAt(u);
      const t = CAMINO.getTangentAt(u);
      const s = i % 2 ? -2.3 : 2.3;
      const x = p.x - t.z * s;
      const z = p.z + t.x * s;
      const y = altura(x, z);
      const dx = t.z * Math.sign(s);
      const dz = -t.x * Math.sign(s);
      kit.put(new THREE.CylinderGeometry(0.13, 0.17, 5.2, 10), "bark", POSTE, x, y + 2.5, z);
      kit.box(1.25, 0.13, 0.13, "bark", POSTE, x + dx * 0.5, y + 4.85, z + dz * 0.5, undefined, { ry: Math.atan2(-dz, dx), bevel: 0.03 });
      const lx = x + dx * 0.95;
      const lz = z + dz * 0.95;
      const ly = y + 4.15;
      kit.box(0.6, 0.08, 0.6, "powder", 0x1d1c1b, lx, ly - 0.42, lz, undefined, { bevel: 0.03 });
      kit.put(new THREE.ConeGeometry(0.5, 0.34, 4).rotateY(Math.PI / 4), "powder", 0x1d1c1b, lx, ly + 0.55, lz);
      for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box(0.05, 0.8, 0.05, "powder", 0x1d1c1b, lx + a * 0.25, ly, lz + b * 0.25, undefined, { bevel: 0.01 });
      kit.blob(x, y, z, 0.8, 0.8, 1);
      faros.push(new THREE.Vector3(lx, ly - 0.05, lz));
    });
    const llama = kit.emit(0xffd59a);
    const velas = kit.glow(kit.instanced(kit.own(new THREE.BoxGeometry(0.4, 0.62, 0.4)), llama, faros.length, false, false));
    faros.forEach((p, i) => {
      o.position.copy(p);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      velas.setMatrixAt(i, o.matrix);
    });
    const halo = kit.glowPoints(new Float32Array(faros.flatMap((p) => [p.x, p.y, p.z])), 4.6, 0xffb867);
    const cuanto = () => ctx.portada?.luces.faroles ?? 1;
    // El primero, junto a la tarima, alumbra de verdad.
    if (alta && faros[0]) {
      const l = ctx.lighting.light(new THREE.PointLight(0xffb060, 0, 26, 2), { day: 0, night: 70 }, cuanto);
      l.position.copy(faros[0]).setY(faros[0].y + 0.2);
    }
    noches.push((k) => {
      const f = cuanto();
      llama.color.setHex(mix(0xb9a58a, 0xffd59a, k)).multiplyScalar(0.15 + 0.85 * f);
      halo.material.opacity = 0.9 * k * f;
    });
  }

  /* ---------- la tarima, asentada: faldón de tablas y zapatas ---------- */
  {
    const T = 0x7d5636;
    const cx = (DECK.x0 + DECK.x1) / 2;
    const cz = (DECK.z0 + DECK.z1) / 2;
    const w = DECK.x1 - DECK.x0;
    const d = DECK.z1 - DECK.z0;
    for (const s of [-1, 1]) {
      kit.box(w + 0.36, 0.86, 0.2, "wood", shade(T, 0.92), cx, -0.1, cz + s * (d / 2 + 0.08), undefined, { bevel: 0.05, u0: 3 + s });
      kit.box(d + 0.36, 0.86, 0.2, "wood", shade(T, 0.86), cx + s * (w / 2 + 0.08), -0.1, cz, undefined, { ry: Math.PI / 2, bevel: 0.05, u0: 5 + s });
    }
    // Sombra de contacto: la hierba se oscurece junto a las tablas.
    const tex = (() => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 256;
      const g = cv.getContext("2d");
      if (g) {
        g.filter = "blur(9px)";
        g.fillStyle = "#000";
        g.fillRect(26, 26, 204, 204);
      }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return kit.own(t);
    })();
    const sombra = kit.mesh(
      new THREE.PlaneGeometry((w + 1.6) * (256 / 204), (d + 1.6) * (256 / 204)).rotateX(-Math.PI / 2),
      kit.own(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
      cx,
      0.03,
      cz,
      undefined,
      false,
      false,
    );
    sombra.renderOrder = 1;
  }

  /* ---------- hierba ---------- */
  {
    const hoja = kit.own(bladeGeometry(alta ? 5 : 4));
    const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }));
    swayPatch(mat, time, 0.17);
    const M: THREE.Matrix4[] = [];
    const C: number[] = [];
    const regalos = GIFTS.filter((g) => g[5] === 0);
    const mata = (cx: number, cz: number, alta_: number, cuantas: number) => {
      const alto = rand() > 1 - alta_;
      const base = shade(greenAt(tono(cx * 0.045 + 3, cz * 0.045 - 7) * 1.25 - 0.12), 0.82 + rand() * 0.26);
      for (let k = 0; k < cuantas; k++) {
        const x = cx + (rand() - 0.5) * 1.0;
        const z = cz + (rand() - 0.5) * 1.0;
        const s = (0.85 + rand() * 0.5) * (Math.hypot(x, z) > 40 ? 1.5 : 1);
        o.position.set(x, altura(x, z) - 0.03, z);
        o.rotation.set((rand() - 0.5) * 0.4, rand() * TAU, (rand() - 0.5) * 0.4);
        o.scale.set(s, (alto ? 1.0 : 0.45) + rand() * (alto ? 0.8 : 0.6), s);
        o.updateMatrix();
        M.push(o.matrix.clone());
        C.push(shade(base, 0.88 + rand() * 0.24));
      }
    };
    const matas = alta ? 3300 : 1100;
    for (let i = 0, k = 0; i < matas && k < matas * 6; k++) {
      // Más densa cerca y rala hacia fuera: se acaba sola, sin una raya que diga hasta dónde llega.
      const r = 12 + Math.pow(rand(), 0.72) * 78;
      const a = rand() * TAU;
      const x = 2 + Math.cos(a) * r * 1.1;
      const z = 2 + Math.sin(a) * r;
      if (blocked(x, z) || alCamino(x, z) < 1.7) continue;
      if (rand() > (0.3 + dens(x * 0.12, z * 0.12) * 0.95) * (1 - 0.75 * smooth(45, 88, r))) continue;
      mata(x, z, despejado(x, z) ? 0.02 : 0.1, 4 + Math.floor(rand() * 3));
      i++;
    }
    // Contra el faldón de la tarima la hierba se amontona y lo tapa a trozos: es lo que la sienta en el suelo.
    const per = 2 * (DECK.x1 - DECK.x0 + DECK.z1 - DECK.z0);
    const orilla = Math.round(per * (alta ? 3.1 : 1.7));
    for (let i = 0; i < orilla; i++) {
      let s = rand() * per;
      const f = 0.22 + rand() * rand() * 1.5;
      const w = DECK.x1 - DECK.x0;
      const d = DECK.z1 - DECK.z0;
      let x: number;
      let z: number;
      if (s < w) [x, z] = [DECK.x0 + s, DECK.z1 + 0.25 + f];
      else if ((s -= w) < w) [x, z] = [DECK.x0 + s, DECK.z0 - 0.25 - f];
      else if ((s -= w) < d) [x, z] = [DECK.x0 - 0.25 - f, DECK.z0 + s];
      else [x, z] = [DECK.x1 + 0.25 + f, DECK.z0 + (s - d)];
      if (alCamino(x, z) < 1.9 || dens(x * 0.4, z * 0.4) < 0.3) continue;
      mata(x, z, 0.35, 4);
    }
    for (let i = 0; i < Math.round(matas * 0.03); i++) {
      const a = rand() * TAU;
      const r = 3.6 + rand() * 1.8;
      const x = TREE.x + Math.cos(a) * r;
      const z = TREE.z + Math.sin(a) * r;
      if (regalos.some((g) => Math.hypot(x - g[0], z - g[1]) < 2.2)) continue;
      mata(x, z, 0.35, 5);
    }
    const im = kit.instanced(hoja, mat, M.length, false, true);
    im.frustumCulled = false;
    M.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.setHex(C[i] ?? 0x86bb5e));
    });
    deCercaALejos(im, OJO);
    im.userData.capa = 2;
  }

  /* ---------- flores: las mismas margaritas y amapolas, lejos del texto ---------- */
  {
    const cuantas = alta ? 150 : 84;
    type Flor = { x: number; z: number; h: number; tinte: number; amapola: boolean };
    const flores: Flor[] = [];
    const deMargarita = [0xffffff, 0xffffff, 0xfff4d6, 0xffe27a, 0xffc4d8, 0xd9c8ff];
    const deAmapola = [0xe8402f, 0xdd3a2a, 0xf0662e, 0xe8502f];
    for (let i = 0, k = 0; i < cuantas && k < cuantas * 40; k++) {
      const x = -52 + rand() * 104;
      const z = -40 + rand() * 78;
      if (blocked(x, z) || despejado(x, z) || alCamino(x, z) < 2) continue;
      if (rand() > 0.1 + dens(x * 0.12, z * 0.12)) continue;
      const amapola = tono(x * 0.09 + 40, z * 0.09 - 12) > 0.62;
      const t = amapola ? deAmapola : deMargarita;
      flores.push({ x, z, h: (amapola ? 1.1 : 0.9) + rand() * 0.8, tinte: t[Math.floor(rand() * t.length)] ?? 0xffffff, amapola });
      i++;
    }
    const tallo = kit.own(new THREE.CylinderGeometry(0.022, 0.034, 1, 5, 1, true).translate(0, 0.5, 0));
    const tallos = kit.instanced(tallo, kit.mat("leaf", 0x5f9a45), flores.length, false, true);
    const contorno = new THREE.Shape();
    contorno.moveTo(0, 0);
    contorno.quadraticCurveTo(0.11, 0.2, 0, 0.46);
    contorno.quadraticCurveTo(-0.11, 0.2, 0, 0);
    const hojas = kit.instanced(kit.own(new THREE.ShapeGeometry(contorno, 4).rotateX(-Math.PI / 2)), kit.mat("leaf", 0x6aa44a, { side: THREE.DoubleSide }), flores.length * 2, false, true);
    const petalo = kit.mat("matte", 0xffffff, { side: THREE.DoubleSide });
    const nA = flores.filter((f) => f.amapola).length;
    const margaritas = kit.instanced(kit.own(flowerGeometry(8, 0.16, 0.34, 0.55, 0.11)), petalo, Math.max(1, flores.length - nA), false, true);
    const amapolas = kit.instanced(kit.own(flowerGeometry(5, 0.2, 0.26, 0.32, 0.3, 3)), petalo, Math.max(1, nA), false, true);
    margaritas.count = flores.length - nA;
    amapolas.count = nA;
    const centros = kit.instanced(kit.own(new THREE.SphereGeometry(0.15, 8, 5).scale(1, 0.6, 1)), kit.mat("matte", 0xffffff), flores.length, false, true);
    let im = 0;
    let ia = 0;
    flores.forEach((f, i) => {
      const y = altura(f.x, f.z) - 0.02;
      const inc = (rand() - 0.5) * 0.3;
      o.position.set(f.x, y, f.z);
      o.rotation.set(inc, rand() * TAU, inc * 0.6);
      o.scale.set(0.9, f.h, 0.9);
      o.updateMatrix();
      tallos.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 2; k++) {
        o.position.set(f.x, y + f.h * (0.28 + k * 0.22), f.z);
        o.rotation.set(0.55 + rand() * 0.35, rand() * TAU + k * Math.PI, 0, "YXZ");
        o.scale.setScalar(0.8 + rand() * 0.5);
        o.updateMatrix();
        hojas.setMatrixAt(i * 2 + k, o.matrix);
      }
      o.rotation.order = "XYZ";
      o.scale.set(1, 1, 1);
      o.position.set(f.x, y + f.h * 0.98, f.z);
      o.rotation.set(0.35 + inc, rand() * TAU, inc);
      o.updateMatrix();
      const cabeza = f.amapola ? amapolas : margaritas;
      const k = f.amapola ? ia++ : im++;
      cabeza.setMatrixAt(k, o.matrix);
      cabeza.setColorAt(k, c.setHex(f.tinte));
      o.position.y += f.amapola ? 0.07 : 0.04;
      if (f.amapola) o.scale.set(0.8, 0.9, 0.8);
      o.updateMatrix();
      centros.setMatrixAt(i, o.matrix);
      centros.setColorAt(i, c.setHex(f.amapola ? 0x2b1f26 : 0xf2b61f));
    });
    for (const m of [tallos, hojas, margaritas, amapolas, centros]) m.frustumCulled = false;
  }

  /* ---------- piedras: medio enterradas, en grupos, y fuera del texto ---------- */
  {
    const n3 = makeNoise3(19);
    const geo = kit.own(displace(new THREE.IcosahedronGeometry(0.5, 2), (x, y, z) => fbm3(n3, x * 2.2, y * 2.2, z * 2.2, 2) * 0.12));
    const grises = [0x9b968d, 0x8a867e, 0xaaa59a, 0x7d7a72, 0xb2ab9c];
    const M: THREE.Matrix4[] = [];
    const pon = (x: number, z: number, s: number) => {
      o.position.set(x, altura(x, z) - s * 0.06, z);
      o.rotation.set(rand() * 0.5, rand() * TAU, rand() * 0.5);
      o.scale.set(s * (0.9 + rand() * 0.5), s * (0.5 + rand() * 0.35), s * (0.9 + rand() * 0.5));
      o.updateMatrix();
      M.push(o.matrix.clone());
      if (Math.hypot(x, z) < 40) kit.blob(x, altura(x, z), z, s * 0.85, s * 0.8, 0.9);
    };
    for (let i = 0, k = 0; i < (alta ? 15 : 9) && k < 400; k++) {
      const x = -58 + rand() * 116;
      const z = -52 + rand() * 90;
      if (blocked(x, z) || despejado(x, z) || alCamino(x, z) < 2.4) continue;
      // Una grande y un par de pequeñas al lado, como caen de verdad.
      const s = 0.9 + rand() * rand() * 2.2;
      pon(x, z, s);
      for (let j = 0; j < 1 + rand() * 2; j++) pon(x + (rand() - 0.5) * s * 2.6, z + (rand() - 0.5) * s * 2.6, s * (0.25 + rand() * 0.3));
      i++;
    }
    // Al pie del árbol, en corro.
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + rand() * 0.4;
      const r = 4.9 + rand() * 1.8;
      const x = TREE.x + Math.cos(a) * r;
      const z = TREE.z + Math.sin(a) * r;
      if (z > DECK.z0 - 0.8 || GIFTS.some((g) => Math.hypot(x - g[0], z - g[1]) < 1.9)) continue;
      pon(x, z, 0.55 + rand() * 0.6);
    }
    const im = kit.instanced(geo, kit.mat("stone", 0xffffff), M.length, true, true);
    M.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.setHex(mix(grises[i % 5] ?? 0x9b968d, 0x587a2b, rand() * 0.35)));
    });
    if (kit.shadows) im.customDepthMaterial = kit.own(new THREE.MeshDepthMaterial());
  }

  void fuse;
  void roundedBox;
  return {
    altura,
    update(t) {
      time.value = t;
      for (const f of partes) f(t);
    },
    night(k) {
      for (const f of noches) f(k);
    },
  };
}
