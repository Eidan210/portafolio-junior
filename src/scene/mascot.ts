/**
 * Clawd, su silla y el gato dormido.
 *
 * Clawd no es un modelo descargado ni una pila de cubos: su forma sale del sprite (`/clawd/*.png`, una cuadrícula de
 * 16 × 16), que `clawdShape.ts` lee en partes, y aquí se modela como un juguete de vinilo mate. El cuerpo es una sola pieza
 * continua: una caja de bordes muy redondeados con las caras un poco infladas (mullida, sin aristas ni costuras) y un
 * degradado de color que oscurece la panza. Brazos y patas son píldoras redondeadas que nacen del cuerpo; los ojos, cúpulas
 * de resina brillante con su reflejo; los demás rasgos («< >», los puntos, los ojos cerrados), trazos suaves asentados
 * sobre la superficie, y las mejillas, un rubor difuminado que sigue la curva de la cara. En temporada lleva el gorro de
 * Navidad: un cono de terciopelo que se dobla hacia el pompón, con pliegues, un ribete de felpa esponjoso alrededor de la
 * cabeza y un pompón orgánico. Cualquier fotograma del set se reconstruye al vuelo (`setFrame`) y los ojos parpadean.
 *
 * La silla es de oficina de verdad (cojines y cabecero de cuero con la costura naranja a la vista, respaldo de malla,
 * reposabrazos, pistón y base de cinco ruedas) y el gato duerme en esfinge con una sola piel continua (campo de distancias:
 * las patas nacen de los hombros y de las caderas, nada flota ni va suelto), atigrado según su anatomía y con pelo
 * procedural (en capas en alta): respira, mueve la punta de la cola y suelta zetas.
 */
import * as THREE from "three";
import { analyzeClawd, analyzeHat, GRID, type ClawdShape, type HatShape, type Stroke } from "@/scene/clawdShape";
import type { Cell, Ctx, Part } from "@/scene/ctx";
import { clamp01, displace, fbm3, fuse, lerp, makeNoise3, mix, paint, radialTexture, roundedBox, roundedRectPath, shade, smooth, smoothNormals, taperTube } from "@/scene/kit";
import { CAT, CHAIR } from "@/scene/layout";
import { ellipsoid, field, polygonize, roundCone, type Frame, type Shape, type Vec3 } from "@/scene/sdf";
import { furMaps } from "@/scene/textures";
import type { ClawdFrame } from "@/scene/world";

/** Lado de una celda del sprite en unidades del mundo, y fondo del cuerpo en celdas. */
const S = 0.56;
const DEPTH = 6;
const BASE_YAW = -0.3;
/** Radio de los bordes del cuerpo y cuánto se inflan sus caras. */
const R = 0.78;
const PUFF = 0.12;
/** Media profundidad de la cúpula de un ojo y cuánto se hunde en la cara. */
const EYE_Z = 0.15;
const EYE_SINK = 0.035;

/**
 * Signos que flotan sobre la cabeza en algunos fotogramas (puntos y «?» de pensar, zetas): oscuros de día y crema de noche,
 * con un reborde del color contrario para que se lean sobre cualquier fondo (el respaldo oscuro de la silla, el follaje, el cielo).
 */
const GLYPH_DAY = new THREE.Color(0x2a2724);
const GLYPH_NIGHT = new THREE.Color(0xfff0cc);
const RIM_DAY = new THREE.Color(0xfff0cc);
const RIM_NIGHT = new THREE.Color(0x0e1530);

const X = (c: number) => (c - (GRID - 1) / 2) * S;
const Y = (r: number) => (GRID - 0.5 - r) * S;

export type MascotPart = Part & {
  group: THREE.Group;
  setFrame: (frame: ClawdFrame, cells: readonly Cell[]) => void;
  /** Posición horizontal del puntero en [-1, 1]: Clawd gira hacia ella. */
  setPointer: (nx: number) => void;
  /** Caja en coordenadas del mundo (para saltar de la silla a la ruta). */
  bounds: () => THREE.Box3;
};

/* ------------------------------------------------------- forma del cuerpo */

/** El cuerpo como caja: centro y semiejes (en el grupo de Clawd; centrado en z). */
type Body = { bx: number; by: number; hx: number; hy: number; hz: number };

function bodyOf(shape: ClawdShape): Body {
  const { c0, c1, r0, r1 } = shape.body;
  return { bx: (X(c0) + X(c1)) / 2, by: (Y(r0) + Y(r1)) / 2, hx: ((c1 - c0 + 1) * S) / 2, hy: ((r1 - r0 + 1) * S) / 2, hz: (DEPTH * S) / 2 };
}

/** Cuánto se infla cada punto de la caja: lo máximo en el centro de cada cara, nada en aristas y esquinas. */
function puff(b: Body, x: number, y: number, z: number): number {
  const u = Math.max(0, 1 - ((x - b.bx) / b.hx) ** 2);
  const v = Math.max(0, 1 - ((y - b.by) / b.hy) ** 2);
  const w = Math.max(0, 1 - (z / b.hz) ** 2);
  return PUFF * (u * v + v * w + w * u);
}

/** Profundidad de la cara delantera del cuerpo sobre (x, y), o null fuera de ella. */
function frontZ(b: Body, x: number, y: number): number | null {
  const dx = Math.max(0, Math.abs(x - b.bx) - (b.hx - R));
  const dy = Math.max(0, Math.abs(y - b.by) - (b.hy - R));
  const q = R * R - dx * dx - dy * dy;
  if (q <= 0) return null;
  const zc = Math.sqrt(q);
  const z0 = b.hz - R + zc;
  return z0 + puff(b, x, y, z0) * (zc / R);
}

/**
 * Asienta una geometría modelada en z = 0 sobre la cara delantera: cada vértice sube hasta la superficie (más `lift`), así
 * un rasgo cerca del borde sigue la curva en vez de quedar flotando. Con `floor`, nunca queda por detrás de esa profundidad
 * (los signos que asoman por encima de la cabeza).
 */
function seat(geo: THREE.BufferGeometry, b: Body, lift: number, floor?: number): THREE.BufferGeometry {
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const s = frontZ(b, pos.getX(i), pos.getY(i));
    const z = floor === undefined ? (s ?? b.hz - R) + lift : Math.max(floor, s === null ? -Infinity : s + lift);
    pos.setZ(i, pos.getZ(i) + z);
  }
  pos.needsUpdate = true;
  return geo;
}

/** Un trazo del sprite como forma suave en el plano z = 0: una píldora por enlace y una esfera por celda suelta. */
function strokeParts(st: Stroke, rr: number, kz: number, radial: number, dy = 0): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const linked = new Set<number>();
  for (const [i, j] of st.links) {
    const a = st.cells[i];
    const b = st.cells[j];
    if (!a || !b) continue;
    linked.add(i);
    linked.add(j);
    const ax = X(a.c);
    const ay = Y(a.r) + dy;
    const bx = X(b.c);
    const by = Y(b.r) + dy;
    const g = new THREE.CapsuleGeometry(rr, Math.hypot(bx - ax, by - ay), 4, radial);
    // La píldora nace vertical: se gira hacia el enlace y se aplana en z.
    g.rotateZ(Math.atan2(by - ay, bx - ax) - Math.PI / 2);
    g.scale(1, 1, kz);
    g.translate((ax + bx) / 2, (ay + by) / 2, 0);
    out.push(g);
  }
  st.cells.forEach((c, i) => {
    if (linked.has(i)) return;
    out.push(new THREE.SphereGeometry(rr, radial, Math.max(6, Math.round(radial * 0.6))).scale(1, 1, kz).translate(X(c.c), Y(c.r) + dy, 0));
  });
  return out;
}

/** Una sección del cono del gorro: centro, semiancho, semifondo y exponente de la superelipse (4 ≈ caja, 2 = elipse). */
type Knot = { p: THREE.Vector3; w: number; d: number; n: number };

/**
 * Cono de tela barrido a lo largo de una curva: cada anillo es una superelipse perpendicular a la curva (de sección casi
 * cuadrada en la base, que abraza la cabeza, a redonda en la punta), con pliegues suaves y un poco de grano. Color por
 * vértice: algo más oscuro bajo el ribete y en el fondo de cada pliegue.
 */
function sweptCone(knots: readonly Knot[], rings: number, radial: number, noise: (x: number, y: number, z: number) => number, red: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    knots.map((k) => k.p),
    false,
    "centripetal",
  );
  const last = knots.length - 1;
  const at = (t: number, key: "w" | "d" | "n") => {
    const f = Math.min(last - 1e-6, Math.max(0, t * last));
    const i = Math.floor(f);
    const k = f - i;
    const v = (j: number) => knots[Math.min(last, Math.max(0, j))]?.[key] ?? 0;
    const p0 = v(i - 1);
    const p1 = v(i);
    const p2 = v(i + 1);
    const p3 = v(i + 2);
    return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (-p0 + 3 * p1 - 3 * p2 + p3) * k * k * k);
  };
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const C = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPoint(t, C);
    curve.getTangent(t, T);
    // Las secciones anchas van horizontales (solo su centro sigue la curva) y únicamente la punta, ya fina, se inclina con
    // ella: si un anillo ancho se tumbara en la curva, su lado interior se hundiría en la cabeza y el gorro haría un pliegue
    // hueco. Así el primer anillo queda horizontal y escondido en el ribete.
    const up = smooth(0.5, 0.9, t);
    T.set(T.x * up, T.y * up + (1 - up), T.z * up).normalize();
    N.set(-T.y, T.x, 0).normalize();
    const w = Math.max(0.004, at(t, "w"));
    const d = Math.max(0.004, at(t, "d"));
    const n = Math.max(2, at(t, "n"));
    const amp = 0.065 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * Math.min(1, w / 1.1);
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const cx = Math.sign(c) * Math.abs(c) ** (2 / n);
      const cz = Math.sign(s) * Math.abs(s) ** (2 / n);
      const fold = amp * (0.55 * Math.sin(3 * th + 6 * t + 0.4) + 0.45 * Math.sin(5 * th - 9 * t + 1.7));
      const x0 = C.x + N.x * w * cx;
      const y0 = C.y + N.y * w * cx;
      const z0 = C.z + d * cz;
      const grain = 0.022 * fbm3(noise, x0 * 3, y0 * 3, z0 * 3) * Math.min(1, w);
      // Hacia fuera dentro del plano de la sección (normal aproximada de la superelipse).
      const ox = cx * d;
      const oz = cz * w;
      const k = (fold + grain) / (Math.hypot(ox, oz) || 1);
      pos.push(x0 + N.x * ox * k, y0 + N.y * ox * k, z0 + oz * k);
      const tone = amp > 1e-4 ? clamp01(0.5 + (fold / amp) * 0.5) : 0.5;
      color.setHex(shade(red, (0.78 + 0.22 * smooth(0, 0.12, t)) * (0.9 + 0.17 * tone)));
      col.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + 1;
      const c = a + radial + 1;
      const e = c + 1;
      idx.push(a, b, c, b, e, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return smoothNormals(geo);
}

