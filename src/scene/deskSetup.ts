/**
 * El escritorio de Clawd: una mesa ancha de madera con canto biselado y marco de acero, puesto de dos pantallas (el monitor
 * principal centrado sobre su brazo articulado, con post-its y un patito encima, y a la izquierda, con aire entre ambas, la
 * pantalla vertical en su propio brazo), teclado con teclas individuales y luz RGB sobre una alfombrilla ancha con el ratón,
 * taza con plato y vapor, cables, altavoz, lámpara de brazo con foco real, una planta que se mece y, en el extremo derecho,
 * la torre del PC (en `pcTower.ts`). Las posiciones salen de `layout.ts`.
 *
 * Todo lo fijo se acumula con `kit.box` / `kit.put` (una malla por rol de material); lo que brilla o se mueve (pantallas,
 * LED, vapor, hojas) son mallas aparte. Las pantallas son texturas de canvas a doble resolución con material sin
 * tone mapping: el código `const eidan` se lee nítido y el cristal por encima aporta un reflejo del entorno.
 */
import * as THREE from "three";
import type { Cell, Ctx, Part } from "@/scene/ctx";
import { KEEP, cableGeometry, clamp01, displace, fbm3, fuse, helixAround, hueTexture, lerp, makeNoise3, mix, paint, radialTexture, roundedBox, roundedRectPath, sculpt, shade, smooth, smoothNormals, type Kind } from "@/scene/kit";
import { ellipsoid, field, polygonize, roundCone, type Frame, type Shape } from "@/scene/sdf";
import { DESK, MONITOR, SIDE_SCREEN, TOWER } from "@/scene/layout";
import { buildTower } from "@/scene/pcTower";
import { MONITOR_TOTAL, SCREEN_DESIGN, paintMonitor, paintTablet } from "@/scene/screens";
import type { HotspotId } from "@/scene/world";

export type DeskPart = Part & {
  /** Las mallas de las pantallas: de su posición en el mundo salen las zonas pulsables. */
  screens: Record<HotspotId, THREE.Mesh>;
  hover: (id: HotspotId | null) => void;
};