/* ---------------------------------------------------------------- Clawd */

export function buildMascot(ctx: Ctx, init: { frame: ClawdFrame; cells: readonly Cell[]; hat: readonly Cell[] }): MascotPart {
  const { kit, scene, still, quality } = ctx;
  const pbr = kit.pbr;
  /** Resolución de las mallas según la calidad. */
  const hi = quality === "alta" ? 1 : quality === "media" ? 0.8 : 0.6;
  const res = (n: number) => Math.max(6, Math.round(n * hi));
  const group = new THREE.Group();
  group.position.set(CHAIR.x, 4.4, CHAIR.z + 0.2);
  group.rotation.y = BASE_YAW;
  scene.add(group);

  /* --- materiales: vinilo mate con un velo de terciopelo (sheen) en el borde; en calidad baja, Lambert --- */
  const soft = (extra: THREE.MeshPhysicalMaterialParameters) =>
    kit.own(
      pbr
        ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0, ...extra })
        : new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, emissive: extra.emissive ?? 0x000000, emissiveIntensity: extra.emissiveIntensity ?? 1 }),
    );
  // Un relleno cálido y mínimo que solo se enciende de noche (`night`): lejos de la lámpara Clawd no se apaga del todo.
  const bodyMat = soft({ roughness: 0.6, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffd2bd), emissive: 0xd97757, emissiveIntensity: 0 });
  const eyeMat = kit.own(
    pbr ? new THREE.MeshPhysicalMaterial({ color: 0x16110e, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 }) : new THREE.MeshLambertMaterial({ color: 0x1a1513 }),
  );
  const glintMat = kit.emit(0xffffff);
  const glyphMat = kit.emit(0x2a2724);
  const rimMat = kit.emit(0xfff0cc);
  const blushTex = kit.own(
    radialTexture([
      [0, "rgba(255, 138, 150, 0.85)"],
      [0.42, "rgba(255, 138, 150, 0.5)"],
      [1, "rgba(255, 138, 150, 0)"],
    ]),
  );
  const decal = { map: blushTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const blushMat = kit.own(pbr ? new THREE.MeshStandardMaterial({ ...decal, roughness: 0.62 }) : new THREE.MeshLambertMaterial(decal));
  const velvet = soft({ roughness: 0.82, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xff8f80) });
  const plush = soft({ roughness: 0.96, sheen: 0.9, sheenRoughness: 0.85, sheenColor: new THREE.Color(0xffffff) });

  /* --- mallas: se crean una vez y cambian de geometría con cada fotograma --- */
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const hat = new THREE.Group();
  group.add(armL, armR, hat);
  const meshes: THREE.Mesh[] = [];
  const slot = (material: THREE.Material, parent: THREE.Object3D, cast: boolean, receive = true) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), material);
    m.visible = false;
    parent.add(m);
    kit.shadowed(m, cast, receive);
    meshes.push(m);
    return m;
  };
  const bodyMesh = slot(bodyMat, group, true);
  const limbs = slot(bodyMat, group, true);
  const armMeshL = slot(bodyMat, armL, true);
  const armMeshR = slot(bodyMat, armR, true);
  const eyes = slot(eyeMat, group, false);
  const glints = slot(glintMat, group, false, false);
  const marks = slot(eyeMat, group, false);
  const blush = slot(blushMat, group, false, false);
  const glyphs = slot(glyphMat, group, false, false);
  const rims = slot(rimMat, group, false, false);
  const band = slot(plush, group, true);
  const cone = slot(velvet, hat, true);
  const pompom = slot(plush, hat, true);
  blush.renderOrder = 2;

  // Los ojos tienen dos geometrías (abiertos y cerrados) que se alternan al parpadear.
  let eyesOpen: THREE.BufferGeometry | null = null;
  let eyesShut: THREE.BufferGeometry | null = null;
  const owned = (g: THREE.BufferGeometry) => g === eyesOpen || g === eyesShut;
  const setGeo = (m: THREE.Mesh, geo: THREE.BufferGeometry | null) => {
    if (!owned(m.geometry)) m.geometry.dispose();
    m.geometry = geo ?? new THREE.BufferGeometry();
    m.visible = !!geo;
  };
  kit.own({
    dispose: () => {
      meshes.forEach((m) => {
        if (!owned(m.geometry)) m.geometry.dispose();
      });
      eyesOpen?.dispose();
      eyesShut?.dispose();
    },
  });

  /* --- el cuerpo: una caja de bordes redondeados, inflada y con su degradado (solo cambia si cambia el sprite) --- */
  let body: Body = bodyOf(analyzeClawd(init.cells));
  let bodyKey = "";
  const ensureBody = (shape: ClawdShape) => {
    const { c0, c1, r0, r1, rgb } = shape.body;
    const key = `${c0},${c1},${r0},${r1},${rgb}`;
    if (key === bodyKey) return;
    bodyKey = key;
    body = bodyOf(shape);
    const b = body;
    const geo = roundedBox(b.hx * 2, b.hy * 2, b.hz * 2, R, res(7), 2.6 * hi).clone();
    const local: Body = { ...b, bx: 0, by: 0 };
    displace(geo, (x, y, z) => puff(local, x, y, z));
    geo.translate(b.bx, b.by, 0);
    // La panza, más oscura (le llega menos luz); la cabeza, un punto más clara.
    paint(geo, (p) => shade(rgb, lerp(0.8, 1.03, smooth(b.by - b.hy - 0.1, b.by + b.hy * 0.55, p.y))));
    setGeo(bodyMesh, geo);
  };

  let mode: "typing" | "wave" | "idle" = "idle";

  /** Brazo redondeado colgado de un pivote en el hombro: de lado (píldora) o levantado junto a la cabeza (tubo curvo). */
  const buildArm = (list: readonly Cell[], pivot: THREE.Group, mesh: THREE.Mesh, side: -1 | 1, b: Body, rgb: number) => {
    if (!list.length) {
      pivot.visible = false;
      setGeo(mesh, null);
      return;
    }
    pivot.visible = true;
    const cs = list.map((c) => c.c);
    const rs = list.map((c) => c.r);
    const minR = Math.min(...rs);
    const maxR = Math.max(...rs);
    const minC = Math.min(...cs);
    const maxC = Math.max(...cs);
    const outer = side < 0 ? X(minC) - S / 2 : X(maxC) + S / 2;
    const top = Y(minR) + S / 2;
    const bottom = Y(maxR) - S / 2;
    const px = side * b.hx;
    const py = Y(mode === "wave" ? maxR : (minR + maxR) / 2);
    pivot.position.set(px, py, 0);
    pivot.rotation.set(0, 0, 0);
    const headTop = b.by + b.hy;
    let geo: THREE.BufferGeometry;
    if (bottom < headTop - 0.01) {
      // De lado: una píldora que sale del costado (su raíz queda dentro del cuerpo).
      const ry = ((top - bottom) / 2) * 0.94;
      const xin = side * (b.hx - 0.6);
      const xtip = outer - side * ry;
      geo = new THREE.CapsuleGeometry(ry, Math.abs(xtip - xin), res(6), res(22))
        .rotateZ(Math.PI / 2)
        .scale(1, 1, 1.12)
        .translate((xin + xtip) / 2, (top + bottom) / 2, 0);
    } else {
      // Levantado: sale del hombro, se abre hacia fuera y sube junto a la cabeza.
      const xc = (X(minC) + X(maxC)) / 2;
      const rx = (((maxC - minC + 1) * S) / 2) * 0.94;
      const tipY = top - rx;
      const curve = new THREE.CatmullRomCurve3(
        [new THREE.Vector3(side * (b.hx - 0.75), headTop - 1.05, 0), new THREE.Vector3(side * (Math.abs(xc) - 0.12), headTop - 0.25, 0), new THREE.Vector3(xc, headTop + 0.55, 0), new THREE.Vector3(xc, tipY, 0)],
        false,
        "centripetal",
      );
      const tube = taperTube(curve, res(28), res(20), rx, rx * 0.97);
      const tip = new THREE.SphereGeometry(rx * 0.97, res(20), res(14)).translate(xc, tipY, 0);
      geo = fuse([tube, tip]).scale(1, 1, 1.12);
      tube.dispose();
      tip.dispose();
    }
    geo.translate(-px, -py, 0);
    paint(geo, () => shade(rgb, 0.98));
    setGeo(mesh, smoothNormals(geo));
  };

  /** Semiejes de la cúpula de un ojo (un trazo macizo de al menos dos filas). */
  const eyeSize = (st: Stroke) => {
    const { c0, c1, r0, r1 } = st.box;
    return { cx: (X(c0) + X(c1)) / 2, cy: (Y(r0) + Y(r1)) / 2, ex: ((c1 - c0 + 1) * S * 0.5) * 0.88, ey: ((r1 - r0 + 1) * S * 0.5) * 0.92 };
  };
  const eyeGeo = (st: Stroke, b: Body, open: number) => {
    const { cx, cy, ex, ey } = eyeSize(st);
    const g = new THREE.SphereGeometry(1, res(28), res(20)).scale(ex, ey * open, EYE_Z).translate(cx, cy, 0);
    return smoothNormals(seat(g, b, -EYE_SINK));
  };
  /** La cara de Buddy en la portada nueva: dos ojos cuadrados y negros, y nada más. */
  const ojos = (b: Body, open: number) =>
    fuse(
      [-1, 1].map((s) => {
        const x = b.bx + s * b.hx * 0.5;
        const y = b.by + b.hy * 0.2;
        return roundedBox(0.86, 0.94 * open, 0.3, Math.min(0.07, 0.4 * open), 3).clone().translate(x, y, (frontZ(b, x, y) ?? b.hz) - 0.02);
      }),
      ["position", "normal"],
    );
  /** La cara de contento: los dos ojos apretados, ><. */
  const apretados = (b: Body) => {
    const partes: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const cx = b.bx + s * b.hx * 0.5;
      const cy = b.by + b.hy * 0.2;
      for (const v of [-1, 1]) {
        // Cada ojo, dos barras que se juntan en el lado de dentro: «>» a la izquierda y «<» a la derecha.
        const ax = cx - s * 0.4;
        const bx = cx + s * 0.42;
        const by = cy + v * 0.46;
        const dx = bx - ax;
        const dy = by - cy;
        partes.push(roundedBox(Math.hypot(dx, dy) + 0.26, 0.27, 0.3, 0.06, 3).clone().rotateZ(Math.atan2(dy, dx)).translate((ax + bx) / 2, (cy + by) / 2, (frontZ(b, cx, cy) ?? b.hz) - 0.02));
      }
    }
    const g = fuse(partes, ["position", "normal"]);
    partes.forEach((p) => p.dispose());
    return g;
  };
  const risa = ctx.portada ? slot(eyeMat, group, false) : null;
  /* Gafas de pasta, cuadradas: montura, puente, patillas y dos cristales que de noche reflejan la pantalla y de día son de sol. */
  const gafas = new THREE.Group();
  let cristal: THREE.MeshPhysicalMaterial | null = null;
  let brilloMat: THREE.MeshBasicMaterial | null = null;
  const armarGafas = (b: Body) => {
    const y = b.by + b.hy * 0.2;
    const x = b.hx * 0.5;
    const z = (frontZ(b, x, y) ?? b.hz) + 0.24;
    const L = 1.12;
    const cuadro = (r: number, k: number) => {
      const s = k ? new THREE.Path() : new THREE.Shape();
      s.moveTo(-r + 0.3, -r * 0.9);
      s.lineTo(r - 0.3, -r * 0.9);
      s.quadraticCurveTo(r, -r * 0.9, r, -r * 0.9 + 0.3);
      s.lineTo(r, r * 0.9 - 0.3);
      s.quadraticCurveTo(r, r * 0.9, r - 0.3, r * 0.9);
      s.lineTo(-r + 0.3, r * 0.9);
      s.quadraticCurveTo(-r, r * 0.9, -r, r * 0.9 - 0.3);
      s.lineTo(-r, -r * 0.9 + 0.3);
      s.quadraticCurveTo(-r, -r * 0.9, -r + 0.3, -r * 0.9);
      return s;
    };
    const piezas: THREE.BufferGeometry[] = [];
    const vidrios: THREE.BufferGeometry[] = [];
    const brillos: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const aro = cuadro(L, 0) as THREE.Shape;
      aro.holes.push(cuadro(L - 0.2, 1));
      piezas.push(new THREE.ExtrudeGeometry(aro, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 8 }).translate(s * x, y, z - 0.08));
      vidrios.push(new THREE.ShapeGeometry(cuadro(L - 0.16, 0) as THREE.Shape, 8).translate(s * x, y, z));
      // Un reflejo en diagonal en cada cristal.
      const r = new THREE.Shape();
      r.moveTo(-0.62, 0.1);
      r.lineTo(0.02, 0.78);
      r.lineTo(0.3, 0.78);
      r.lineTo(-0.62, -0.22);
      brillos.push(new THREE.ShapeGeometry(r).translate(s * x, y, z + 0.02));
      const fuera = x + L;
      piezas.push(roundedBox(b.hx + 0.1 - fuera + 0.16, 0.24, 0.2, 0.07, 3).clone().translate(s * ((b.hx + 0.14 + fuera) / 2), y + 0.5, z - 0.06));
      piezas.push(roundedBox(0.16, 0.24, b.hz + 0.9, 0.06, 3).clone().translate(s * (b.hx + 0.2), y + 0.5, z - (b.hz + 0.9) / 2));
    }
    piezas.push(roundedBox((x - L) * 2 + 0.2, 0.2, 0.18, 0.07, 3).clone().translate(0, y + 0.3, z));
    const pasta = kit.own(new THREE.MeshPhysicalMaterial({ color: 0x15130f, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }));
    cristal = kit.own(new THREE.MeshPhysicalMaterial({ color: 0x9fd0ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02 }));
    brilloMat = kit.own(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    const m = kit.mesh(fuse(piezas.map((p) => p.index ? p.toNonIndexed() : p), ["position", "normal"]), pasta, 0, 0, 0, gafas, true, true);
    m.name = "gafas";
    kit.mesh(fuse(vidrios, ["position", "normal"]), cristal, 0, 0, 0, gafas, false, false).renderOrder = 3;
    kit.mesh(fuse(brillos, ["position", "normal"]), brilloMat, 0, 0, 0, gafas, false, false).renderOrder = 4;
    group.add(gafas);
    gafas.visible = false;
  };
  const setEyes = (open: boolean) => {
    const g = open ? eyesOpen : eyesShut;
    if (g) eyes.geometry = g;
    const rie = Boolean(ctx.portada?.risa.on);
    eyes.visible = !!g && !rie;
    if (risa) risa.visible = rie;
    glints.visible = open && !!eyesOpen && !ctx.portada;
  };

  const local = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  const tmpM = new THREE.Matrix4();
  /** La caja de una malla en el espacio del grupo de Clawd (para `bounds`). */
  const include = (m: THREE.Mesh) => {
    if (!m.visible || !m.parent?.visible) return;
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    if (!bb) return;
    tmpM.identity();
    for (let o: THREE.Object3D | null = m; o && o !== group; o = o.parent) {
      o.updateMatrix();
      tmpM.premultiply(o.matrix);
    }
    local.union(tmpBox.copy(bb).applyMatrix4(tmpM));
  };

  const rebuild = (frame: ClawdFrame, cells: readonly Cell[]) => {
    const shape = analyzeClawd(cells);
    ensureBody(shape);
    const b = body;
    const rgb = shape.body.rgb;
    mode = frame === "clawd-coding" ? "typing" : frame === "clawd-hands-up" ? "wave" : "idle";
    const hatOn = hat.visible;

    /* patas (pierna redondeada y pie de suela ancha) y, sin gorro, las cejas sueltas de la sorpresa */
    const lp: THREE.BufferGeometry[] = [];
    for (const leg of shape.legs) {
      const x = X(leg.c);
      const floor = Y(leg.r1) - S / 2;
      const footH = 0.44;
      const hip = b.by - b.hy + 0.45;
      const ankle = floor + footH * 0.6;
      lp.push(paint(new THREE.CapsuleGeometry(0.26, Math.max(0.05, hip - ankle - 0.52), res(4), res(16)).scale(1, 1, 1.2).translate(x, (hip + ankle) / 2, 0), () => shade(leg.rgb, 0.9)));
      lp.push(paint(roundedBox(0.7, footH, 1.4, 0.21, 4).clone().translate(x, floor + footH / 2, 0.16), () => shade(leg.rgb, 0.82)));
    }
    if (!hatOn) {
      for (const st of shape.brows) for (const g of strokeParts(st, 0.24, 0.8, res(16))) lp.push(paint(g.translate(0, 0, b.hz - 0.42), () => rgb));
    }
    setGeo(limbs, lp.length ? fuse(lp, ["position", "normal", "color"]) : null);
    lp.forEach((g) => g.dispose());

    buildArm(shape.arms.left, armL, armMeshL, -1, b, rgb);
    buildArm(shape.arms.right, armR, armMeshR, 1, b, rgb);

    /* cara: ojos de resina (los trazos macizos de dos filas o más) y el resto de rasgos como trazos suaves */
    const cuadrados = Boolean(ctx.portada);
    const eyeStrokes = cuadrados ? [] : shape.face.filter((st) => st.solid && st.box.r1 > st.box.r0);
    const markStrokes = cuadrados ? [] : shape.face.filter((st) => !eyeStrokes.includes(st));
    const oldOpen = eyesOpen;
    const oldShut = eyesShut;
    eyesOpen = cuadrados ? ojos(b, 1) : eyeStrokes.length ? fuse(eyeStrokes.map((st) => eyeGeo(st, b, 1))) : null;
    eyesShut = cuadrados ? ojos(b, 0.1) : eyeStrokes.length ? fuse(eyeStrokes.map((st) => eyeGeo(st, b, 0.12))) : null;
    oldOpen?.dispose();
    oldShut?.dispose();
    if (risa) setGeo(risa, apretados(b));
    // Dos reflejos por ojo (uno grande arriba a la izquierda y otro pequeño abajo), sobre la cúpula.
    const gl: THREE.BufferGeometry[] = [];
    for (const st of eyeStrokes) {
      const { cx, cy, ex, ey } = eyeSize(st);
      for (const [ox, oy, k] of [
        [-0.36, 0.4, 0.3],
        [0.3, -0.34, 0.13],
      ] as const) {
        const gx = cx + ox * ex;
        const gy = cy + oy * ey;
        const zl = EYE_Z * Math.sqrt(Math.max(0, 1 - ox * ox - oy * oy));
        const z = (frontZ(b, gx, gy) ?? b.hz) - EYE_SINK + zl + 0.012;
        gl.push(new THREE.SphereGeometry(Math.min(ex, ey) * k, 12, 8).scale(1, 1, 0.3).translate(gx, gy, z));
      }
    }
    setGeo(glints, gl.length ? fuse(gl) : null);
    gl.forEach((g) => g.dispose());
    setEyes(true);
    const mp = markStrokes.flatMap((st) => strokeParts(st, 0.25, 0.55, res(14)));
    setGeo(marks, mp.length ? smoothNormals(seat(fuse(mp), b, -0.03)) : null);
    mp.forEach((g) => g.dispose());

    /* mejillas: un rubor difuminado bajo los ojos, a los lados de la cara, que sigue su curva */
    const eyeBottom = Math.max(-1, ...shape.face.map((st) => st.box.r1));
    if (eyeBottom >= 0 && !cuadrados) {
      const row = Math.min(eyeBottom + 0.85, shape.body.r1 - 1.4);
      const cheeks = [X(shape.body.c0 + 0.65), X(shape.body.c1 - 0.65)].map((cx) => smoothNormals(seat(new THREE.PlaneGeometry(1.2, 0.8, 12, 8).translate(cx, Y(row), 0), b, 0.014)));
      setGeo(blush, fuse(cheeks, ["position", "normal", "uv"]));
      cheeks.forEach((g) => g.dispose());
    } else setGeo(blush, null);

    /* signos que flotan: con gorro, el hueco sobre la cabeza es suyo y suben hasta quedar por encima del pompón */
    const lift = hatOn ? (shape.glyphBottom + 2) * S : 0;
    const gp = shape.glyphs.flatMap((st) => strokeParts(st, 0.42 * S, 0.45, res(12), lift));
    const rp = shape.glyphs.flatMap((st) => strokeParts(st, 0.62 * S, 0.3, res(12), lift));
    setGeo(glyphs, gp.length ? seat(fuse(gp), b, 0.18, 1.4) : null);
    setGeo(rims, rp.length ? seat(fuse(rp), b, 0.05, 1.27) : null);
    gp.forEach((g) => g.dispose());
    rp.forEach((g) => g.dispose());

    local.makeEmpty();
    [bodyMesh, limbs, armMeshL, armMeshR, band, cone, pompom].forEach(include);
  };

  /* --- gorro de Navidad: ribete de felpa, cono de terciopelo que se dobla y pompón esponjoso --- */
  const buildHat = (hs: HatShape | null) => {
    hat.visible = !!hs;
    band.visible = !!hs;
    if (!hs) return;
    const b = body;
    const pivotY = Y(hs.brimRow);
    hat.position.set(0, pivotY, 0);
    const noise = makeNoise3(29);
    const top = b.by + b.hy;
    // El ribete rodea la cabeza (no se mece con el cono): un tubo grueso con bultos de felpa y dos tonos de blanco.
    const ax = b.hx - 0.1;
    const az = b.hz - 0.08;
    const bandGeo = new THREE.TubeGeometry(roundedRectPath(ax, az, Math.min(ax, az) * 0.78, top + 0.18, 96), res(112), 0.38, res(14), true);
    displace(bandGeo, (x, y, z) => 0.075 * fbm3(noise, x * 2.4, y * 2.4, z * 2.4) + 0.022 * Math.sin(x * 6.3 + z * 4.1));
    paint(bandGeo, (p) => mix(0xe2ded4, 0xfaf9f5, clamp01(0.7 + fbm3(noise, p.x * 2.4 + 7, p.y * 2.4, p.z * 2.4) * 1.1)));
    setGeo(band, bandGeo);

    // El cono sigue las filas rojas del sprite (centro y ancho de cada sección; la punta va al pompón), pero arranca con
    // la huella entera de la cabeza y se afina poco a poco: la copa queda llena sobre el ribete, sin canal entre ambos.
    const knots: Knot[] = [];
    const w0 = ax - 0.12;
    const d0 = az - 0.06;
    knots.push({ p: new THREE.Vector3(0, top + 0.2, 0), w: w0, d: d0, n: 3.4 });
    const rows = hs.rows.length;
    hs.rows.forEach((r, i) => {
      let x = (X(r.c0) + X(r.c1)) / 2;
      let y = Y(r.r);
      let w = ((r.c1 - r.c0 + 1) * S) / 2;
      if (i === rows - 1 && hs.pompom) {
        x = (x + X(hs.pompom.c)) / 2;
        y = (y + Y(hs.pompom.r)) / 2 + 0.05;
        w *= 0.75;
      }
      w *= 0.95;
      const d = Math.min(az - 0.12, 0.3 + 0.4 * w);
      const h = (i + 1) / rows;
      const f = smooth(0, 1, h);
      knots.push({
        p: new THREE.Vector3(lerp(0, x, Math.pow(h, 0.7)), y, 0),
        w: lerp(w0 * 0.97, w, f),
        d: lerp(d0 * 0.95, d, f),
        n: lerp(3.2, 2, h),
      });
    });
    if (hs.pompom) knots.push({ p: new THREE.Vector3(X(hs.pompom.c) - 0.05, Y(hs.pompom.r) + 0.03, 0), w: 0.05, d: 0.05, n: 2 });
    const coneGeo = sweptCone(knots, res(56), res(48), noise, hs.red).translate(0, -pivotY, 0);
    setGeo(cone, coneGeo);

    if (hs.pompom) {
      const pg = new THREE.IcosahedronGeometry(0.7, Math.max(3, Math.round(6 * hi)));
      displace(pg, (x, y, z) => 0.09 * fbm3(noise, x * 4.2 + 3, y * 4.2, z * 4.2) + 0.03 * fbm3(noise, x * 11, y * 11, z * 11));
      paint(pg, (p) => mix(0xe2ded4, 0xfaf9f5, clamp01(0.65 + fbm3(noise, p.x * 4.2 + 3, p.y * 4.2, p.z * 4.2) * 1.6)));
      pg.translate(X(hs.pompom.c), Y(hs.pompom.r) - pivotY, 0);
      setGeo(pompom, pg);
    } else setGeo(pompom, null);
  };

  ensureBody(analyzeClawd(init.cells));
  buildHat(analyzeHat(init.hat));
  rebuild(init.frame, init.cells);
  if (ctx.portada) armarGafas(body);
  let reia = false;

  /* --- animación: giro hacia el puntero, respiración, brazos, gorro y parpadeo --- */
  let pxn = 0;
  let yaw = BASE_YAW;
  let blinkAt = 3;
  let blinkUntil = 0;
  const box = new THREE.Box3();

  return {
    group,
    setFrame: rebuild,
    setPointer(nx) {
      pxn = Math.max(-1, Math.min(1, nx));
      if (still) group.rotation.y = BASE_YAW + pxn * 0.3;
    },
    bounds() {
      group.updateMatrixWorld(true);
      return box.copy(local).applyMatrix4(group.matrixWorld);
    },
    update(t, dt) {
      const k = 1 - Math.pow(0.001, dt);
      yaw += (BASE_YAW + pxn * 0.4 - yaw) * k;
      group.rotation.y = yaw;
      // Respira: la espalda sube y baja un poco, con los pies quietos sobre el asiento.
      const breath = Math.sin(t * 1.9);
      group.scale.set(1 + breath * 0.005, 1 + breath * 0.016, 1 + breath * 0.005);
      group.rotation.z = Math.sin(t * 0.9) * 0.006;
      hat.rotation.z = Math.sin(t * 1.1) * 0.03 + breath * 0.008;
      const tk = ctx.portada ? ctx.portada.teclea.k : 1;
      if (ctx.portada) {
        // Frente al teclado los brazos van hacia delante; al girarse vuelven a los lados.
        armL.rotation.y = 1.2 * tk;
        armR.rotation.y = -1.2 * tk;
      }
      if (mode === "typing") {
        armL.rotation.z = Math.sin(t * 9.5) * 0.11 * tk + Math.sin(t * 1.9) * 0.05 * (1 - tk);
        armR.rotation.z = Math.sin(t * 9.5 + 2.6) * 0.11 * tk - Math.sin(t * 1.9) * 0.05 * (1 - tk);
      } else if (mode === "wave") {
        armL.rotation.z = Math.sin(t * 5) * 0.2;
        armR.rotation.z = -Math.sin(t * 5 + 1.1) * 0.2;
      } else {
        armL.rotation.z = 0;
        armR.rotation.z = 0;
      }
      if (ctx.portada) {
        const { gafas: g, risa: r } = ctx.portada;
        // Las gafas caen desde arriba y se asientan con un rebote.
        const u = clamp01(g.k);
        const cae = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
        gafas.visible = u > 0.01;
        gafas.position.set(0, (1 - cae) * 2.6, (1 - u) * 1.5);
        gafas.rotation.x = (1 - cae) * 0.7;
        gafas.scale.setScalar(0.35 + 0.65 * Math.min(1, u * 1.6));
        if (r.on !== reia) {
          reia = r.on;
          setEyes(!blinkUntil);
        }
        if (r.on) {
          group.rotation.z += Math.sin(t * 17) * 0.028;
          armL.rotation.z = -0.55 + Math.sin(t * 17) * 0.22;
          armR.rotation.z = 0.55 - Math.sin(t * 17 + 0.6) * 0.22;
        }
      }
      // Parpadeo: la cúpula del ojo se cierra un instante y su reflejo se apaga.
      if (t > blinkAt && !blinkUntil) {
        blinkUntil = t + 0.13;
        blinkAt = t + 2.6 + Math.random() * 3;
        setEyes(false);
      } else if (blinkUntil && t > blinkUntil) {
        blinkUntil = 0;
        setEyes(true);
      }
    },
    night(k) {
      bodyMat.emissiveIntensity = (ctx.portada ? 0.15 : 0.2) * k;
      if (cristal && brilloMat) {
        cristal.color.setHex(mix(0x14181f, 0x9fd0ff, k));
        cristal.opacity = lerp(0.88, 0.16, k);
        brilloMat.opacity = lerp(0.2, 0.3, k);
      }
      glyphMat.color.lerpColors(GLYPH_DAY, GLYPH_NIGHT, k);
      rimMat.color.lerpColors(RIM_DAY, RIM_NIGHT, k);
    },
  };
}

/* ---------------------------------------------------------------- silla */

export function buildChair(ctx: Ctx): void {
  const { kit, scene } = ctx;
  const g = new THREE.Group();
  g.position.set(CHAIR.x, 0, CHAIR.z);
  g.rotation.y = -0.35;
  scene.add(g);
  const LEATHER = 0x34312d;
  const MESH = 0x3a3935;
  const BLACK = 0x1f1e1c;
  const THREAD = 0xd97757;

  // Asiento: bandeja de metal y tres cojines mullidos de cuero; ribete naranja en el borde delantero.
  kit.box(7.6, 0.28, 5.9, "metal", BLACK, 0, 3.52, 0.1, g, { bevel: 0.1 });
  [-2.0, 0.1, 2.2].forEach((z, i) => {
    kit.box(8.0, 0.74, 1.98, "leather", i === 1 ? shade(LEATHER, 1.06) : LEATHER, 0, 4.03, z, g, { bevel: 0.34, seg: 5 });
  });
  kit.box(7.4, 0.08, 0.08, "fabric", 0xd97757, 0, 4.12, 3.2, g, { bevel: 0.035 });

  // Respaldo: tres segmentos (el del centro, lumbar, sobresale), inclinado hacia atrás y sobre una columna de metal. Los dos de
  // abajo son de malla transpirable; el cabecero, de cuero como el asiento.
  const back = new THREE.Group();
  back.position.set(0, 4.6, -3.35);
  back.rotation.x = -0.1;
  g.add(back);
  [1.2, 3.65, 6.1].forEach((y, i) => {
    const color = i === 2 ? LEATHER : i === 1 ? shade(MESH, 1.07) : MESH;
    kit.box(i === 2 ? 7.2 : 7.6, 2.3, 0.75, i === 2 ? "leather" : "mesh", color, 0, y, i === 1 ? 0.12 : 0, back, { bevel: 0.34, seg: 5 });
  });
  kit.box(6.2, 0.09, 0.07, "fabric", 0xd97757, 0, 6.72, 0.4, back, { bevel: 0.03 });
  kit.box(0.5, 7.4, 0.3, "metal", BLACK, 0, 3.6, -0.55, back, { bevel: 0.12 });
  for (const sx of [-1, 1]) kit.box(0.5, 1.6, 0.6, "metal", BLACK, sx * 2.6, -0.1, -0.2, back, { bevel: 0.12 });

  // Reposabrazos: poste, almohadilla y soporte al asiento (justo bajo los brazos de Clawd).
  for (const sx of [-1, 1]) {
    kit.box(0.5, 0.34, 1.1, "metal", BLACK, sx * 4.12, 3.7, 0.2, g, { bevel: 0.12 });
    kit.box(0.42, 1.9, 0.5, "metal", BLACK, sx * 4.34, 4.7, 0.2, g, { bevel: 0.14 });
    kit.box(0.86, 0.3, 3.3, "plastic", 0x2b2926, sx * 4.34, 5.9, 0.3, g, { bevel: 0.14 });
    kit.box(0.62, 0.07, 2.9, "leather", LEATHER, sx * 4.34, 6.08, 0.3, g, { bevel: 0.034 });
  }

  // Costura a la vista con hilo naranja: puntadas sueltas a un dedo del canto de cada cojín y del cabecero (todas en una malla).
  const stitches: THREE.Matrix4[] = [];
  const seam = (corners: readonly THREE.Vector3[], normal: THREE.Vector3, frame: THREE.Matrix4) => {
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % corners.length] ?? a;
      const run = b.clone().sub(a);
      const n = Math.max(1, Math.round(run.length() / 0.25));
      const dir = run.clone().normalize();
      const basis = new THREE.Matrix4().makeBasis(dir, normal, new THREE.Vector3().crossVectors(dir, normal));
      for (let i = 0; i < n; i++) stitches.push(frame.clone().multiply(basis.clone().setPosition(a.clone().addScaledVector(run, (i + 0.5) / n).addScaledVector(normal, 0.004))));
    });
  };
  const up = new THREE.Vector3(0, 1, 0);
  const none = new THREE.Matrix4();
  for (const z of [-2.0, 0.1, 2.2]) {
    const [x0, z0, z1] = [3.55, z - 0.54, z + 0.54];
    seam([new THREE.Vector3(-x0, 4.4, z0), new THREE.Vector3(x0, 4.4, z0), new THREE.Vector3(x0, 4.4, z1), new THREE.Vector3(-x0, 4.4, z1)], up, none);
  }
  back.updateMatrix();
  seam(
    [new THREE.Vector3(-3.15, 5.38, 0.375), new THREE.Vector3(-3.15, 6.82, 0.375), new THREE.Vector3(3.15, 6.82, 0.375), new THREE.Vector3(3.15, 5.38, 0.375)],
    new THREE.Vector3(0, 0, 1),
    back.matrix,
  );
  const sewn = kit.instanced(kit.own(new THREE.BoxGeometry(0.15, 0.024, 0.035)), kit.mat("fabric", THREAD), stitches.length, false, false, g);
  stitches.forEach((m, i) => sewn.setMatrixAt(i, m));
  sewn.instanceMatrix.needsUpdate = true;

  // Pistón de gas (camisa, vástago cromado, fuelle y cubo de la base).
  kit.put(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 24), "matte", BLACK, 0, 2.9, 0, g);
  kit.put(new THREE.CylinderGeometry(0.24, 0.24, 1.3, 20), "chrome", 0xdad6cc, 0, 2.05, 0, g);
  kit.put(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 24), "matte", BLACK, 0, 1.3, 0, g);
  for (const dy of [-0.3, 0, 0.3]) kit.put(new THREE.TorusGeometry(0.52, 0.05, 8, 28).rotateX(Math.PI / 2), "matte", 0x2b2926, 0, 1.3 + dy, 0, g);
  kit.put(new THREE.CylinderGeometry(0.72, 0.8, 0.45, 24), "metal", 0x2b2926, 0, 1.0, 0, g);

  // Base de cinco brazos con ruedas giratorias.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    kit.box(3.6, 0.38, 0.62, "plastic", 0x2b2926, cx * 1.95, 1.05, cz * 1.95, g, { ry: -a, bevel: 0.16 });
    kit.box(0.42, 0.5, 0.42, "metal", 0x4a4742, cx * 3.5, 0.86, cz * 3.5, g, { bevel: 0.12 });
    kit.put(new THREE.CylinderGeometry(0.3, 0.3, 0.28, 20).rotateX(Math.PI / 2), "matte", 0x151412, cx * 3.5, 0.82, cz * 3.5, g, { ry: -a });
    kit.put(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 10).rotateX(Math.PI / 2), "chrome", 0xcfccc5, cx * 3.5, 0.82, cz * 3.5, g, { ry: -a });
  }
  kit.blob(CHAIR.x, 0.5, CHAIR.z, 4.6, 4.6, 1.1);
}