const TOP = DESK.top; // altura de la tapa de la mesa
/** Aluminio cepillado (columnas y brazos). */
const ALU = 0xc4c2bd;
const CREAM = 0xe9e4d7;
const ORANGE = 0xd97757;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildDesk(ctx: Ctx, opts: { clawd: readonly Cell[] }): DeskPart {
  const { kit, scene, lighting, quality, still } = ctx;
  const updaters: ((t: number, dt: number) => void)[] = [];
  const nightHooks: ((k: number) => void)[] = [];
  const luces = ctx.portada?.luces;
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  /** Barra entre dos puntos (brazos, tirantes): caja con bisel orientada de `a` a `b`. */
  const bar = (a: THREE.Vector3, b: THREE.Vector3, w: number, kind: Kind, rgb: number, h = w) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.normalize()));
    kit.box(w, h, len, kind, rgb, mid.x, mid.y, mid.z, undefined, { rx: e.x, ry: e.y, rz: e.z, bevel: Math.min(0.06, w * 0.25) });
  };
  const cyl = (r1: number, r2: number, h: number, kind: Kind, rgb: number, x: number, y: number, z: number, parent?: THREE.Object3D, seg = 16) =>
    kit.put(new THREE.CylinderGeometry(r1, r2, h, seg), kind, rgb, x, y, z, parent);
  const yUp = V(0, 1, 0);
  /** Varilla (cilindro) de `a` a `b`. */
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, kind: Kind, rgb: number, seg = 12) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(yUp, dir.normalize()));
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    kit.put(g, kind, rgb, mid.x, mid.y, mid.z, undefined, { rx: e.x, ry: e.y, rz: e.z });
    g.dispose();
  };
  /** Articulación: un tambor a lo largo de `axis` y, a cada lado, arandela y tornillo de cabeza hexagonal. */
  const joint = (p: THREE.Vector3, axis: THREE.Vector3, r: number, len: number, kind: Kind, rgb: number) => {
    const ax = axis.clone().normalize();
    const at = (k: number) => p.clone().addScaledVector(ax, k);
    rod(at(-len / 2), at(len / 2), r, kind, rgb, 20);
    for (const sg of [-1, 1]) {
      rod(at((sg * len) / 2), at(sg * (len / 2 + 0.025)), r * 0.66, "chrome", 0xc9c6bf, 18);
      rod(at(sg * (len / 2 + 0.025)), at(sg * (len / 2 + 0.085)), r * 0.42, "chrome", 0xb1aea7, 6);
    }
  };
  /** Muelle de tensión de `a` a `b`: hélice de alambre con un tramo recto (el gancho) en cada punta; en baja, una varilla. */
  const spring = (a: THREE.Vector3, b: THREE.Vector3, r: number, wire: number, turns: number) => {
    if (quality === "baja") {
      rod(a, b, r * 0.8, "chrome", 0xd8d5ce, 8);
      return;
    }
    const pts = helixAround(new THREE.LineCurve3(a, b), r, turns, 0.09, 0.91, Math.round(turns * (quality === "alta" ? 12 : 7)));
    const g = cableGeometry(new THREE.CatmullRomCurve3(pts), wire, pts.length * 2, quality === "alta" ? 6 : 4);
    kit.put(g, "chrome", 0xd8d5ce, 0, 0, 0);
    g.dispose();
  };
  /** Cable trenzado por unos puntos (la trenza va en las UV, en unidades del mundo). */
  const cable = (pts: THREE.Vector3[], r: number, rgb = 0x1c1c1e, seg = 64) => {
    const g = cableGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), r, seg, 8);
    kit.put(g, "braid", rgb, 0, 0, 0);
    g.dispose();
  };

  /** Base de la lámpara: detrás, entre el monitor y la torre (el brazo se tiende hacia el puesto). */
  const LAMP = { x: 5.0, z: -3.6 };

  /* ---------------------------------------------------------------- mesa */
  // Tapa de roble en listones con barniz satinado (veta, poros y rugosidad en sus mapas); el marco, acero con pintura en
  // polvo negra: dieléctrica y satinada, con su piel de naranja en alta.
  const WOOD = 0xd49c5c;
  const FRAME = 0x262624;
  const DW = DESK.x1 - DESK.x0;
  const DD = DESK.z1 - DESK.z0;
  const DX = (DESK.x0 + DESK.x1) / 2;
  const DZ = (DESK.z0 + DESK.z1) / 2;
  kit.box(DW, 0.8, DD, "deskwood", WOOD, DX, TOP - 0.4, DZ, undefined, { bevel: 0.16 });
  // Marco: patas en las esquinas, travesaños bajo la tapa (uno más en el centro: la mesa es larga) y abajo, por detrás y a
  // los lados; cada travesaño, atornillado a su pata (cabezas hexagonales).
  const lx = DW / 2 - 0.8;
  const lz = DD / 2 - 0.8;
  for (const z of [-lz, lz]) kit.box(2 * lx + 0.8, 0.42, 0.45, "powder", FRAME, DX, TOP - 1.01, DZ + z, undefined, { bevel: 0.07 });
  for (const x of [-lx, 0, lx]) kit.box(0.45, 0.42, 2 * lz, "powder", FRAME, DX + x, TOP - 1.01, DZ, undefined, { bevel: 0.07 });
  const hex = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 6).rotateX(Math.PI / 2);
  for (const x of [-lx, lx]) {
    for (const z of [-lz, lz]) {
      kit.box(0.72, TOP - 1.38, 0.72, "powder", FRAME, DX + x, (TOP - 1.38) / 2 + 0.35, DZ + z, undefined, { bevel: 0.1 });
      kit.box(1.15, 0.14, 1.15, "rubber", 0x151412, DX + x, 0.42, DZ + z, undefined, { bevel: 0.04 });
      for (const dx of [-0.2, 0.2]) kit.put(hex, "chrome", 0x8f8c86, DX + x + dx, TOP - 1.01, DZ + z + Math.sign(z) * 0.25);
    }
  }
  hex.dispose();
  kit.box(2 * lx, 0.36, 0.3, "powder", FRAME, DX, 3.1, DZ - lz, undefined, { bevel: 0.06 });
  for (const x of [-lx, lx]) kit.box(0.3, 0.36, 2 * lz, "powder", FRAME, DX + x, 3.1, DZ, undefined, { bevel: 0.06 });
  kit.blob(DX, 0.36, DZ, DW * 0.58, DD * 0.72, 0.9);

  /* --- bandeja de cables bajo el canto trasero: cesta de alambre colgada de la tapa (los cables bajan a ella) --- */
  const TRAY = { x0: DESK.x0 + 2.4, x1: DESK.x1 - 1.3, z: DESK.z0 + 1.45, y: TOP - 1.95, w: 1.2, h: 0.6 };
  {
    const len = TRAY.x1 - TRAY.x0;
    const cx = (TRAY.x0 + TRAY.x1) / 2;
    const lon = new THREE.CylinderGeometry(0.022, 0.022, len, 6).rotateZ(Math.PI / 2);
    for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) kit.put(lon, "powder", FRAME, cx, TRAY.y, TRAY.z + f * TRAY.w);
    for (const side of [-1, 1]) for (const f of [0.5, 1]) kit.put(lon, "powder", FRAME, cx, TRAY.y + f * TRAY.h, TRAY.z + (side * TRAY.w) / 2);
    const ribs = Math.round(len / 0.8);
    const across = new THREE.CylinderGeometry(0.02, 0.02, TRAY.w, 6).rotateX(Math.PI / 2);
    const up = new THREE.CylinderGeometry(0.02, 0.02, TRAY.h, 6);
    for (let i = 0; i <= ribs; i++) {
      const x = TRAY.x0 + (i * len) / ribs;
      kit.put(across, "powder", FRAME, x, TRAY.y, TRAY.z);
      for (const side of [-1, 1]) kit.put(up, "powder", FRAME, x, TRAY.y + TRAY.h / 2, TRAY.z + (side * TRAY.w) / 2);
    }
    // Colgadores atornillados bajo la tapa, por el lado delantero de la cesta (detrás va el travesaño).
    const hang = TOP - 0.8 - (TRAY.y + TRAY.h);
    for (const x of [TRAY.x0 + 0.3, cx, TRAY.x1 - 0.3]) kit.box(0.1, hang, 0.4, "powder", FRAME, x, TRAY.y + TRAY.h + hang / 2, TRAY.z + TRAY.w / 2 - 0.15, undefined, { bevel: 0.03 });
    [lon, across, up].forEach((g) => g.dispose());
  }

  /* ------------------------------------------------------------ pantallas */
  const screens = {} as Record<HotspotId, THREE.Mesh>;
  const screenMats = {} as Record<HotspotId, THREE.MeshBasicMaterial>;
  const resScale = quality === "alta" ? 2 : quality === "media" ? 1.5 : 1;
  const canvases = {} as Record<HotspotId, HTMLCanvasElement>;
  const textures = {} as Record<HotspotId, THREE.CanvasTexture>;
  // Cristal antirreflejo: un velo casi transparente, algo rugoso y con una capa de barniz fina, que devuelve el cielo borroso
  // (el mate de un monitor de verdad, no un espejo). En baja, nada.
  const antiGlare = kit.pbr
    ? kit.own(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, transparent: true, opacity: 0.09, depthWrite: false }))
    : null;
  const makeScreen = (id: HotspotId, w: number, h: number, x: number, y: number, z: number, parent?: THREE.Object3D) => {
    const d = SCREEN_DESIGN[id];
    const cv = document.createElement("canvas");
    cv.width = Math.round(d.w * resScale);
    cv.height = Math.round(d.h * resScale);
    const g = cv.getContext("2d");
    if (g) {
      if (id === "monitor") paintMonitor(g, cv.width, cv.height, Infinity, true);
      else paintTablet(g, cv.width, cv.height, opts.clawd, Boolean(ctx.portada));
    }
    const tex = kit.own(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = quality === "alta" ? 8 : 4;
    const material = kit.own(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    // Donde se ve la pantalla queda un 1 en el stencil: el halo (`bloom.ts`) no se suma encima y el código sigue nítido.
    material.stencilWrite = true;
    material.stencilRef = 1;
    material.stencilFunc = THREE.AlwaysStencilFunc;
    material.stencilZPass = THREE.ReplaceStencilOp;
    const mesh = kit.mesh(new THREE.PlaneGeometry(w, h), material, x, y, z, parent, false, false);
    canvases[id] = cv;
    textures[id] = tex;
    screens[id] = mesh;
    screenMats[id] = material;
    if (antiGlare) {
      const pane = kit.mesh(new THREE.PlaneGeometry(w, h), antiGlare, x, y, z + 0.012, parent, false, false);
      pane.renderOrder = 2;
    }
    return mesh;
  };

  /* --- monitor principal (centrado frente al teclado) con brazo articulado sujeto al borde trasero --- */
  const MON = MONITOR;
  const SW = 9.7;
  const SH = SW / (SCREEN_DESIGN.monitor.w / SCREEN_DESIGN.monitor.h);
  // Marcos ultrafinos: 0,08 arriba y a los lados, una barbilla de 0,2 abajo (logo y LED). La carcasa trasera es más fina
  // arriba y abulta abajo, donde van la electrónica y la placa VESA.
  const BW = SW + 0.16;
  const BH = SH + 0.28;
  const monY = MON.y + SH / 2 + 0.08 - BH / 2;
  const monTop = monY + BH / 2;
  kit.box(BW, BH, 0.5, "plastic", 0x1b1a19, MON.x, monY, MON.z, undefined, { bevel: 0.07 });
  kit.box(BW - 0.4, BH - 0.5, 0.36, "plastic", 0x262523, MON.x, monY - 0.1, MON.z - 0.3, undefined, { bevel: 0.16 });
  kit.box(BW * 0.6, BH * 0.55, 0.42, "plastic", 0x2b2926, MON.x, monY - 0.45, MON.z - 0.52, undefined, { bevel: 0.2 });
  // Borde negro del panel alrededor de la imagen (la zona que no se ilumina).
  kit.box(SW + 0.06, 0.03, 0.05, "plastic", 0x0c0c0c, MON.x, MON.y + SH / 2 + 0.015, MON.z + 0.262, undefined, { bevel: 0.01 });
  kit.box(SW + 0.06, 0.03, 0.05, "plastic", 0x0c0c0c, MON.x, MON.y - SH / 2 - 0.015, MON.z + 0.262, undefined, { bevel: 0.01 });
  kit.box(0.03, SH + 0.06, 0.05, "plastic", 0x0c0c0c, MON.x - SW / 2 - 0.015, MON.y, MON.z + 0.262, undefined, { bevel: 0.01 });
  kit.box(0.03, SH + 0.06, 0.05, "plastic", 0x0c0c0c, MON.x + SW / 2 + 0.015, MON.y, MON.z + 0.262, undefined, { bevel: 0.01 });
  kit.box(0.5, 0.05, 0.03, "matte", ORANGE, MON.x, MON.y - SH / 2 - 0.11, MON.z + 0.255, undefined, { bevel: 0.012 });
  kit.mesh(new THREE.CapsuleGeometry(0.02, 0.06, 3, 8).rotateZ(Math.PI / 2), kit.emit(0x35e07a), MON.x + SW / 2 - 0.4, MON.y - SH / 2 - 0.11, MON.z + 0.255, undefined, false, false);
  makeScreen("monitor", SW, SH, MON.x, MON.y, MON.z + 0.262);
  /** Mordaza al canto trasero de la mesa: placa arriba, lomo por detrás y tornillo por debajo. */
  const clampAt = (x: number, w: number) => {
    const z = DESK.z0 + 0.5;
    kit.box(w, 0.2, 1.3, "powder", FRAME, x, TOP + 0.1, z, undefined, { bevel: 0.05 });
    kit.box(w, 1.3, 0.28, "powder", FRAME, x, TOP - 0.45, DESK.z0 - 0.14, undefined, { bevel: 0.06 });
    kit.box(w, 0.18, 1.1, "powder", FRAME, x, TOP - 1.0, z - 0.1, undefined, { bevel: 0.05 });
    cyl(0.07, 0.07, 0.5, "chrome", 0xbfbcb5, x, TOP - 1.3, z, undefined, 12);
    // Pomo del tornillo (goma) y su pie de apriete.
    cyl(0.2, 0.2, 0.12, "rubber", 0x1c1b1a, x, TOP - 1.6, z, undefined, 18);
    cyl(0.17, 0.17, 0.05, "rubber", 0x1c1b1a, x, TOP - 0.87, z, undefined, 18);
    kit.blob(x, TOP, z, w * 0.7, 0.9, 0.5);
    return z;
  };
  {
    // Columna de aluminio cepillado con su collarín, brazo de dos tramos (el de abajo con su muelle de gas) y la cabeza VESA
    // atornillada a la espalda del monitor.
    const z = clampAt(MON.x, 1.5);
    cyl(0.19, 0.19, 2.7, "metal", ALU, MON.x, TOP + 0.2 + 1.35, z, undefined, 24);
    cyl(0.26, 0.26, 0.3, "powder", FRAME, MON.x, TOP + 2.55, z, undefined, 24);
    const shoulder = V(MON.x, TOP + 2.9, z);
    const elbow = V(MON.x + 1.5, MON.y - 1.6, z + 0.25);
    const head = V(MON.x + 0.25, MON.y - 0.45, MON.z - 0.78);
    joint(shoulder, V(1, 0, 0), 0.2, 0.46, "powder", FRAME);
    for (const sx of [-0.13, 0.13]) rod(shoulder.clone().add(V(sx, 0, 0)), elbow.clone().add(V(sx, 0, 0)), 0.07, "powder", FRAME, 10);
    rod(shoulder.clone().add(V(0, -0.05, 0.16)), shoulder.clone().lerp(elbow, 0.72).add(V(0, -0.1, 0.16)), 0.06, "chrome", 0xd1cec7, 12);
    joint(elbow, V(0, 1, 0), 0.2, 0.42, "powder", FRAME);
    bar(elbow, head, 0.3, "matte", FRAME);
    joint(head, V(1, 0, 0), 0.17, 0.42, "powder", FRAME);
    kit.box(1.2, 1.2, 0.1, "powder", FRAME, MON.x, MON.y - 0.4, MON.z - 0.72, undefined, { bevel: 0.03 });
    for (const [bx, by] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]] as const) cyl(0.05, 0.05, 0.05, "chrome", 0xb1aea7, MON.x + bx, MON.y - 0.4 + by, MON.z - 0.79, undefined, 6);
  }

  /* --- post-its en el borde superior (con su giro y un poco de curva) --- */
  const notes: [number, number, number, number, number][] = [
    [MON.x + BW / 2 - 1.15, monTop - 0.5, 0xffd966, 0.14, 1],
    [MON.x + BW / 2 - 2.3, monTop - 0.38, 0xff9bb0, -0.09, 0.9],
    [MON.x + BW / 2 - 1.65, monTop - 1.45, 0x9de0b0, 0.07, 0.86],
  ];
  /** Hoja de post-it: un plano con la esquina de abajo a la derecha despegada y curvada hacia fuera. */
  const noteGeo = (size: number, curl: number) => {
    const g = new THREE.PlaneGeometry(size, size, 8, 8);
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / size + 0.5;
      const v = pos.getY(i) / size + 0.5;
      const k = Math.max(0, u - v - 0.3) / 0.7;
      pos.setZ(i, curl * k * k);
    }
    g.computeVertexNormals();
    return g;
  };
  notes.forEach(([nx, ny, rgb, tilt, s], i) => {
    const z = MON.z + 0.3 + i * 0.012;
    const sheet = noteGeo(s, 0.14 + i * 0.03);
    kit.put(sheet, "paper", rgb, nx, ny, z, undefined, { rz: tilt, rx: -0.05 });
    sheet.dispose();
    // Línea de pegamento más oscura arriba y dos renglones escritos.
    kit.box(s, 0.12, 0.006, "paper", shade(rgb, 0.9), nx, ny + s * 0.44, z + 0.004, undefined, { bevel: 0.002, rz: tilt, rx: -0.05 });
    kit.box(s * 0.62, 0.05, 0.006, "matte", 0x4a4640, nx - s * 0.04, ny + 0.05, z + 0.008, undefined, { bevel: 0.002, rz: tilt });
    kit.box(s * 0.46, 0.05, 0.006, "matte", 0x4a4640, nx - s * 0.12, ny - 0.14, z + 0.008, undefined, { bevel: 0.002, rz: tilt });
  });

  /* --- la portada nueva: un pato de goma de verdad, de una sola piel (pecho, cola respingona, cachetes y alas en relieve) --- */
  if (ctx.portada) {
    const duck = new THREE.Group();
    duck.position.set(MON.x + 1.5, monTop, MON.z - 0.05);
    duck.rotation.y = 0.3;
    duck.scale.setScalar(1.08);
    scene.add(duck);
    const H = quality === "alta" ? 0.045 : 0.065;
    const noise = makeNoise3(71);
    /** Base girada `a` en X (cabeceo) y `b` en Z (ladeo). */
    const giro = (a: number, b = 0): Frame => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, b));
      const e = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(q).toArray() as [number, number, number];
      return { r: e(1, 0, 0), u: e(0, 1, 0), f: e(0, 0, 1) };
    };
    const piel = (formas: Shape[], h: number, suelo?: number) => {
      const f = field(formas, suelo === undefined ? { pad: 3 * h } : { floor: suelo, floorK: 0.1, pad: 3 * h });
      const caja = new THREE.Box3();
      for (const s of formas) {
        const m = s.k + h * 2;
        caja.expandByPoint(new THREE.Vector3(s.box[0] - m, s.box[1] - m, s.box[2] - m));
        caja.expandByPoint(new THREE.Vector3(s.box[3] + m, s.box[4] + m, s.box[5] + m));
      }
      const p = polygonize(f, [caja.min.x, caja.min.y, caja.min.z, caja.max.x, caja.max.y, caja.max.z], h);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(p.position, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(p.normal, 3));
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      return g;
    };
    const cuerpo: Shape[] = [
      ellipsoid([0, 0.56, -0.08], [0.78, 0.56, 0.88], 0, "cuerpo"),
      ellipsoid([0, 0.62, 0.36], [0.62, 0.52, 0.5], 0.3, "pecho"),
      roundCone([0, 0.68, -0.66], [0, 1.16, -1.1], 0.27, 0.06, 0.32, "cola"),
      roundCone([0, 0.95, 0.3], [0, 1.3, 0.34], 0.37, 0.36, 0.2, "cuello"),
      ellipsoid([0, 1.58, 0.38], [0.54, 0.5, 0.52], 0.1, "cabeza"),
      ellipsoid([0.27, 1.45, 0.66], [0.2, 0.17, 0.16], 0.16, "cachete"),
      ellipsoid([-0.27, 1.45, 0.66], [0.2, 0.17, 0.16], 0.16, "cachete"),
      roundCone([0, 2.04, 0.38], [0.02, 2.22, 0.24], 0.075, 0.025, 0.09, "copete"),
      roundCone([0.05, 2.03, 0.33], [0.1, 2.15, 0.16], 0.06, 0.02, 0.07, "copete"),
    ];
    for (const s of [-1, 1]) {
      cuerpo.push(ellipsoid([s * 0.74, 0.7, -0.08], [0.15, 0.3, 0.5], 0.05, "ala", giro(0.32, s * 0.16)));
      // Tres plumas que se abren hacia atrás.
      for (let i = 0; i < 3; i++) cuerpo.push(roundCone([s * 0.77, 0.82 - i * 0.16, -0.3], [s * (0.78 - i * 0.02), 0.88 - i * 0.18, -0.76 + i * 0.09], 0.12, 0.05, 0.06, "ala"));
    }
    const AMARILLO = 0xffc91f;
    const partes: THREE.BufferGeometry[] = [];
    // El tinte del vinilo: más claro donde mira al cielo, más dorado abajo y en los pliegues.
    partes.push(paint(piel(cuerpo, H, -0.002), (p, n) => {
      const pliegue = Math.exp(-(((p.y - 1.13) / 0.1) ** 2)) * 0.5 + (1 - smooth(0, 0.3, p.y)) * 0.55;
      const claro = mix(AMARILLO, 0xffe27d, clamp01(0.15 + 0.75 * Math.max(0, n.y)) * 0.65);
      return shade(mix(claro, 0xf09a12, clamp01(pliegue + Math.max(0, -n.y) * 0.4)), 0.97 + noise(p.x * 3, p.y * 3, p.z * 3) * 0.06);
    }));
    // Pico: ancho, con la punta levantada y la sonrisa entre las dos mitades.
    const NARANJA = 0xff7a1f;
    partes.push(paint(piel([ellipsoid([0, 1.5, 0.94], [0.31, 0.1, 0.27], 0, "pico", giro(-0.12)), ellipsoid([0, 1.545, 1.13], [0.25, 0.065, 0.16], 0.1, "pico", giro(-0.4)), ellipsoid([0, 1.6, 0.88], [0.12, 0.09, 0.16], 0.1, "pico")], H * 0.7), (p, n) => mix(shade(NARANJA, 0.86), 0xff9a45, clamp01(0.35 + n.y * 0.6))));
    partes.push(paint(piel([ellipsoid([0, 1.385, 0.92], [0.24, 0.075, 0.24], 0, "pico", giro(-0.16)), ellipsoid([0, 1.4, 1.06], [0.18, 0.05, 0.12], 0.08, "pico", giro(-0.3))], H * 0.7), () => shade(NARANJA, 0.82)));
    for (const s of [-1, 1]) {
      partes.push(paint(new THREE.SphereGeometry(1, 10, 8).scale(0.018, 0.012, 0.034).translate(s * 0.075, 1.683, 0.95), () => 0x8a3a0c));
      // Ojos: óvalos negros de laca, con su reflejo grande y el pequeño.
      const mira = new THREE.Euler(-0.08, s * 0.46, 0);
      const pon = (g: THREE.BufferGeometry) => g.rotateX(mira.x).rotateY(mira.y).translate(s * 0.252, 1.73, 0.8);
      partes.push(paint(pon(new THREE.SphereGeometry(1, 24, 18).scale(0.102, 0.135, 0.06)), () => 0x120f0d));
      partes.push(paint(pon(new THREE.SphereGeometry(1, 12, 10).scale(0.034, 0.042, 0.016).translate(-0.03, 0.05, 0.05)), () => 0xffffff));
      partes.push(paint(pon(new THREE.SphereGeometry(1, 10, 8).scale(0.015, 0.018, 0.01).translate(0.035, -0.045, 0.052)), () => 0xffffff));
    }
    const vinilo = kit.own(
      kit.pbr
        ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.75, clearcoatRoughness: 0.16, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xfff0b8) })
        : new THREE.MeshLambertMaterial({ vertexColors: true }),
    );
    kit.mesh(fuse(partes, ["position", "normal", "color"]), vinilo, 0, 0, 0, duck).name = "pato";
    partes.forEach((g) => g.dispose());
    if (ctx.xmas) {
      // Bufanda tejida: una vuelta al cuello y dos puntas que cuelgan por delante, con su fleco.
      const ROJO = 0xc3262b;
      const CREMA = 0xf3e6cf;
      const lana: THREE.BufferGeometry[] = [];
      const punto = (g: THREE.BufferGeometry) => displace(g, (x, y, z) => 0.014 * Math.sin(Math.atan2(x, z - 0.32) * 22 + y * 16) + 0.01 * noise(x * 9, y * 9, z * 9));
      const vuelta = new THREE.TorusGeometry(0.45, 0.125, 18, 160).scale(1, 1, 0.92).rotateX(Math.PI / 2 - 0.12).translate(0, 1.13, 0.33);
      lana.push(paint(punto(vuelta), (p) => (Math.sin(Math.atan2(p.x, p.z - 0.33) * 7) > 0.55 ? CREMA : ROJO)));
      for (const [x, largo, gz, gx] of [[0.17, 0.52, 0.16, -0.2], [0.35, 0.38, 0.42, -0.12]] as const) {
        const tira = roundedBox(0.24, largo, 0.085, 0.04, 3).clone().translate(0, -largo / 2, 0);
        const t = paint(punto(tira), (p) => (Math.abs(p.y + largo * 0.72) < 0.045 || Math.abs(p.y + largo * 0.5) < 0.03 ? CREMA : ROJO));
        lana.push(t.rotateX(gx).rotateZ(gz).translate(x, 1.12, 0.79 - x * 0.18));
        for (let i = 0; i < 5; i++) lana.push(paint(new THREE.CylinderGeometry(0.014, 0.01, 0.09, 6).translate(-0.09 + i * 0.045, -largo - 0.03, 0).rotateX(gx).rotateZ(gz).translate(x, 1.12, 0.79 - x * 0.18), () => CREMA));
      }
      kit.mesh(fuse(lana, ["position", "normal", "color"]), kit.own(kit.pbr ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }) : new THREE.MeshLambertMaterial({ vertexColors: true })), 0, 0, 0, duck);
      lana.forEach((g) => g.dispose());
    }
    kit.blob(duck.position.x, monTop - 0.02, duck.position.z, 1.2, 0.9, 0.6);
    // Se mece como en el agua; cada tanto se sacude.
    updaters.push((t) => {
      const c = t % 11;
      const s = c < 0.9 ? Math.sin(c * 28) * Math.sin((c / 0.9) * Math.PI) : 0;
      duck.rotation.z = Math.sin(t * 1.25) * 0.03 + s * 0.05;
      duck.rotation.y = 0.3 + Math.sin(t * 0.55) * 0.06 + s * 0.09;
    });
  }

  /* --- patito de goma sobre el monitor: cuerpo de huevo con la cola respingona, cabeza, pico, ojos con brillo y alas --- */
  if (!ctx.portada) {
    const duck = new THREE.Group();
    duck.position.set(MON.x + 1.5, monTop, MON.z - 0.1);
    duck.rotation.y = 0.2;
    scene.add(duck);
    const YEL = 0xffd24d;
    const BEAK = 0xff8a3d;
    const parts: THREE.BufferGeometry[] = [];
    parts.push(
      paint(
        sculpt(28, 20, (p) => {
          const tail = smooth(-0.3, -1, p.z) * smooth(-0.3, 0.8, p.y);
          let y = p.y * 0.5;
          if (y < -0.3) y = -0.3 + (y + 0.3) * 0.25;
          p.set(p.x * 0.75 * (1 - 0.35 * tail), y + 0.48 + tail * 0.34, p.z * 0.68 - tail * 0.1);
        }),
        () => YEL,
      ),
    );
    parts.push(paint(new THREE.SphereGeometry(0.44, 24, 16).translate(0, 1.36, 0.36), () => YEL));
    // Pico de dos piezas: la línea entre ellas es la sonrisa.
    parts.push(paint(new THREE.SphereGeometry(1, 18, 10).scale(0.27, 0.085, 0.24).translate(0, 1.25, 0.78), () => BEAK));
    parts.push(paint(new THREE.SphereGeometry(1, 16, 8).scale(0.22, 0.06, 0.2).translate(0, 1.16, 0.74), () => shade(BEAK, 0.9)));
    for (const side of [-1, 1]) {
      parts.push(paint(new THREE.SphereGeometry(0.07, 10, 8).translate(side * 0.19, 1.5, 0.72), () => 0x1c1b19));
      parts.push(paint(new THREE.SphereGeometry(0.022, 6, 4).translate(side * 0.19 - 0.02, 1.525, 0.78), () => 0xffffff));
      parts.push(paint(new THREE.SphereGeometry(1, 14, 10).scale(0.11, 0.27, 0.42).rotateZ(side * 0.2).translate(side * 0.7, 0.6, -0.04), () => shade(YEL, 0.93)));
    }
    // Vinilo satinado: brillo suave con una capa fina de barniz y un velo claro en el borde.
    const satin = kit.own(
      kit.pbr
        ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.55, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff3c4) })
        : new THREE.MeshLambertMaterial({ vertexColors: true }),
    );
    kit.mesh(fuse(parts, ["position", "normal", "color"]), satin, 0, 0, 0, duck);
    parts.forEach((g) => g.dispose());
    kit.blob(duck.position.x, monTop - 0.02, duck.position.z, 1.1, 0.9, 0.6);
  }

  /* --- pantalla vertical a la izquierda, girada hacia el puesto, con su propio brazo --- */
  let sideGlowAt = V(SIDE_SCREEN.x + 1, TOP + 2.2, SIDE_SCREEN.z + 2.4);
  /** Espalda de la pantalla vertical (de ahí sale su cable). */
  let sideBack = V(SIDE_SCREEN.x, SIDE_SCREEN.y - 1, SIDE_SCREEN.z - 0.6);
  {
    const S = SIDE_SCREEN;
    const TW = 4.4;
    const TH = TW / (SCREEN_DESIGN.tablet.w / SCREEN_DESIGN.tablet.h);
    const g = new THREE.Group();
    g.position.set(S.x, S.y, S.z);
    g.rotation.set(-0.05, S.yaw, 0);
    scene.add(g);
    kit.box(TW + 0.28, TH + 0.34, 0.28, "plastic", 0x1f1e1c, 0, -0.03, 0, g, { bevel: 0.1 });
    kit.box(TW * 0.78, TH * 0.8, 0.3, "plastic", 0x2b2926, 0, -0.1, -0.27, g, { bevel: 0.14 });
    kit.box(TW + 0.1, 0.05, 0.08, "plastic", 0x111110, 0, TH / 2 + 0.04, 0.17, g, { bevel: 0.02 });
    kit.box(TW + 0.1, 0.05, 0.08, "plastic", 0x111110, 0, -TH / 2 - 0.04, 0.17, g, { bevel: 0.02 });
    kit.box(0.05, TH + 0.1, 0.08, "plastic", 0x111110, -TW / 2 - 0.04, 0, 0.17, g, { bevel: 0.02 });
    kit.box(0.05, TH + 0.1, 0.08, "plastic", 0x111110, TW / 2 + 0.04, 0, 0.17, g, { bevel: 0.02 });
    kit.box(1.0, 1.0, 0.12, "powder", FRAME, 0, -0.1, -0.5, g, { bevel: 0.03 });
    makeScreen("tablet", TW, TH, 0, 0, 0.152, g);
    scene.updateMatrixWorld(true);
    sideGlowAt = g.localToWorld(V(0.4, -1.8, 2.6));
    sideBack = g.localToWorld(V(0.3, -0.75, -0.5));
    const vesa = g.localToWorld(V(0, -0.1, -0.58));
    const px = S.x - 0.4;
    const z = clampAt(px, 1.0);
    cyl(0.17, 0.17, 2.6, "metal", ALU, px, TOP + 0.2 + 1.3, z, undefined, 24);
    cyl(0.23, 0.23, 0.28, "powder", FRAME, px, TOP + 2.45, z, undefined, 24);
    const pole = V(px, TOP + 2.8, z);
    joint(pole, V(0, 1, 0), 0.2, 0.36, "powder", FRAME);
    const mid = pole.clone().lerp(vesa, 0.5).add(V(0, 0.35, 0));
    for (const sy of [-0.09, 0.09]) rod(pole.clone().add(V(0, sy, 0)), mid.clone().add(V(0, sy, 0)), 0.065, "metal", ALU, 12);
    joint(mid, V(0, 1, 0), 0.17, 0.34, "powder", FRAME);
    bar(mid, vesa, 0.26, "powder", FRAME);
  }

  /* --- alfombrilla ancha (teclado y ratón encima), centrada frente al monitor, con el borde cosido --- */
  const MAT = { x: MON.x, z: 2.15, w: 11.8, d: 4.7 };
  kit.box(MAT.w, 0.08, MAT.d, "fabric", 0x34322f, MAT.x, TOP + 0.04, MAT.z, undefined, { bevel: 0.03 });
  kit.put(new THREE.TubeGeometry(roundedRectPath(MAT.w / 2 - 0.06, MAT.d / 2 - 0.06, 0.22, TOP + 0.085, 96), 220, 0.026, 6, true), "fabric", ORANGE, MAT.x, 0, MAT.z);
  kit.blob(MAT.x, TOP, MAT.z, MAT.w * 0.55, MAT.d * 0.6, 0.35);
  /** Cara de arriba de la alfombrilla: lo que va encima se apoya aquí. */
  const KY = TOP + 0.08;

  /* --- teclado: carcasa, 62 teclas y luz entre ellas --- */
  const KB = { x: MAT.x - 1.4, z: 1.9, pitch: 0.42 };
  const ROWS: number[][] = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
    [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1],
  ];
  // Carcasa de aluminio (gris grafito cepillado) y la placa oscura bajo las teclas, por donde sale la luz.
  kit.box(6.9, 0.32, 2.62, "metal", 0x6c6d71, KB.x, KY + 0.16, KB.z, undefined, { bevel: 0.08 });
  kit.box(6.55, 0.03, 2.3, "matte", 0x1d1d1f, KB.x, KY + 0.3, KB.z, undefined, { bevel: 0.01 });
  type Key = { x: number; z: number; w: number; row: number; u: number; col: number };
  const keys: Key[] = [];
  ROWS.forEach((row, r) => {
    let cursor = KB.x - (15 * KB.pitch) / 2;
    row.forEach((u, c) => {
      const w = u * KB.pitch;
      keys.push({ x: cursor + w / 2, z: KB.z - 2 * KB.pitch + r * KB.pitch, w, row: r, u, col: c });
      cursor += w;
    });
  });
  // Teclas esculpidas (perfil tipo Cherry): cada fila con su altura y su inclinación, la cara de arriba más estrecha que la
  // base y con un cuenco cilíndrico. Una geometría por ancho de tecla.
  const ROW_TILT = [0.22, 0.14, 0.07, 0.0, -0.05];
  const ROW_H = [1.12, 1.02, 0.95, 0.97, 1.03];
  const capCache = new Map<number, THREE.BufferGeometry>();
  const keycap = (w: number): THREE.BufferGeometry => {
    const hit = capCache.get(w);
    if (hit) return hit;
    const d = 0.36;
    const h = 0.26;
    const inset = 0.045;
    // En alta, canto redondeado y la cara subdividida para el cuenco; en media basta un chaflán y menos tramos (en un móvil la
    // tecla mide unos pocos píxeles).
    const g = (quality === "alta" ? roundedBox(w, h, d, 0.05, 2, 18) : roundedBox(w, h, d, 0.05, 1, 8)).clone();
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = clamp01((y + h / 2) / h);
      const nx = x * (1 - (inset * t) / (w / 2));
      const nz = z * (1 - (inset * t) / (d / 2));
      const top = smooth(h / 2 - 0.03, h / 2, y);
      const f = Math.min(1, Math.abs(nx) / (w / 2 - inset));
      pos.setXYZ(i, nx, y - 0.026 * (1 - f * f) * top, nz);
    }
    const out = smoothNormals(g);
    capCache.set(w, out);
    return out;
  };
  keys.forEach((k, i) => {
    const rgb = i === 0 || (k.row === 2 && k.col === (ROWS[2]?.length ?? 1) - 1) ? ORANGE : k.u === 1 || k.u === 6.25 ? 0xe9e3d5 : 0xc9c2b1;
    const sy = ROW_H[k.row] ?? 1;
    kit.put(keycap(k.w - 0.07), "plastic", rgb, k.x, KY + 0.44 + (4 - k.row) * 0.02 + (sy - 1) * 0.13, k.z, undefined, { rx: ROW_TILT[k.row] ?? 0, sy });
  });
  capCache.forEach((g) => g.dispose());
  const glowGeo = kit.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const keyGlow = kit.instanced(glowGeo, kit.emit(0xffffff), keys.length, false, false);
  keys.forEach((k, i) => {
    dummy.position.set(k.x, KY + 0.322, k.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(k.w, 1, KB.pitch);
    dummy.updateMatrix();
    keyGlow.setMatrixAt(i, dummy.matrix);
    keyGlow.setColorAt(i, tmpCol.setHex(0xffffff));
  });
  keyGlow.instanceMatrix.needsUpdate = true;
  // Tira de luz continua por los laterales y el canto delantero de la carcasa: un tubo fino con un arcoíris que corre
  // (se mueve el mapa, no los vértices).
  const hueTex = kit.own(hueTexture(0.9, 0.55));
  hueTex.repeat.set(0.9, 1);
  const edgeMat = kit.own(new THREE.MeshBasicMaterial({ map: hueTex, toneMapped: false }));
  {
    const ex = 3.47;
    const zb = KB.z - 1.05;
    const zf = KB.z + 1.32;
    const y = KY + 0.1;
    const path = new THREE.CatmullRomCurve3(
      [V(KB.x - ex, y, zb), V(KB.x - ex, y, zf - 0.3), V(KB.x - ex + 0.06, y, zf - 0.07), V(KB.x - ex + 0.3, y, zf), V(KB.x + ex - 0.3, y, zf), V(KB.x + ex - 0.06, y, zf - 0.07), V(KB.x + ex, y, zf - 0.3), V(KB.x + ex, y, zb)],
      false,
      "centripetal",
    );
    kit.mesh(new THREE.TubeGeometry(path, 120, 0.035, 6, false), edgeMat, 0, 0, 0, undefined, false, false);
  }
  // Resplandor sobre la mesa (se nota de noche).
  const kbGlowMat = kit.own(
    new THREE.MeshBasicMaterial({
      map: kit.own(radialTexture([[0, "rgba(255,255,255,0.9)"], [0.5, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]])),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
  const kbGlow = kit.mesh(new THREE.PlaneGeometry(9.6, 4.4).rotateX(-Math.PI / 2), kbGlowMat, KB.x, KY + 0.02, KB.z, undefined, false, false);
  kbGlow.renderOrder = 1;
  kit.blob(KB.x, KY, KB.z + 0.1, 3.8, 1.7, 0.5);

  const flash = new Float32Array(keys.length);
  let bright = 0.85;
  let lastRgb = -1;
  const white = new THREE.Color(0xffffff);
  const paintKeys = (t: number, dt: number) => {
    for (let i = 0; i < flash.length; i++) flash[i] = Math.max(0, (flash[i] ?? 0) - dt * 4);
    keys.forEach((k, i) => {
      const f = flash[i] ?? 0;
      tmpCol.setHSL((((k.x - (KB.x - 3.15)) / 6.3) * 0.9 + t * 0.22 + k.row * 0.04) % 1, 0.85, 0.52).multiplyScalar(bright);
      tmpCol.lerp(white, f * 0.85);
      keyGlow.setColorAt(i, tmpCol);
    });
    edgeMat.color.setScalar(bright * 1.1);
    hueTex.offset.x = (t * 0.22) % 1;
    if (keyGlow.instanceColor) keyGlow.instanceColor.needsUpdate = true;
    kbGlowMat.color.setHSL((t * 0.22 + 0.1) % 1, 0.8, 0.6);
  };
  paintKeys(1.2, 0);
  updaters.push((t) => {
    if (t - lastRgb < 1 / 15) return;
    paintKeys(t, t - lastRgb > 1 ? 0.07 : t - lastRgb);
    lastRgb = t;
  });
  nightHooks.push((k) => {
    const on = luces?.torre ?? 1;
    bright = lerp(0.85, 1.35, k) * on;
    kbGlowMat.opacity = (0.05 + k * 0.4) * on;
    if (still) paintKeys(1.2, 0);
  });
  const flashKey = () => {
    flash[Math.floor(Math.random() * flash.length)] = 1;
  };

  /* --- ratón inalámbrico sobre la parte derecha de la alfombrilla --- */
  {
    const m = new THREE.Group();
    m.position.set(MAT.x + MAT.w / 2 - 1.55, KY, MAT.z + 0.15);
    m.rotation.y = 0.18;
    scene.add(m);
    // Carcasa de una pieza: base plana, joroba hacia atrás y un poco más estrecha delante (los botones miran a −z).
    const MW = 0.43;
    const MH = 0.36;
    const ML = 0.72;
    const rear = (pz: number) => smooth(-1, 0.45, pz);
    kit.put(
      sculpt(48, 32, (p) => {
        const b = rear(p.z);
        p.set(p.x * MW * (0.88 + 0.12 * b), (p.y < 0 ? p.y * 0.05 : p.y * MH * (0.7 + 0.3 * b)) + 0.02, p.z * ML);
      }),
      "plastic",
      CREAM,
      0,
      0,
      0,
      m,
    );
    const topAt = (x: number, z: number) => {
      const pz = z / ML;
      const b = rear(pz);
      const px = x / (MW * (0.88 + 0.12 * b));
      return Math.sqrt(Math.max(0, 1 - px * px - pz * pz)) * MH * (0.7 + 0.3 * b) + 0.02;
    };
    // Las juntas de los botones siguen la curva de la carcasa; la rueda es de goma y el logo, naranja.
    const seam = Array.from({ length: 9 }, (_, i) => -0.12 - i * 0.07).map((z) => V(0, topAt(0, z) - 0.004, z));
    kit.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 16, 0.012, 5, false), "matte", 0x4a4640, 0, 0, 0, m);
    const cross = Array.from({ length: 11 }, (_, i) => -0.36 + i * 0.072).map((x) => V(x, topAt(x, -0.12) - 0.004, -0.12));
    kit.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cross), 20, 0.01, 5, false), "matte", 0x4a4640, 0, 0, 0, m);
    kit.put(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 20).rotateZ(Math.PI / 2), "rubber", 0x2b2926, 0, topAt(0, -0.38) + 0.005, -0.38, m);
    // Dos botones laterales para el pulgar (lado izquierdo) y la goma de agarre del costado.
    for (const bz of [-0.16, 0.06]) kit.put(new THREE.CapsuleGeometry(0.03, 0.13, 4, 10).rotateX(Math.PI / 2), "plastic", 0x3a3835, -MW * 0.93, MH * 0.42, bz, m);
    kit.put(new THREE.SphereGeometry(1, 20, 10, Math.PI * 0.62, Math.PI * 0.5, Math.PI * 0.42, Math.PI * 0.24).scale(MW * 1.01, MH * 0.8, ML * 0.7), "rubber", 0x45423e, 0, 0.02, 0.05, m);
    const tilt = Math.atan2(topAt(0, 0.42) - topAt(0, 0.38), 0.04);
    kit.put(new THREE.SphereGeometry(0.16, 24, 10).scale(1, 0.1, 1), "matte", ORANGE, 0, topAt(0, 0.4) - 0.004, 0.4, m, { rx: tilt });
    kit.blob(m.position.x, KY, m.position.z, 0.7, 1.0, 0.5);
  }

  /* --- cables trenzados: monitor, pantalla vertical, teclado (rizado, con conector de aviación), torre y lámpara; todos
         cruzan el canto trasero y bajan a la bandeja --- */
  {
    const back = DESK.z0;
    const zc = DESK.z0 + 0.5;
    /** Del canto trasero, por detrás del travesaño, a la bandeja. */
    const down = (x: number): THREE.Vector3[] => [V(x, TOP + 0.05, back + 0.1), V(x + 0.05, TOP - 0.3, back - 0.15), V(x + 0.15, TOP - 1.35, back - 0.05), V(x + 0.35, TRAY.y + 0.3, TRAY.z - 0.35), V(x + 0.9, TRAY.y + 0.1, TRAY.z - 0.1)];
    // Monitor principal: de su espalda, junto a la columna del brazo.
    cable([V(MON.x + 0.5, MON.y - 1.2, MON.z - 0.62), V(MON.x + 0.45, MON.y - 2.4, MON.z - 0.95), V(MON.x + 0.3, TOP + 2.0, zc + 0.22), V(MON.x + 0.28, TOP + 0.9, zc + 0.14), V(MON.x + 0.3, TOP + 0.26, zc + 0.02), ...down(MON.x + 0.4)], 0.05);
    // Pantalla vertical.
    cable([sideBack, sideBack.clone().add(V(0.1, -0.9, -0.3)), V(SIDE_SCREEN.x - 0.12, TOP + 1.5, zc + 0.14), V(SIDE_SCREEN.x - 0.12, TOP + 0.3, zc + 0.04), ...down(SIDE_SCREEN.x)], 0.045);
    // Torre: de la fuente (abajo, por detrás) al canto.
    const tx = TOWER.x - 0.7;
    const tb = TOWER.z - TOWER.d / 2;
    cable([V(tx, TOP + 0.55, tb - 0.02), V(tx - 0.1, TOP + 0.3, tb - 0.25), V(tx - 0.2, TOP + 0.06, back + 0.4), ...down(tx - 0.25)], 0.06);
    // Lámpara: de la espalda de la base al canto.
    cable([V(LAMP.x - 0.05, TOP + 0.12, LAMP.z - 1.0), V(LAMP.x - 0.1, TOP + 0.05, LAMP.z - 1.35), ...down(LAMP.x - 0.15)], 0.04);
    // Teclado: cable rizado naranja con conector de aviación; detrás del conector, cable negro hasta el canto.
    const k0 = V(KB.x - 2.4, KY + 0.2, KB.z - 1.3);
    const k1 = V(KB.x - 2.45, TOP + 0.21, KB.z - 1.72);
    const k2 = V(KB.x - 2.75, TOP + 0.21, KB.z - 3.35);
    if (quality === "baja") cable([k0, k1, k2], 0.04, ORANGE, 24);
    else {
      cable([k0, k0.clone().lerp(k1, 0.5).add(V(0, 0.02, 0)), k1], 0.028, ORANGE, 12);
      const coil = helixAround(new THREE.LineCurve3(k1, k2), 0.085, 20, 0.03, 0.97, quality === "alta" ? 300 : 180);
      const g = cableGeometry(new THREE.CatmullRomCurve3(coil), 0.028, coil.length * 2, 6);
      kit.put(g, "braid", ORANGE, 0, 0, 0);
      g.dispose();
    }
    const dk = k2.clone().sub(k1).normalize();
    const a1 = k2.clone().addScaledVector(dk, 0.2);
    const a2 = a1.clone().addScaledVector(dk, 0.12);
    const a3 = a2.clone().addScaledVector(dk, 0.18);
    rod(k2, a1, 0.075, "chrome", 0xd6d3cc, 18);
    rod(a1, a2, 0.093, "metal", 0x3a3a3c, 24);
    rod(a2, a3, 0.07, "chrome", 0xd6d3cc, 18);
    kit.blob(a2.x, TOP, a2.z, 0.5, 0.7, 0.4);
    cable([a3, a3.clone().addScaledVector(dk, 0.45).setY(TOP + 0.06), V(KB.x - 3.0, TOP + 0.05, back + 0.7), ...down(KB.x - 3.05)], 0.04);
  }

  /* --- taza con plato, café y vapor (en el hueco libre a la derecha de la alfombrilla) --- */
  {
    const mx = 5.3;
    const mz = 3.6;
    // Plato de cerámica: un torno con el ala levantada y el hueco donde asienta la taza.
    const saucer = new THREE.LatheGeometry(
      (
        [
          [0.001, 0],
          [0.72, 0],
          [0.9, 0.05],
          [1.02, 0.13],
          [1.0, 0.16],
          [0.88, 0.1],
          [0.56, 0.07],
          [0.001, 0.07],
        ] as const
      ).map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    );
    kit.put(saucer, "ceramic", CREAM, mx, TOP, mz);
    const cupY = TOP + 0.07;
    const lathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.46, 0),
        new THREE.Vector2(0.52, 0.12),
        new THREE.Vector2(0.55, 0.95),
        new THREE.Vector2(0.48, 0.95),
        new THREE.Vector2(0.44, 0.84),
        new THREE.Vector2(0.001, 0.84),
      ],
      40,
    );
    kit.mesh(lathe, kit.mat("ceramic", ORANGE, { side: THREE.DoubleSide }), mx, cupY, mz);
    kit.put(new THREE.TorusGeometry(0.28, 0.075, 12, 24, Math.PI).rotateZ(-Math.PI / 2), "ceramic", ORANGE, mx + 0.55, cupY + 0.52, mz);
    // Café: oscuro y muy brillante (refleja la lámpara y el cielo), con el anillo de crema más claro junto a la pared.
    const coffee = kit.own(radialTexture([[0, "rgb(34,18,10)"], [0.7, "rgb(44,24,13)"], [0.88, "rgb(86,54,30)"], [1, "rgb(128,88,52)"]]));
    kit.mesh(new THREE.CircleGeometry(0.43, 36).rotateX(-Math.PI / 2), kit.mat("ceramic", 0xffffff, { map: coffee, rough: 0.05 }), mx, cupY + 0.8, mz, undefined, false, false);
    kit.blob(mx, TOP, mz, 1.15, 1.15, 0.6);

    const puffs = quality === "baja" ? 8 : 14;
    const steam = kit.softPoints(puffs, 0xffffff);
    const place = (t: number) => {
      for (let i = 0; i < puffs; i++) {
        const p = (t * 0.26 + i / puffs) % 1;
        steam.position[i * 3] = mx + Math.sin(p * 6.2 + i * 1.9) * 0.2 * (0.35 + p);
        steam.position[i * 3 + 1] = cupY + 0.95 + p * 3.0;
        steam.position[i * 3 + 2] = mz + Math.cos(p * 5.1 + i * 2.3) * 0.16 * (0.35 + p);
        steam.size[i] = 0.3 + p * 0.85;
        steam.alpha[i] = Math.pow(Math.sin(p * Math.PI), 1.25) * 0.4;
      }
      steam.touch();
    };
    place(1.2);
    updaters.push(place);
    // Las partículas no reciben luz: de noche el vapor se tiñe del ámbar de la lámpara que tiene encima.
    nightHooks.push((k) => steam.color.setHex(mix(0xffffff, 0xffd6a6, k)));
  }

  /* --- altavoz --- */
  {
    const sx = DESK.x0 + 1.6;
    const sz = -3.9;
    cyl(1.1, 1.2, 1.75, "plastic", 0xeceae4, sx, TOP + 0.875, sz, undefined, 40);
    cyl(1.14, 1.14, 1.2, "matte", 0xc9c5bd, sx, TOP + 0.95, sz, undefined, 40);
    cyl(1.0, 1.1, 0.12, "chrome", 0xcfccc5, sx, TOP + 1.82, sz, undefined, 40);
    for (let i = 0; i < 3; i++) kit.put(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 20), "plastic", i === 1 ? ORANGE : 0x4a4640, sx - 0.35 + i * 0.35, TOP + 1.9, sz + 0.15);
    cyl(1.22, 1.22, 0.09, "matte", 0x2b2926, sx, TOP + 0.05, sz, undefined, 40);
    kit.mesh(new THREE.CapsuleGeometry(0.022, 0.06, 3, 8).rotateZ(Math.PI / 2), kit.emit(0x58b8ff), sx + 0.7, TOP + 1.62, sz + 1.0, undefined, false, false);
    kit.blob(sx, TOP, sz, 1.5, 1.5, 0.6);
  }

  /* --- lámpara de arquitecto --- */
  // Base pesada de fundición con su interruptor de palanca; brazos dobles de aluminio cepillado con articulaciones
  // atornilladas y muelles de tensión; pantalla de esmalte naranja satinado con la tapa de ventilación arriba y, dentro, un
  // reflector blanco brillante con la bombilla cálida a la vista; el cable trenzado baja por los brazos. De noche, foco real
  // con sombra suave.
  const lampBulbMat = kit.own(new THREE.MeshBasicMaterial({ color: 0xfff1c0, toneMapped: false }));
  const lampInnerMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.14, metalness: 0.05, side: THREE.BackSide, emissive: 0xffd49a, emissiveIntensity: 0 })
      : new THREE.MeshLambertMaterial({ color: 0xf6f3ec, side: THREE.BackSide, emissive: 0xffd49a, emissiveIntensity: 0 }),
  );
  const enamel = kit.own(
    kit.pbr
      ? new THREE.MeshPhysicalMaterial({ color: ORANGE, roughness: 0.4, metalness: 0.1, clearcoat: 0.55, clearcoatRoughness: 0.3 })
      : new THREE.MeshLambertMaterial({ color: ORANGE }),
  );
  {
    const GRAPHITE = 0x2c2c2e;
    const B = V(LAMP.x, TOP, LAMP.z);
    // En planta, el brazo se tiende hacia el puesto, un poco a la derecha: la pantalla queda entre el monitor y la torre.
    const d = V(0.35, 0, 4.9).normalize();
    const L = new THREE.Vector3().crossVectors(d, yUp).normalize();
    const base = new THREE.LatheGeometry(
      (
        [
          [0.001, 0],
          [1.02, 0],
          [1.06, 0.04],
          [1.05, 0.2],
          [0.98, 0.29],
          [0.82, 0.34],
          [0.3, 0.36],
          [0.001, 0.36],
        ] as const
      ).map(([x, y]) => new THREE.Vector2(x, y)),
      56,
    );
    kit.put(base, "powder", GRAPHITE, B.x, B.y, B.z);
    base.dispose();
    kit.blob(B.x, TOP, B.z, 1.5, 1.5, 0.7);
    // Interruptor de palanca sobre su placa, del lado del puesto.
    const sw = B.clone().addScaledVector(d, 0.62).addScaledVector(L, -0.3);
    kit.box(0.34, 0.07, 0.24, "chrome", 0x9a978f, sw.x, TOP + 0.33, sw.z, undefined, { bevel: 0.025, ry: Math.atan2(d.x, d.z) });
    const lever = V(sw.x, TOP + 0.5, sw.z).addScaledVector(d, 0.07);
    rod(V(sw.x, TOP + 0.36, sw.z), lever, 0.026, "chrome", 0xe0ddd6, 10);
    kit.put(new THREE.SphereGeometry(0.045, 12, 8), "chrome", 0xe0ddd6, lever.x, lever.y, lever.z);
    // Torreta y horquilla de la articulación de abajo.
    cyl(0.24, 0.3, 0.5, "powder", GRAPHITE, B.x, TOP + 0.6, B.z, undefined, 28);
    const P0 = V(B.x, TOP + 1.0, B.z);
    for (const sg of [-1, 1]) {
      const yk = P0.clone().addScaledVector(L, sg * 0.2).add(V(0, -0.12, 0));
      kit.box(0.06, 0.42, 0.38, "powder", GRAPHITE, yk.x, yk.y, yk.z, undefined, { bevel: 0.025, ry: Math.atan2(d.x, d.z) });
    }
    // Codo y cabeza: el brazo de abajo sube echado un poco atrás; el de arriba se tiende hacia delante y algo hacia abajo.
    const E = P0.clone().addScaledVector(d, -0.8).add(V(0, 5.1, 0));
    const H0 = E.clone().addScaledVector(d, 5.7).add(V(0, -1.0, 0));
    for (const sg of [-1, 1]) rod(P0.clone().addScaledVector(L, sg * 0.13), E.clone().addScaledVector(L, sg * 0.13), 0.055, "metal", ALU, 14);
    for (const sg of [-1, 1]) rod(E.clone().addScaledVector(L, sg * 0.11), H0.clone().addScaledVector(L, sg * 0.11), 0.048, "metal", ALU, 14);
    joint(P0, L, 0.15, 0.5, "powder", GRAPHITE);
    joint(E, L, 0.16, 0.44, "powder", GRAPHITE);
    joint(H0, L, 0.13, 0.38, "powder", GRAPHITE);
    // Muelles de tensión: dos en el brazo de abajo (uno por lado, de la torreta a un tercio del brazo) y uno sobre el de arriba.
    const lowA = P0.clone().lerp(E, 0.42);
    for (const sg of [-1, 1]) {
      const a = B.clone().add(V(0, 0.66, 0)).addScaledVector(d, -0.2).addScaledVector(L, sg * 0.31);
      const b = lowA.clone().addScaledVector(L, sg * 0.31).addScaledVector(d, -0.06);
      spring(a, b, 0.07, 0.016, 24);
      rod(a, a.clone().addScaledVector(L, -sg * 0.1), 0.024, "chrome", 0xd8d5ce, 8);
      rod(b, b.clone().addScaledVector(L, -sg * 0.17), 0.024, "chrome", 0xd8d5ce, 8);
    }
    const upDir = H0.clone().sub(E).normalize();
    const above = new THREE.Vector3().crossVectors(L, upDir).normalize();
    if (above.y < 0) above.negate();
    {
      const a = E.clone().addScaledVector(above, 0.26).addScaledVector(upDir, 0.2);
      const b = E.clone().lerp(H0, 0.4).addScaledVector(above, 0.22);
      spring(a, b, 0.06, 0.014, 20);
      rod(a, a.clone().addScaledVector(above, -0.24), 0.022, "chrome", 0xd8d5ce, 8);
      rod(b, b.clone().addScaledVector(above, -0.22), 0.022, "chrome", 0xd8d5ce, 8);
    }
    // Cabeza: la pantalla apunta abajo y hacia delante, al hueco entre la alfombrilla y la taza.
    const T = V(LAMP.x - 0.4, TOP, LAMP.z + 6.6);
    const sd = T.clone().sub(H0).normalize();
    const head = new THREE.Group();
    head.position.copy(H0);
    head.quaternion.setFromUnitVectors(V(0, -1, 0), sd);
    scene.add(head);
    head.updateMatrixWorld(true);
    // Perfil exterior (y hacia la espalda de la pantalla): tapa, la ranura de ventilación, el hombro y la campana.
    const outer: [number, number][] = [
      [0.001, -0.4],
      [0.3, -0.4],
      [0.33, -0.45],
      [0.33, -0.5],
      [0.28, -0.52],
      [0.28, -0.6],
      [0.4, -0.62],
      [0.56, -0.78],
      [0.68, -1.0],
      [0.86, -1.45],
      [0.97, -1.78],
      [1.0, -1.86],
      [0.97, -1.88],
    ];
    // El torno pone las normales hacia fuera cuando el perfil sube: se recorre de la boca a la tapa.
    const shellGeo = new THREE.LatheGeometry(outer.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 56);
    kit.mesh(shellGeo, enamel, 0, 0, 0, head);
    // Reflector: el mismo perfil por dentro, blanco brillante (de noche se ilumina con la bombilla).
    const innerGeo = new THREE.LatheGeometry(outer.slice(6).map(([x, y]) => new THREE.Vector2(x * 0.965, y)).reverse(), 56);
    kit.mesh(innerGeo, lampInnerMat, 0, 0, 0, head, false, true);
    // Ranura de ventilación: una banda oscura entre la tapa y el hombro, cruzada por doce aletas del mismo esmalte.
    cyl(0.29, 0.29, 0.09, "matte", 0x141414, 0, -0.56, 0, head, 36);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      kit.box(0.05, 0.11, 0.06, "plastic", ORANGE, Math.cos(a) * 0.3, -0.56, Math.sin(a) * 0.3, head, { bevel: 0.01, ry: -a });
    }
    // Cuello hasta la articulación, portalámparas y bombilla.
    cyl(0.085, 0.085, 0.42, "metal", ALU, 0, -0.2, 0, head, 16);
    cyl(0.16, 0.14, 0.36, "ceramic", 0xf1ede4, 0, -0.78, 0, head, 24);
    const bulb = new THREE.Mesh(kit.own(new THREE.SphereGeometry(0.27, 24, 16).scale(1, 1.15, 1)), lampBulbMat);
    bulb.position.y = -1.13;
    head.add(kit.glow(bulb));

    // Cable trenzado: de la espalda de la pantalla por debajo de los brazos (sujeto con bridas) hasta la base y la mesa.
    const below = above.clone().negate();
    const lowDir = E.clone().sub(P0).normalize();
    const lowBelow = new THREE.Vector3().crossVectors(L, lowDir).normalize();
    if (lowBelow.dot(d) > 0) lowBelow.negate();
    cable(
      [
        H0.clone().addScaledVector(sd, 0.15).addScaledVector(below, 0.05),
        H0.clone().lerp(E, 0.3).addScaledVector(below, 0.12),
        H0.clone().lerp(E, 0.66).addScaledVector(below, 0.12),
        E.clone().addScaledVector(d, -0.25).add(V(0, -0.15, 0)),
        E.clone().lerp(P0, 0.5).addScaledVector(lowBelow, 0.12),
        P0.clone().addScaledVector(d, -0.32).add(V(0, -0.35, 0)),
        V(B.x - 0.05, TOP + 0.4, B.z).addScaledVector(d, -0.7),
        V(LAMP.x - 0.05, TOP + 0.12, LAMP.z - 1.0),
      ],
      0.035,
    );

    scene.updateMatrixWorld(true);
    const bp = new THREE.Vector3();
    bulb.getWorldPosition(bp);
    const halo = kit.glowPoints(new Float32Array([bp.x, bp.y, bp.z]), 4.2);
    const pool = kit.mesh(
      new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
      kit.own(
        new THREE.MeshBasicMaterial({
          map: kit.own(radialTexture([[0, "rgba(255,220,150,0.95)"], [0.45, "rgba(255,190,110,0.4)"], [1, "rgba(255,170,90,0)"]])),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          fog: false,
        }),
      ),
      T.x,
      TOP + 0.04,
      T.z - 0.6,
      undefined,
      false,
      false,
    );
    pool.renderOrder = 1;
    const poolMat = pool.material as THREE.MeshBasicMaterial;
    // La sombra de la lámpara solo se recalcula de noche: de día la luz está a 0 y repintar su mapa sería un pase entero de más.
    let lampShadow: THREE.LightShadow | null = null;
    if (lighting.budget.lamp) {
      // Cono de 63° (algo más abierto que la boca de la pantalla) con penumbra amplia y caída 1,8: la luz ámbar baña la madera,
      // la taza y el borde del teclado y se apaga sin un borde de foco.
      const spot = lighting.light(new THREE.SpotLight(0xffd7a0, 0, 0, 1.1, 0.9, 1.8), { day: 0, night: 110 }, () => luces?.lampara ?? 1);
      spot.position.copy(bp);
      spot.target.position.copy(T);
      scene.add(spot.target);
      if (lighting.budget.lampShadow && kit.shadows) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(2048, 2048);
        spot.shadow.bias = -0.0005;
        spot.shadow.normalBias = 0.04;
        spot.shadow.radius = 4;
        spot.shadow.camera.near = 0.8;
        spot.shadow.camera.far = 24;
        spot.shadow.needsUpdate = true;
        lampShadow = spot.shadow;
      }
    }
    const poolK = lighting.budget.lamp ? 0.32 : 0.8;
    nightHooks.push((k) => {
      if (lampShadow) {
        const on = k > 0.01;
        if (on && !lampShadow.autoUpdate) lampShadow.needsUpdate = true;
        lampShadow.autoUpdate = on;
      }
      const on = luces?.lampara ?? 1;
      halo.material.opacity = (0.12 + k * 0.88) * on;
      poolMat.opacity = k * poolK * on;
      lampBulbMat.color.setHex(mix(0xfff1c0, 0xfff6cf, k)).multiplyScalar(0.12 + 0.88 * on);
      lampInnerMat.emissiveIntensity = k * 0.85 * on;
    });
  }

  /* --- planta en maceta: hojas largas y curvas, cada una una lámina continua (con su nervio) que se mece --- */
  {
    const plant = new THREE.Group();
    plant.position.set(DESK.x0 + 1.55, TOP, 3.6);
    scene.add(plant);
    // Maceta de barro: un torno con el labio redondeado (más oscuro) y la tierra dentro, con unos guijarros.
    const pot = new THREE.LatheGeometry(
      (
        [
          [0.001, 0],
          [0.62, 0],
          [0.68, 0.06],
          [0.9, 1.06],
          [0.97, 1.1],
          [1.03, 1.2],
          [1.0, 1.32],
          [0.92, 1.34],
          [0.86, 1.24],
          [0.8, 1.0],
        ] as const
      ).map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    );
    kit.put(
      paint(pot, (p) => (p.y > 1.08 ? 0xb85c3d : 0xc9694a)),
      "ceramic",
      KEEP,
      0,
      0,
      0,
      plant,
    );
    kit.put(new THREE.CircleGeometry(0.86, 36).rotateX(-Math.PI / 2), "matte", 0x4a3426, 0, 1.25, 0, plant);
    const grit = makeNoise3(77);
    const pebble = displace(new THREE.IcosahedronGeometry(0.1, 2), (x, y, z) => 0.025 * fbm3(grit, x * 9, y * 9, z * 9));
    for (let i = 0; i < 7; i++) kit.put(pebble, "stone", i % 2 ? 0x9a948a : 0xb0a99d, Math.cos(i * 1.7) * 0.55, 1.29, Math.sin(i * 1.7) * 0.55, plant, { sx: 1.1, sy: 0.6, sz: 0.85, ry: i });
    kit.blob(plant.position.x, TOP, plant.position.z, 1.4, 1.4, 0.7);

    const greens = [0x5a9a45, 0x6fae43, 0x4f8a3c, 0x7bbd4c];
    const leaves = Array.from({ length: 10 }, (_, i) => ({ yaw: (i / 10) * Math.PI * 2 + 0.3, lean: 0.3 + (i % 3) * 0.16, len: 2.3 + (i % 4) * 0.4, bend: 0.3 + (i % 2) * 0.12, phase: i * 0.9, rgb: greens[i % greens.length] ?? 0x5a9a45 }));
    // Cada hoja: NS muestras a lo largo y NW de lado a lado (los bordes un poco levantados, como un canal).
    const NS = quality === "baja" ? 9 : 15;
    const NW = 5;
    const per = NS * NW;
    const pos = new Float32Array(leaves.length * per * 3);
    const colors = new Float32Array(leaves.length * per * 3);
    const index: number[] = [];
    leaves.forEach((lf, li) => {
      const base = li * per;
      for (let i = 0; i < NS; i++) {
        const u = i / (NS - 1);
        for (let j = 0; j < NW; j++) {
          const v = Math.abs(j - (NW - 1) / 2) / ((NW - 1) / 2);
          tmpCol.setHex(shade(lf.rgb, (0.8 + 0.3 * u) * (1.07 - 0.12 * v)));
          const k = (base + i * NW + j) * 3;
          colors[k] = tmpCol.r;
          colors[k + 1] = tmpCol.g;
          colors[k + 2] = tmpCol.b;
        }
      }
      for (let i = 0; i < NS - 1; i++) {
        for (let j = 0; j < NW - 1; j++) {
          const a = base + i * NW + j;
          index.push(a, a + NW, a + 1, a + 1, a + NW, a + NW + 1);
        }
      }
    });
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    leafGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    leafGeo.setIndex(index);
    const leafMat = kit.own(
      kit.pbr ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    );
    kit.mesh(leafGeo, leafMat, 0, 0, 0, plant);
    const P = new THREE.Vector3();
    const D = new THREE.Vector3();
    const Wd = new THREE.Vector3();
    const Nd = new THREE.Vector3();
    const Xd = new THREE.Vector3();
    // El «arriba» de cada tramo, creado una vez (antes salía un vector nuevo por tramo de hoja en cada cuadro).
    const UP = V(0, 1, 0);
    const place = (t: number) => {
      leaves.forEach((lf, li) => {
        const sway = Math.sin(t * 1.25 + lf.phase) * 0.05;
        // El plano de la hoja gira con su `yaw`; dentro de él, la hoja arranca inclinada y se va curvando hacia fuera.
        Xd.set(Math.cos(lf.yaw), 0, -Math.sin(lf.yaw));
        Wd.set(Math.sin(lf.yaw), 0, Math.cos(lf.yaw));
        const th0 = lf.lean + sway;
        const dth = 2 * lf.bend + 3.5 * sway;
        const ds = lf.len / (NS - 1);
        P.set(0, 1.28, 0);
        for (let i = 0; i < NS; i++) {
          const u = i / (NS - 1);
          const th = th0 + dth * Math.min(1, (u + 0.5 / (NS - 1)) / 0.85);
          D.copy(Xd).multiplyScalar(Math.sin(th)).addScaledVector(UP, Math.cos(th));
          if (i > 0) P.addScaledVector(D, ds);
          Nd.crossVectors(D, Wd);
          const hw = 0.25 * (0.55 + 0.45 * smooth(0, 0.22, u)) * (1 - smooth(0.5, 1, u) ** 1.3);
          for (let j = 0; j < NW; j++) {
            const v = (j / (NW - 1)) * 2 - 1;
            const k = (li * per + i * NW + j) * 3;
            const lift = v * v * hw * 0.35;
            pos[k] = P.x + Wd.x * v * hw + Nd.x * lift;
            pos[k + 1] = P.y + Wd.y * v * hw + Nd.y * lift;
            pos[k + 2] = P.z + Wd.z * v * hw + Nd.z * lift;
          }
        }
      });
      leafGeo.getAttribute("position").needsUpdate = true;
      leafGeo.computeVertexNormals();
      plant.rotation.z = Math.sin(t * 0.8) * 0.012;
    };
    place(1.7);
    leafGeo.computeBoundingSphere();
    updaters.push(place);
  }

  /* --- torre del PC --- */
  const tower = buildTower(ctx);

  /* --- luces de pantalla (cuántas, según la calidad): de noche tiñen la mesa --- */
  const glowFor: { id: HotspotId; rgb: number; at: THREE.Vector3; night: number }[] = [
    { id: "monitor", rgb: 0xffcaa6, at: V(MON.x + 0.4, MON.y - 1.4, MON.z + 2.6), night: 34 },
    { id: "tablet", rgb: 0xffa070, at: sideGlowAt, night: 12 },
  ];
  glowFor.slice(0, lighting.budget.screens).forEach((g) => {
    // En la portada nueva el monitor alumbra de verdad: el haz llega a la mesa, al teclado y a Buddy.
    const fuerte = ctx.portada ? (g.id === "monitor" ? 5.2 : 2.6) : 1;
    const l = lighting.light(new THREE.PointLight(ctx.portada && g.id === "monitor" ? 0xffd9bd : g.rgb, 0, ctx.portada ? 30 : 16, 2), { day: 0.15, night: g.night * fuerte }, () => luces?.[g.id === "monitor" ? "monitor" : "tableta"] ?? 1);
    l.position.copy(g.at);
    if (ctx.portada && g.id === "monitor") l.position.z += 1.4;
  });

  /* --- el monitor que teclea el archivo de perfil --- */
  if (!still) {
    const cv = canvases.monitor;
    const g = cv.getContext("2d");
    const tex = textures.monitor;
    if (g) {
      const CPS = 15;
      const typeTime = MONITOR_TOTAL / CPS;
      const cycle = typeTime + 3.6 + 0.9;
      let lastKey = -1;
      let lastAt = -1;
      const minGap = quality === "baja" ? 1 / 8 : 1 / 14;
      let lastTyped = MONITOR_TOTAL;
      updaters.push((t) => {
        const c = t % cycle;
        const typed = c < typeTime ? Math.floor(c * CPS) : c < typeTime + 3.6 ? MONITOR_TOTAL : 0;
        const blink = Math.floor(t * 2.2) % 2 === 0;
        const key = typed * 2 + (blink ? 1 : 0);
        if (key === lastKey || t - lastAt < minGap) return;
        lastKey = key;
        lastAt = t;
        if (typed > lastTyped && typed < MONITOR_TOTAL) flashKey();
        lastTyped = typed;
        paintMonitor(g, cv.width, cv.height, typed, blink);
        tex.needsUpdate = true;
      });
    }
  }

  return {
    screens,
    hover(id) {
      (Object.keys(screenMats) as HotspotId[]).forEach((k) => screenMats[k].color.setScalar(k === id ? 1.35 : 1));
    },
    update(t, dt) {
      for (const u of updaters) u(t, dt);
      tower.update?.(t, dt);
    },
    night(k) {
      for (const h of nightHooks) h(clamp01(k));
      if (luces) {
        screenMats.monitor.color.setScalar(luces.monitor);
        screenMats.tablet.color.setScalar(luces.tableta);
      }
      tower.night?.(k);
    },
  };
}