/* ------------------------------------------------------------------ gato */

function letterTexture(ch: string): THREE.CanvasTexture {
  const s = 64;
  const cv = document.createElement("canvas");
  cv.width = s;
  cv.height = s;
  const g = cv.getContext("2d");
  if (g) {
    g.font = "800 48px ui-rounded, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 7;
    g.strokeStyle = "rgba(40, 52, 80, 0.75)";
    g.strokeText(ch, s / 2, s / 2 + 2);
    g.fillStyle = "#ffffff";
    g.fillText(ch, s / 2, s / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Aritmética de tuplas para armar el gato (sin `Vector3` temporales). */
type V3 = [number, number, number];
const vadd = (a: Vec3, b: Vec3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a: Vec3, b: Vec3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a: Vec3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a: Vec3, b: Vec3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vnorm = (a: Vec3): V3 => vmul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const vlerp = (a: Vec3, b: Vec3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const vec = (a: Vec3) => new THREE.Vector3(a[0], a[1], a[2]);

/** Base de una pieza alargada: su eje largo (r) a lo largo de `dir`, con «arriba» lo más vertical posible. */
function along(dir: Vec3): Frame {
  const r = vnorm(dir);
  const f = vnorm(vcross(r, Math.abs(r[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return { r, u: vcross(f, r), f };
}

/**
 * Oreja de gato: una concha fina y triangular, abierta por la base (que se hunde en el cráneo). Por detrás, convexa y
 * atigrada; por delante, cóncava, con el interior rosa suave que se aclara hacia el borde (el pelo claro de la oreja). Eje
 * largo en +y, la cara de dentro mira a +z.
 */
function earShell(w: number, h: number, back: number, cup: number, rows: number, cols: number, outer: number, inner: number, rim: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const push = (x: number, y: number, z: number, rgb: number) => {
    pos.push(x, y, z);
    c.setHex(rgb);
    col.push(c.r, c.g, c.b);
  };
  for (const face of [0, 1]) {
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      // Medio ancho: se afina hasta una punta apenas redondeada.
      const hw = w * Math.pow(1 - t, 0.85) * (1 + 0.3 * t * (1 - t));
      for (let j = 0; j <= cols; j++) {
        const u = -1 + (2 * j) / cols;
        const bulge = Math.sqrt(Math.max(0, 1 - u * u)) * (hw / w);
        const z = face === 0 ? -back * bulge : -cup * bulge;
        const rgb = face === 0 ? outer : mix(inner, rim, smooth(0.45, 0.95, Math.abs(u)) * 0.85 + smooth(0.6, 1, t) * 0.15);
        push(u * hw, t * h, z, rgb);
      }
    }
  }
  const row = cols + 1;
  const half = (rows + 1) * row;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * row + j;
      const b = a + row;
      // Detrás mira a −z; delante, a +z.
      idx.push(a, a + 1, b + 1, a, b + 1, b);
      idx.push(half + a, half + b + 1, half + a + 1, half + a, half + b, half + b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pelo en capas («shells»): cada pieza del gato se repite `layers` veces (instancias de la misma malla, así que respira o se
 * mece con ella), cada copia un poco más hinchada a lo largo de la normal. En cada capa solo queda la sección de los pelos que
 * llegan a esa altura: celdas de ruido en la posición de reposo de la pieza (`aRest`, la misma en todas las capas), que se
 * apilan en hebras cada vez más finas, cada una en un punto al azar de su celda (sin cuadrícula a la vista). Las puntas, apenas
 * más claras. Cuando una hebra ocupa menos de un píxel (de lejos) las hebras adelgazan hasta desaparecer: el pelo solo se ve
 * de cerca, y de lejos queda el terciopelo del material base (sin el centelleo de miles de hebras subpíxel). Sin
 * alpha-to-coverage a propósito: su alfa parcial llega al lienzo y el navegador lo compone como un brillo blanco. No proyectan
 * sombra.
 */
function furMaterial(layers: number, length: number, density: number, sheen: THREE.Color): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 0.5, sheenColor: sheen });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRest;\nvarying float vFur;\nvarying vec3 vFurP;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFur = float(gl_InstanceID + 1) / ${(layers + 1).toFixed(1)};
        vFurP = aRest * ${density.toFixed(2)};
        transformed += normalize(objectNormal) * vFur * ${length.toFixed(3)};`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vFur;
        varying vec3 vFurP;
        float furHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`,
      )
      .replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
        vec3 furCell = floor(vFurP);
        vec3 furAt = 0.25 + 0.5 * vec3(furHash(furCell + 1.7), furHash(furCell + 5.3), furHash(furCell + 9.1));
        float furTall = 0.45 + 0.55 * furHash(furCell);
        float furFade = 1.0 - smoothstep(0.5, 1.0, length(fwidth(vFurP)));
        float furR = 0.5 * (1.0 - vFur / furTall) * furFade;
        if (length(fract(vFurP) - furAt) > furR) discard;
        diffuseColor.rgb *= mix(1.0, 1.06, vFur);`,
      );
  };
  material.customProgramCacheKey = () => `fur${layers}`;
  return material;
}

/**
 * Pelo en relieve sin UV: el color (`map`), el relieve (`bumpMap`) y la rugosidad (`roughnessMap`) del material se leen en
 * triplanar desde la posición de reposo de cada vértice (`aRest`) y su normal, así que la textura no tiene costuras, no
 * resbala cuando la cola se mece y las hebras siguen el cuerpo: a lo largo del lomo arriba y en los flancos, hacia abajo en
 * la cara y el anca. El relieve sale de las derivadas en pantalla de esa altura mezclada.
 */
function triplanarFur(material: THREE.MeshPhysicalMaterial, scale: number): void {
  const bumpPars = THREE.ShaderChunk.bumpmap_pars_fragment.replace(
    /vec2 dHdxy_fwd\(\) \{[\s\S]*?return vec2\( dBx, dBy \);\s*\}/,
    `vec2 dHdxy_fwd() {
      float H = bumpScale * furTri( bumpMap ).x;
      return vec2( dFdx( H ), dFdy( H ) );
    }`,
  );
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRest;\nvarying vec3 vFurP;\nvarying vec3 vFurN;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvFurP = aRest * ${scale.toFixed(3)};\nvFurN = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFurP;
        varying vec3 vFurN;
        vec4 furTri( sampler2D t ) {
          vec3 w = pow( abs( normalize( vFurN ) ), vec3( 4.0 ) );
          w /= w.x + w.y + w.z + 1e-5;
          return texture2D( t, vFurP.zy ) * w.x + texture2D( t, vFurP.zx ) * w.y + texture2D( t, vFurP.yx ) * w.z;
        }`,
      )
      .replace("#include <bumpmap_pars_fragment>", bumpPars)
      .replace("#include <map_fragment>", "#ifdef USE_MAP\n\tdiffuseColor *= furTri( map );\n#endif")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n\troughnessFactor *= furTri( roughnessMap ).g;\n#endif");
  };
  material.customProgramCacheKey = () => "cat-fur";
}

/**
 * El gato dormido, en esfinge con la cabeza gacha y girada hacia la cámara: una sola piel continua. Su cuerpo es un campo
 * de distancias (`sdf.ts`) de elipsoides y conos redondeados fundidos con suavidad —pecho hondo, costillas, riñones (lo más
 * alto del lomo, que se arquea), cadera y omóplatos; el cuello y la cabeza con mofletes anchos, caña de la nariz, almohadillas
 * de los bigotes y barbilla; las patas, que nacen de dentro de los hombros y de las caderas: las delanteras recogidas con
 * las manos juntas bajo la barbilla y las traseras dobladas en Z contra el costado (muslo, pierna hacia el corvejón y pie
 * hacia delante); y el arranque de la cola al final del espinazo—, cortado por el suelo con un chaflán: lo que se apoya
 * queda aplanado sobre la alfombra, sin flotar. El atigrado (rayas que bajan por los flancos, la raya del lomo, la «M» de
 * la frente, las líneas de los mofletes; panza, babero, hocico y manos crema) va en los vértices, según la anatomía; el
 * pelo fino, en una textura procedural (color, relieve y rugosidad mate) leída en triplanar, y en alta, además, en capas.
 * Orejas de concha con el interior rosa suave, nariz, ojos cerrados, boca y bigotes se asientan sobre la superficie. La cola
 * sale del espinazo, baja al suelo y rodea el costado hasta las manos, sin atravesar nada. Respira (el cuerpo entero escala
 * desde el suelo, así que nada se despega), mueve la punta de la cola y suelta zetas.
 */
export function buildCat(ctx: Ctx): Part {
  const { kit, scene, quality } = ctx;
  const cat = new THREE.Group();
  // La alfombra queda a ~0,473 bajo el gato: ese es el y = 0 de su grupo (el plano en que se apoya).
  cat.position.set(CAT.x, 0.473, CAT.z);
  cat.rotation.y = CAT.yaw;
  scene.add(cat);
  /** Lo que respira: escala con el pivote en el suelo. */
  const body = new THREE.Group();
  cat.add(body);
  const CREAM = 0xefe4cf;
  const TABBY = 0xcc9663;
  const STRIPE = 0x8d5f39;
  const DORSAL = 0x7c5233;
  const DARK = 0x3b302a;
  const PINK = 0xe7a39c;
  const NOSE = 0xd98c86;
  const WHISKER = 0xf6f1e7;
  const hi = quality === "alta" ? 0.9 : quality === "media" ? 0.56 : 0.42;
  const res = (n: number) => Math.max(6, Math.round(n * hi));
  const noise = makeNoise3(53);

  /* --- la cabeza: girada hacia la cámara, gacha sobre las manos y un poco ladeada --- */
  const HC: Vec3 = [-1.47, 0.74, 0.3];
  /** Escala de la cabeza (todos sus desplazamientos y radios). */
  const HS = 1.12;
  const fwd = vnorm([-0.6, -0.22, 0.77]);
  const right0 = vnorm(vcross([0, 1, 0], fwd));
  const up0 = vcross(fwd, right0);
  const ROLL = 0.12;
  const right = vadd(vmul(right0, Math.cos(ROLL)), vmul(up0, Math.sin(ROLL)));
  const up = vsub(vmul(up0, Math.cos(ROLL)), vmul(right0, Math.sin(ROLL)));
  const headFrame: Frame = { r: right, u: up, f: fwd };
  /** Un punto en el marco de la cabeza (derecha, arriba, delante). */
  const at = (hx: number, hy: number, hz: number): V3 => vadd(HC, vadd(vmul(right, hx * HS), vadd(vmul(up, hy * HS), vmul(fwd, hz * HS))));
  const hr = (r: Vec3): V3 => vmul(r, HS);

  /* --- el cuerpo: primitivas fundidas, en orden --- */
  const shapes: Shape[] = [];
  const E = (c: Vec3, r: Vec3, k: number, tag: string, frame?: Frame) => shapes.push(ellipsoid(c, r, k, tag, frame));
  const C = (a: Vec3, b: Vec3, r1: number, r2: number, k: number, tag: string) => shapes.push(roundCone(a, b, r1, r2, k, tag));
  E([-0.8, 0.62, 0], [0.56, 0.6, 0.62], 0, "torso");
  E([-0.15, 0.66, 0], [0.72, 0.66, 0.76], 0.3, "torso");
  E([0.45, 0.72, 0], [0.56, 0.64, 0.74], 0.3, "torso");
  E([0.9, 0.6, 0], [0.5, 0.56, 0.72], 0.3, "torso");
  for (const s of [-1, 1]) E([-0.74, 1.02, s * 0.28], [0.28, 0.2, 0.17], 0.22, "torso");
  for (const s of [-1, 1]) {
    const hip: Vec3 = [0.85, 0.7, s * 0.45];
    const knee: Vec3 = [0.28, 0.3, s * 0.7];
    const hock: Vec3 = [1.0, 0.12, s * 0.78];
    const toes: Vec3 = [0.34, 0.085, s * 0.9];
    E(vlerp(hip, knee, 0.5), [0.52, 0.36, 0.28], 0.28, "thigh", along(vsub(knee, hip)));
    C(knee, hock, 0.19, 0.12, 0.16, "leg");
    C(hock, vadd(toes, [0.1, 0.005, 0]), 0.115, 0.1, 0.1, "foot");
    E(toes, [0.17, 0.085, 0.12], 0.08, "foot");
  }
  const arms: [Vec3, Vec3, Vec3][] = [
    [[-0.86, 0.16, 0.42], [-1.45, 0.11, 0.36], [-1.6, 0.09, 0.33]],
    [[-0.86, 0.16, -0.4], [-1.43, 0.11, -0.04], [-1.58, 0.09, 0.03]],
  ];
  for (const [elbow, wrist, paw] of arms) {
    E([elbow[0], 0.38, elbow[2] * 0.95], [0.3, 0.34, 0.2], 0.24, "arm");
    C(elbow, wrist, 0.15, 0.115, 0.14, "arm");
    E(paw, [0.17, 0.09, 0.13], 0.08, "hand", along(vsub(paw, elbow)));
  }
  C([-0.9, 0.9, 0.03], at(0, -0.02, -0.3), 0.42, 0.36, 0.24, "neck");
  E(at(0, 0.02, -0.04), hr([0.5, 0.43, 0.47]), 0.22, "head", headFrame);
  for (const s of [-1, 1]) E(at(s * 0.24, -0.13, 0.1), hr([0.27, 0.23, 0.26]), 0.16, "head", headFrame);
  E(at(0, -0.04, 0.32), hr([0.14, 0.12, 0.15]), 0.14, "muzzle", headFrame);
  for (const s of [-1, 1]) E(at(s * 0.1, -0.17, 0.4), hr([0.12, 0.1, 0.1]), 0.07, "muzzle", headFrame);
  E(at(0, -0.29, 0.3), hr([0.1, 0.07, 0.09]), 0.07, "muzzle", headFrame);
  C([1.22, 0.72, -0.05], [1.56, 0.32, -0.16], 0.16, 0.145, 0.14, "tail");

  const H = quality === "alta" ? 0.035 : quality === "media" ? 0.05 : 0.07;
  const FLOOR = -0.004;
  const fld = field(shapes, { floor: FLOOR, floorK: 0.12, pad: 3 * H });
  const box = [Infinity, FLOOR - 2 * H, Infinity, -Infinity, -Infinity, -Infinity];
  for (const s of shapes) {
    box[0] = Math.min(box[0] ?? 0, s.box[0] - s.k - H);
    box[2] = Math.min(box[2] ?? 0, s.box[2] - s.k - H);
    box[3] = Math.max(box[3] ?? 0, s.box[3] + s.k + H);
    box[4] = Math.max(box[4] ?? 0, s.box[4] + s.k + H);
    box[5] = Math.max(box[5] ?? 0, s.box[5] + s.k + H);
  }
  const poly = polygonize(fld, [box[0] ?? 0, box[1] ?? 0, box[2] ?? 0, box[3] ?? 0, box[4] ?? 0, box[5] ?? 0], H);
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute("position", new THREE.BufferAttribute(poly.position, 3));
  bodyGeo.setAttribute("normal", new THREE.BufferAttribute(poly.normal, 3));
  bodyGeo.setIndex(new THREE.BufferAttribute(poly.index, 1));

  /* --- el atigrado, según la anatomía --- */
  const group = (tags: readonly string[]) => shapes.filter((s) => tags.includes(s.tag));
  const HEAD = group(["head", "muzzle"]);
  const REST = group(["torso", "neck", "thigh", "leg", "foot", "arm", "hand", "tail"]);
  const dmin = (list: readonly Shape[], x: number, y: number, z: number) => {
    let d = Infinity;
    for (const s of list) {
      // Lo que está más lejos que su caja no puede estar más cerca que lo ya visto.
      const b = s.box;
      const ox = Math.max(b[0] - x, 0, x - b[3]);
      const oy = Math.max(b[1] - y, 0, y - b[4]);
      const oz = Math.max(b[2] - z, 0, z - b[5]);
      if (ox * ox + oy * oy + oz * oz >= d * d && d < Infinity) continue;
      d = Math.min(d, s.d(x, y, z));
    }
    return d;
  };
  const bodyCoat = (x: number, y: number, z: number) => {
    const warp = fbm3(noise, x * 1.3, y * 1.3, z * 1.3);
    // Lo alto es atigrado; la panza, el babero del pecho y las manos y los pies, crema.
    const bib = smooth(-0.95, -1.4, x) * smooth(0.95, 0.55, y);
    const tab = smooth(0.24, 0.56, y + 0.08 * warp - 0.12 * Math.max(0, Math.abs(z) - 0.62)) * (1 - bib);
    // Rayas «caballa» que bajan por los flancos (algo inclinadas hacia atrás), y la raya oscura del lomo.
    const phase = x * 10 + (y - 0.9) * 2.2 + warp * 2;
    // La raya del lomo, de la cruz a la cola; las rayas de los flancos nacen de ella.
    const dorsal = Math.exp(-((z / 0.2) ** 2)) * smooth(0.95, 1.22, y) * smooth(-1.15, -0.85, x);
    const stripe = smooth(0.3, 0.9, Math.sin(phase)) * smooth(0.42, 0.78, y + 0.06 * warp) * (1 - 0.6 * dorsal);
    let c = mix(CREAM, TABBY, tab);
    c = mix(c, STRIPE, stripe * tab * 0.78);
    return mix(c, DORSAL, dorsal * 0.85);
  };
  const headCoat = (x: number, y: number, z: number) => {
    const p: Vec3 = [x - HC[0], y - HC[1], z - HC[2]];
    const hx = vdot(p, right) / HS;
    const hy = vdot(p, up) / HS;
    const hz = vdot(p, fwd) / HS;
    const ax = Math.abs(hx);
    // Cara clara: hocico, barbilla y garganta; un halo claro alrededor de los ojos.
    const muzzle = smooth(0.13, 0.3, hz) * smooth(0.02, -0.12, hy);
    const jaw = smooth(-0.15, -0.3, hy);
    const eyes = Math.exp(-(((ax - 0.19) / 0.11) ** 2 + ((hy - 0.07) / 0.07) ** 2)) * smooth(0.2, 0.36, hz);
    let c = mix(TABBY, CREAM, Math.max(muzzle, jaw, eyes * 0.45));
    // La «M» de la frente: tres rayas que se abren hacia los ojos y siguen por la coronilla hasta la nuca.
    let m = 0;
    for (const c0 of [-0.12, 0, 0.12]) m = Math.max(m, Math.exp(-(((hx - c0 * (1 + 1.4 * Math.max(0, 0.3 - hy))) / 0.03) ** 2)));
    m *= smooth(0.12, 0.2, hy) * smooth(-0.5, -0.25, hz) * (1 - muzzle);
    // Las líneas de los mofletes, del rabillo del ojo hacia atrás.
    const cheekY = 0.04 - 0.35 * Math.max(0, 0.3 - hz);
    const cheek = Math.exp(-(((hy - cheekY) / 0.028) ** 2)) * smooth(0.22, 0.32, ax) * smooth(0.36, 0.22, hz) * smooth(-0.2, 0.02, hz);
    const cheek2 = Math.exp(-(((hy - cheekY + 0.11) / 0.024) ** 2)) * smooth(0.28, 0.38, ax) * smooth(0.25, 0.12, hz) * smooth(-0.15, 0.02, hz);
    c = mix(c, STRIPE, Math.max(m, cheek, cheek2 * 0.8) * 0.8);
    return c;
  };
  paint(bodyGeo, (p) => {
    const dh = dmin(HEAD, p.x, p.y, p.z);
    const db = dmin(REST, p.x, p.y, p.z);
    const w = smooth(0.07, -0.07, dh - db);
    const b = bodyCoat(p.x, p.y, p.z);
    return w < 0.01 ? b : mix(b, headCoat(p.x, p.y, p.z), w);
  });

  /* --- materiales: pelo mate con su velo claro (sheen) y, en alta, hebras en relieve y en capas --- */
  const sheen = new THREE.Color(0xfff3e2);
  const furTex = kit.relief ? furMaps() : null;
  if (furTex) for (const t of new Set([furTex.map, furTex.bump, furTex.rough])) if (t) kit.own(t);
  let coat: THREE.Material;
  if (kit.pbr) {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.5,
      sheenColor: sheen,
      map: furTex?.map ?? null,
      bumpMap: furTex?.bump ?? null,
      bumpScale: furTex?.bumpScale ?? 1,
      roughnessMap: furTex?.rough ?? null,
    });
    if (furTex) triplanarFur(m, 1 / 0.55);
    coat = kit.own(m);
  } else coat = kit.own(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }));
  const LAYERS = kit.relief ? 4 : 0;
  const shellMat = LAYERS > 0 ? kit.own(furMaterial(LAYERS, 0.045, 30, sheen)) : null;
  const rest = (geo: THREE.BufferGeometry, from?: Float32Array) =>
    geo.setAttribute("aRest", new THREE.BufferAttribute(from ?? Float32Array.from(geo.getAttribute("position").array as ArrayLike<number>), 3));
  rest(bodyGeo);
  kit.mesh(bodyGeo, coat, 0, 0, 0, body);
  if (shellMat) kit.instanced(bodyGeo, shellMat, LAYERS, false, true, body);

  /** El punto de la piel más cercano a `p` y su normal. */
  const snap = (p: Vec3): { p: V3; n: V3 } => {
    const q = fld.project([p[0], p[1], p[2]], 6);
    const g = fld.grad(q[0] ?? 0, q[1] ?? 0, q[2] ?? 0, [0, 0, 0]);
    return { p: [q[0] ?? 0, q[1] ?? 0, q[2] ?? 0], n: vnorm([g[0] ?? 0, g[1] ?? 1, g[2] ?? 0]) };
  };
  /** Un trazo sobre la piel: los puntos (en el marco de la cabeza) se llevan a la superficie y se asoman un poco. */
  const stroke = (pts: readonly Vec3[], lift: number, r: number, rgb: number) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([a, b, c]) => {
        const s = snap(at(a, b, c));
        return vec(vadd(s.p, vmul(s.n, lift)));
      }),
    );
    return paint(taperTube(curve, res(18), 5, r, r, (u) => r * (0.45 + 0.55 * Math.sin(Math.PI * u))), () => rgb);
  };

  /* --- la cara: ojos cerrados, nariz, boca y bigotes --- */
  const face: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = (i / 6) * 2 - 1;
      // Un arco hacia abajo (párpado cerrado y relajado), con el rabillo de fuera un pelín más alto.
      pts.push([s * (0.19 + t * 0.085), 0.07 - 0.028 * (1 - t * t) + 0.018 * t, 0.42]);
    }
    face.push(stroke(pts, 0.004, 0.015, DARK));
  }
  {
    const s = snap(at(0, -0.06, 0.6));
    const nose = new THREE.SphereGeometry(1, 16, 12);
    const np = nose.getAttribute("position");
    // Triángulo invertido de esquinas redondas: ancho arriba, en punta abajo.
    for (let i = 0; i < np.count; i++) np.setX(i, np.getX(i) * (0.55 + 0.45 * smooth(-1, 0.8, np.getY(i))));
    nose.scale(0.072, 0.048, 0.045);
    const nf = s.n;
    const nr = vnorm(vsub(right, vmul(nf, vdot(right, nf))));
    const nu = vcross(nf, nr);
    nose.applyMatrix4(new THREE.Matrix4().makeBasis(vec(nr), vec(nu), vec(nf)).setPosition(vec(vadd(s.p, vmul(nf, -0.012)))));
    face.push(paint(nose, () => NOSE));
  }
  // Boca: la raya bajo la nariz y dos arcos (una «ω» pequeña).
  face.push(stroke([[0, -0.1, 0.5], [0, -0.13, 0.5], [0, -0.155, 0.48]], 0.002, 0.008, DARK));
  for (const s of [-1, 1]) face.push(stroke([[0, -0.155, 0.48], [s * 0.035, -0.175, 0.47], [s * 0.075, -0.16, 0.45]], 0.002, 0.008, DARK));
  // Bigotes: cuatro por lado, finos y curvados, desde las almohadillas hacia fuera y abajo.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const root = snap(at(s * 0.14, -0.12 - i * 0.03, 0.44));
      const curve = new THREE.QuadraticBezierCurve3(
        vec(root.p),
        vec(at(s * (0.5 + i * 0.03), -0.1 - i * 0.03, 0.46 - i * 0.02)),
        vec(at(s * (0.86 + i * 0.04), -0.16 - i * 0.06, 0.26 - i * 0.04)),
      );
      face.push(paint(taperTube(curve, 10, 4, 0.008, 0.002), () => WHISKER));
    }
  }
  const featMat = kit.own(kit.pbr ? new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0 }) : new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }));
  kit.mesh(fuse(face, ["position", "normal", "color"]), featMat, 0, 0, 0, body, false, true);
  face.forEach((g) => g.dispose());

  /* --- orejas: hundidas en el cráneo, abiertas hacia fuera y un poco atrás --- */
  const ears: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const base = snap(at(s * 0.27, 0.36, -0.04));
    const eu = vnorm(vadd(vadd(vmul(up, Math.cos(0.42)), vmul(right, s * Math.sin(0.42))), vmul(fwd, -0.15)));
    const ef = vnorm(vsub(vadd(fwd, vmul(right, s * 0.2)), vmul(eu, vdot(fwd, eu))));
    const er = vcross(eu, ef);
    const ear = earShell(0.24, 0.5, 0.1, 0.05, res(10), res(10), TABBY, mix(PINK, CREAM, 0.3), CREAM);
    ear.applyMatrix4(new THREE.Matrix4().makeBasis(vec(er), vec(eu), vec(ef)).setPosition(vec(vsub(base.p, vmul(eu, 0.05)))));
    ears.push(ear);
  }
  const earGeo = fuse(ears, ["position", "normal", "color"]);
  ears.forEach((g) => g.dispose());
  rest(earGeo);
  kit.mesh(earGeo, coat, 0, 0, 0, body);

  /* --- cola: sale del espinazo, baja al suelo y rodea el costado hasta las manos, sin atravesar el cuerpo --- */
  const R0 = 0.15;
  const R1 = 0.105;
  const tailPts: Vec3[] = [
    [1.26, 0.62, -0.08],
    [1.64, 0.3, -0.12],
    [1.86, 0.15, 0.3],
    [1.74, 0.14, 0.86],
    [1.3, 0.13, 1.2],
    [0.68, 0.125, 1.32],
    [0.06, 0.12, 1.3],
    [-0.44, 0.11, 1.14],
  ];
  // Cada punto que ya va por fuera se aparta de la piel lo justo (su radio y un respiro) y se apoya en el suelo.
  const g = [0, 0, 0];
  const tail = tailPts.map((p, i) => {
    if (i < 2) return vec(p);
    const r = lerp(R0, R1, i / (tailPts.length - 1));
    const q: V3 = [p[0], r, p[2]];
    for (let it = 0; it < 8; it++) {
      const d = fld.at(q[0], q[1], q[2]);
      if (d >= r + 0.012) break;
      fld.grad(q[0], q[1], q[2], g);
      const n = vnorm([g[0] ?? 0, 0, g[2] ?? 0]);
      q[0] += n[0] * (r + 0.012 - d);
      q[2] += n[2] * (r + 0.012 - d);
    }
    return vec(q);
  });
  const curve = new THREE.CatmullRomCurve3(tail, false, "centripetal");
  const TS = res(72);
  const TR = res(14);
  const tailGeo = taperTube(curve, TS, TR, R0, R1, (u) => lerp(R0, R1, u) * (u > 0.92 ? Math.sqrt(Math.max(0, 1 - ((u - 0.92) / 0.08) ** 2)) : 1));
  const length = curve.getLength();
  const tc = new Float32Array(tailGeo.getAttribute("position").count * 3);
  const tcol = new THREE.Color();
  for (let i = 0; i <= TS; i++) {
    const u = i / TS;
    const band = smooth(0.5, 0.85, Math.sin(u * length * 6.5)) * smooth(0.12, 0.28, u);
    tcol.setHex(u > 0.88 ? STRIPE : mix(TABBY, STRIPE, band * 0.8));
    for (let j = 0; j <= TR; j++) {
      const k = (i * (TR + 1) + j) * 3;
      tc[k] = tcol.r;
      tc[k + 1] = tcol.g;
      tc[k + 2] = tcol.b;
    }
  }
  tailGeo.setAttribute("color", new THREE.BufferAttribute(tc, 3));
  smoothNormals(tailGeo);
  const tailPos = tailGeo.getAttribute("position") as THREE.BufferAttribute;
  const tailBase = Float32Array.from(tailPos.array as ArrayLike<number>);
  rest(tailGeo, tailBase);
  kit.mesh(tailGeo, coat, 0, 0, 0, body);
  if (shellMat) kit.instanced(tailGeo, shellMat, LAYERS, false, true, body);
  const placeTail = (t: number) => {
    // Solo la punta se mueve, sobre el suelo: un vaivén lento que crece hacia el extremo.
    for (let i = 0; i <= TS; i++) {
      const u = i / TS;
      const sway = Math.sin(t * 1.4 - u * 4.4) * 0.06 * smooth(0.55, 1, u);
      for (let j = 0; j <= TR; j++) {
        const v = i * (TR + 1) + j;
        tailPos.setX(v, (tailBase[v * 3] ?? 0) + sway);
      }
    }
    tailPos.needsUpdate = true;
  };
  placeTail(0.6);
  // Sombra de contacto bajo el cuerpo (centrada un poco hacia el lado de la cola).
  const blobAt = vec([0, 0, 0.25]).applyAxisAngle(new THREE.Vector3(0, 1, 0), cat.rotation.y).add(cat.position);
  kit.blob(blobAt.x, cat.position.y - 0.013, blobAt.z, 2.5, 1.7, 1.1, cat.rotation.y);

  /* --- las zetas del sueño suben, crecen, se mecen y se desvanecen --- */
  const zs = ["z", "Z", "z"].map((ch, i) => {
    const material = kit.own(new THREE.SpriteMaterial({ map: kit.own(letterTexture(ch)), transparent: true, depthWrite: false, opacity: 0, fog: false }));
    const sprite = new THREE.Sprite(material);
    scene.add(sprite);
    return { sprite, material, offset: i / 3 };
  });
  cat.updateMatrixWorld(true);
  const headWorld = vec(HC).applyMatrix4(cat.matrixWorld);
  const placeZ = (t: number) => {
    zs.forEach((z, i) => {
      const p = (t * 0.24 + z.offset) % 1;
      z.sprite.position.set(headWorld.x + 0.5 + p * 1.9 + Math.sin(p * 7 + i) * 0.22, headWorld.y + 1.4 + p * 3.2, headWorld.z + Math.sin(p * 6 + i * 2) * 0.3);
      const s = 0.7 + p * 1.2 - i * 0.12;
      z.sprite.scale.set(s, s, 1);
      z.material.opacity = Math.sin(p * Math.PI) * 0.92;
    });
  };
  placeZ(0.6);

  return {
    update(t) {
      // Respira: el pecho se hincha hacia arriba y a los lados; la escala parte del suelo, así que nada se despega.
      const breath = Math.sin(t * 1.7);
      body.scale.set(1 - breath * 0.004, 1 + breath * 0.022, 1 + breath * 0.012);
      placeTail(t);
      placeZ(t);
    },
    night(k) {
      zs.forEach((z) => z.material.color.setHex(mix(0xffffff, 0xc9d6ff, lerp(0, 1, k))));
    },
  };
}
