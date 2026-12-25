/**
 * La torre del PC, de escaparate. Chasis de acero con pintura en polvo negra, sobre cuatro patas de goma; el frente es una
 * chapa microperforada con los tres ventiladores RGB girando detrás, y el lateral que da a la cámara es de cristal templado
 * ahumado, con la banda negra serigrafiada en el borde y sus cuatro tornillos de mano. Dentro, lo que se ve en una torre
 * así: la placa base con sus disipadores (VRM, chipset, M.2), las ranuras PCIe y la tapa de las E/S; cuatro módulos de RAM
 * con barra de luz; la refrigeración líquida (bomba sobre la CPU con su anillo de luz, dos tubos mallados hasta el radiador
 * de arriba y sus dos ventiladores); la gráfica en soporte vertical, con tres ventiladores mirando al cristal y la placa
 * trasera de aluminio hacia la placa base; la cubierta de la fuente con su rejilla, y los cables mallados (24 pines y CPU).
 * Encima y en la base, las pegatinas.
 *
 *  - Cristal templado: material físico (IOR 1,5: el reflejo de Fresnel, que de canto es casi una cuarta parte), sin
 *    `transmission`, que three.js resuelve con una pasada extra de toda la escena opaca en cada cuadro (demasiado para un
 *    cristal). Lo que hace la mezcla: suma el reflejo entero y tiñe lo de detrás (el ahumado). Con la mezcla normal el
 *    reflejo saldría multiplicado por la opacidad y el cristal parecería plástico.
 *  - Las luces RGB son anillos y tiras continuas en una sola malla: comparten un mapa de arcoíris que corre al ritmo del
 *    teclado y de noche se encienden más. Los ocho rotores (tres del frente, tres de la gráfica y dos del radiador) son una
 *    sola malla instanciada.
 */
import * as THREE from "three";
import type { Ctx, Part } from "@/scene/ctx";
import { cableGeometry, fuse, hueTexture, lerp, rng } from "@/scene/kit";
import { TOWER } from "@/scene/layout";
import { STICKER_GRID, perforatedTexture, stickerAtlas } from "@/scene/textures";

export function buildTower(ctx: Ctx): Part {
  const { kit, quality, still } = ctx;
  const { x: CX, y: CY, z: CZ, w: W, h: H, d: D } = TOWER;
  const left = CX - W / 2;
  const right = CX + W / 2;
  const front = CZ + D / 2;
  const back = CZ - D / 2;
  const bottom = CY - H / 2;
  const top = CY + H / 2;
  /** El chasis va sobre patas: su cara de abajo queda a esta altura. */
  const base = bottom + 0.12;
  /** Caras interiores: panel trasero, techo, suelo, pared de la placa, cristal y marco del frente. */
  const inBack = back + 0.22;
  const inTop = top - 0.3;
  const inBottom = base + 0.43;
  const innerL = left + 0.22;
  const glassX = right - 0.16;
  const frontIn = front - 0.28;
  const CASE = 0x1f1f21;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  /** Cable o tubo mallado por una curva suave. */
  const sleeve = (pts: THREE.Vector3[], r: number, rgb: number, seg: number, radial: number) => {
    const g = cableGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), r, seg, radial);
    kit.put(g, "braid", rgb, 0, 0, 0);
    g.dispose();
  };

  /* --- chasis: paneles de acero con pintura en polvo, marco del frente y del lateral --- */
  const bodyH = top - base;
  const bodyY = (top + base) / 2;
  kit.box(W, 0.3, D, "powder", CASE, CX, top - 0.15, CZ, undefined, { bevel: 0.1 });
  kit.box(W, 0.43, D, "powder", CASE, CX, base + 0.215, CZ, undefined, { bevel: 0.1 });
  kit.box(W, bodyH, 0.22, "powder", CASE, CX, bodyY, back + 0.11, undefined, { bevel: 0.08 });
  kit.box(0.22, bodyH, D, "powder", CASE, left + 0.11, bodyY, CZ, undefined, { bevel: 0.08 });
  kit.box(0.3, bodyH, 0.28, "powder", CASE, left + 0.15, bodyY, front - 0.14, undefined, { bevel: 0.07 });
  kit.box(0.3, bodyH, 0.28, "powder", CASE, right - 0.15, bodyY, front - 0.14, undefined, { bevel: 0.07 });
  kit.box(W, 0.34, 0.28, "powder", CASE, CX, top - 0.17, front - 0.14, undefined, { bevel: 0.07 });
  kit.box(W, 0.43, 0.28, "powder", CASE, CX, base + 0.215, front - 0.14, undefined, { bevel: 0.07 });
  kit.box(0.28, 0.3, D, "powder", CASE, right - 0.14, top - 0.15, CZ, undefined, { bevel: 0.07 });
  kit.box(0.28, 0.43, D, "powder", CASE, right - 0.14, base + 0.215, CZ, undefined, { bevel: 0.07 });
  kit.box(0.28, bodyH, 0.22, "powder", CASE, right - 0.14, bodyY, back + 0.11, undefined, { bevel: 0.07 });
  // Patas de goma (dejan una rendija de sombra bajo la torre).
  const foot = new THREE.CylinderGeometry(0.24, 0.27, 0.12, 24);
  for (const [px, pz] of [
    [left + 0.45, back + 0.5],
    [right - 0.45, back + 0.5],
    [left + 0.45, front - 0.5],
    [right - 0.45, front - 0.5],
  ] as const) {
    kit.put(foot, "rubber", 0x141413, px, bottom + 0.06, pz);
  }
  foot.dispose();
  // Botón de encendido y puertos (dos USB-A, un USB-C y el jack de audio) en el marco superior del frente.
  const panelY = top - 0.17;
  kit.put(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 28).rotateX(Math.PI / 2), "chrome", 0xc9c6bf, CX - 0.9, panelY, front + 0.02);
  for (let i = 0; i < 2; i++) kit.box(0.26, 0.09, 0.04, "matte", 0x0d0d0d, CX - 0.35 + i * 0.34, panelY, front + 0.012, undefined, { bevel: 0.012 });
  kit.box(0.17, 0.06, 0.04, "matte", 0x0d0d0d, CX + 0.38, panelY, front + 0.012, undefined, { bevel: 0.025 });
  kit.put(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16).rotateX(Math.PI / 2), "matte", 0x0d0d0d, CX + 0.7, panelY, front + 0.012);
  kit.blob(CX, bottom, CZ, W * 0.75, D * 0.62, 1);

  /* --- placa base, en la pared izquierda --- */
  const boardX = innerL + 0.06;
  const bFace = boardX + 0.05;
  kit.box(0.1, 5.0, 4.2, "plastic", 0x16201c, boardX, CY + 0.45, CZ - 0.6, undefined, { bevel: 0.03 });
  const pump = V(bFace + 0.28, CY + 1.25, CZ - 1.25);
  // Placa del zócalo bajo la bomba.
  kit.box(0.05, 1.3, 1.3, "metal", 0x4a4b4f, bFace + 0.02, pump.y, pump.z, undefined, { bevel: 0.02 });
  // Disipadores de los VRM en «L» (con sus ranuras) y la tapa de las E/S traseras con una franja naranja.
  const vrm = 0x3a3c40;
  kit.box(0.32, 0.5, 1.8, "metal", vrm, bFace + 0.16, CY + 2.3, CZ - 1.4, undefined, { bevel: 0.05 });
  kit.box(0.32, 2.0, 0.35, "metal", vrm, bFace + 0.16, CY + 1.05, CZ - 2.175, undefined, { bevel: 0.05 });
  for (let i = 0; i < 8; i++) kit.box(0.02, 0.4, 0.05, "matte", 0x0e0f10, bFace + 0.325, CY + 2.3, CZ - 2.15 + i * 0.21, undefined, { bevel: 0.008 });
  for (let i = 0; i < 8; i++) kit.box(0.02, 0.05, 0.26, "matte", 0x0e0f10, bFace + 0.325, CY + 0.2 + i * 0.23, CZ - 2.175, undefined, { bevel: 0.008 });
  kit.box(0.52, 1.9, 0.35, "powder", 0x2a2b2e, bFace + 0.26, CY + 1.35, CZ - 2.525, undefined, { bevel: 0.06 });
  kit.box(0.02, 1.5, 0.05, "plastic", 0xd97757, bFace + 0.53, CY + 1.35, CZ - 2.42, undefined, { bevel: 0.01 });
  // Disipador del M.2, ranuras PCIe con refuerzo metálico y disipador del chipset.
  kit.box(0.08, 0.32, 1.6, "metal", 0x4a4c50, bFace + 0.04, CY - 0.15, CZ - 1.3, undefined, { bevel: 0.03 });
  for (const y of [CY - 0.65, CY - 1.65]) {
    kit.box(0.09, 0.14, 2.5, "matte", 0x0e0e0f, bFace + 0.045, y, CZ - 1.4, undefined, { bevel: 0.02 });
    kit.box(0.015, 0.16, 2.52, "chrome", 0x9b9993, bFace + 0.095, y, CZ - 1.4, undefined, { bevel: 0.006 });
  }
  kit.box(0.14, 0.9, 1.0, "metal", vrm, bFace + 0.07, CY - 1.45, CZ + 0.75, undefined, { bevel: 0.05 });
  kit.box(0.02, 0.06, 0.8, "plastic", 0xd97757, bFace + 0.15, CY - 1.25, CZ + 0.75, undefined, { bevel: 0.01 });

  /* --- RAM: cuatro módulos con disipador y remate; su barra de luz va con las demás luces --- */
  const ramZ = [0, 1, 2, 3].map((i) => CZ - 0.25 + i * 0.25);
  for (const z of ramZ) {
    kit.box(0.46, 1.9, 0.1, "metal", 0x2d2e31, bFace + 0.23, pump.y, z, undefined, { bevel: 0.025 });
    kit.box(0.05, 1.95, 0.12, "matte", 0x19191a, bFace + 0.485, pump.y, z, undefined, { bevel: 0.015 });
  }

  /* --- refrigeración líquida: bomba, radiador superior con dos ventiladores y los tubos mallados --- */
  kit.put(new THREE.CylinderGeometry(0.62, 0.62, 0.52, 40).rotateZ(Math.PI / 2), "plastic", 0x161514, pump.x, pump.y, pump.z);
  kit.put(new THREE.CylinderGeometry(0.48, 0.48, 0.04, 40).rotateZ(Math.PI / 2), "chrome", 0x2b2f3a, pump.x + 0.28, pump.y, pump.z);
  const rad = { x: CX + 0.05, y: inTop - 0.32, z: CZ - 1.1, w: 2.0, h: 0.36, l: 3.3 };
  const radLow = rad.y - rad.h / 2;
  const tankZ = rad.z + rad.l / 2 + 0.25;
  kit.box(rad.w, rad.h, rad.l, "powder", 0x1c1c1e, rad.x, rad.y, rad.z, undefined, { bevel: 0.05 });
  kit.box(rad.w, rad.h, 0.5, "plastic", 0x161617, rad.x, rad.y, tankZ, undefined, { bevel: 0.06 });
  kit.box(rad.w + 0.02, rad.h + 0.02, 0.18, "plastic", 0x161617, rad.x, rad.y, rad.z - rad.l / 2 + 0.06, undefined, { bevel: 0.05 });
  kit.box(0.02, 0.06, rad.l - 0.6, "chrome", 0xbdbab3, rad.x + rad.w / 2 + 0.01, rad.y, rad.z, undefined, { bevel: 0.01 });
  const fit = new THREE.CylinderGeometry(0.1, 0.1, 0.18, 20);
  const fitZ = new THREE.CylinderGeometry(0.085, 0.085, 0.16, 20).rotateX(Math.PI / 2);
  const ends = [
    { pump: V(pump.x + 0.06, pump.y + 0.23, pump.z + 0.65), rad: V(rad.x - 0.28, radLow - 0.18, tankZ + 0.03) },
    { pump: V(pump.x + 0.06, pump.y - 0.23, pump.z + 0.65), rad: V(rad.x + 0.28, radLow - 0.18, tankZ + 0.03) },
  ];
  ends.forEach((e, i) => {
    kit.put(fitZ, "chrome", 0x9b9993, e.pump.x, e.pump.y, e.pump.z);
    kit.put(fit, "chrome", 0x9b9993, e.rad.x, radLow - 0.09, e.rad.z);
    // Los dos tubos salen por delante de la bomba, pasan por encima de la RAM sin tocarla y suben al depósito del radiador.
    const mid =
      i === 0
        ? [V(pump.x + 0.49, pump.y + 0.33, pump.z + 0.87), V(e.rad.x, pump.y + 0.7, pump.z + 1.4)]
        : [V(pump.x + 0.64, pump.y - 0.15, pump.z + 0.85), V(e.rad.x - 0.03, pump.y + 0.45, pump.z + 1.35)];
    sleeve([e.pump, ...mid, V(e.rad.x, pump.y + 0.86, tankZ - 0.15), e.rad], 0.1, 0x161617, quality === "baja" ? 24 : 48, 10);
  });
  fit.dispose();
  fitZ.dispose();

  /* --- gráfica en soporte vertical: placa trasera, disipador, rotores y la tapa con tres huecos mirando al cristal --- */
  const gpu = { y: CY - 1.15, z: CZ - 0.7, h: 1.45, l: 3.6 };
  /** Profundidades (x): placa trasera, disipador, rotores y la tapa. */
  const gx = { back: right - 1.07, sink: right - 0.85, fan: right - 0.65, plate: right - 0.57 };
  kit.box(0.04, gpu.h + 0.04, gpu.l + 0.02, "metal", 0x8d8f93, gx.back + 0.02, gpu.y, gpu.z, undefined, { bevel: 0.015 });
  kit.box(0.3, gpu.h - 0.12, gpu.l - 0.12, "metal", 0x3a3c40, gx.sink, gpu.y, gpu.z, undefined, { bevel: 0.02 });
  for (const s of [-1, 1]) kit.box(0.43, 0.06, gpu.l, "plastic", 0x3c3e42, (gx.back + gx.plate) / 2 + 0.03, gpu.y + s * (gpu.h / 2 - 0.03), gpu.z, undefined, { bevel: 0.02 });
  kit.box(0.43, gpu.h, 0.06, "plastic", 0x3c3e42, (gx.back + gx.plate) / 2 + 0.03, gpu.y, gpu.z + gpu.l / 2 - 0.03, undefined, { bevel: 0.02 });
  const gpuFanZ = [gpu.z - 1.15, gpu.z, gpu.z + 1.15];
  {
    const plate = new THREE.Shape();
    const hw = gpu.l / 2;
    const hh = gpu.h / 2;
    const rc = 0.12;
    plate.moveTo(-hw + rc, -hh);
    plate.lineTo(hw - rc, -hh);
    plate.absarc(hw - rc, -hh + rc, rc, -Math.PI / 2, 0, false);
    plate.lineTo(hw, hh - rc);
    plate.absarc(hw - rc, hh - rc, rc, 0, Math.PI / 2, false);
    plate.lineTo(-hw + rc, hh);
    plate.absarc(-hw + rc, hh - rc, rc, Math.PI / 2, Math.PI, false);
    plate.lineTo(-hw, -hh + rc);
    plate.absarc(-hw + rc, -hh + rc, rc, Math.PI, Math.PI * 1.5, false);
    for (const dz of [-1.15, 0, 1.15]) {
      const h = new THREE.Path();
      h.absarc(dz, 0, 0.5, 0, Math.PI * 2, true);
      plate.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(plate, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, -0.025).rotateY(Math.PI / 2);
    kit.put(g, "plastic", 0x55585d, gx.plate, gpu.y, gpu.z);
    g.dispose();
  }
  kit.box(0.02, 0.05, gpu.l - 0.6, "chrome", 0xbdbab3, gx.plate + 0.05, gpu.y - gpu.h / 2 + 0.1, gpu.z, undefined, { bevel: 0.01 });
  // Escuadra de E/S de la gráfica, soporte vertical atornillado a la trasera y el cable alargador bajo ella.
  kit.box(0.5, gpu.h + 0.1, 0.04, "chrome", 0xa9a7a1, gx.sink + 0.05, gpu.y, gpu.z - gpu.l / 2 - 0.02, undefined, { bevel: 0.01 });
  kit.box(0.7, gpu.h + 0.6, 0.1, "powder", 0x2a2b2e, gx.sink + 0.05, gpu.y, inBack + 0.05, undefined, { bevel: 0.03 });
  kit.box(0.6, 0.06, 0.55, "powder", 0x2a2b2e, gx.sink + 0.05, gpu.y - gpu.h / 2 - 0.04, inBack + 0.38, undefined, { bevel: 0.02 });
  kit.box(gx.back - bFace - 0.04, 0.025, 0.42, "matte", 0x101011, (gx.back + bFace) / 2, inBottom + 0.92, gpu.z - 0.4, undefined, { bevel: 0.008 });

  /* --- cubierta de la fuente (con rejilla y placa con franja naranja) y cables mallados --- */
  const shroudTop = inBottom + 0.8;
  const shroudFront = CZ + 1.9;
  kit.box(glassX - 0.07 - innerL, shroudTop - inBottom, shroudFront - inBack, "powder", 0x1b1b1d, (innerL + glassX - 0.07) / 2, (shroudTop + inBottom) / 2, (shroudFront + inBack) / 2, undefined, { bevel: 0.06 });
  for (let i = 0; i < 8; i++) kit.box(0.06, 0.02, 0.55, "matte", 0x0b0b0c, innerL + 0.43 + i * 0.3, shroudTop + 0.004, shroudFront - 0.45, undefined, { bevel: 0.008 });
  kit.box(0.02, 0.16, 1.0, "chrome", 0xbdbab3, glassX - 0.065, (shroudTop + inBottom) / 2 + 0.06, CZ - 0.5, undefined, { bevel: 0.008 });
  kit.box(0.022, 0.03, 1.0, "plastic", 0xd97757, glassX - 0.064, (shroudTop + inBottom) / 2 - 0.08, CZ - 0.5, undefined, { bevel: 0.006 });
  {
    // 24 pines: sale por la bandeja junto al borde de la placa, se abre en curva y entra en el conector (con un peine naranja).
    const strands = quality === "baja" ? 3 : 6;
    const cy = CY + 0.7;
    for (let i = 0; i < strands; i++) {
      const o = (i - (strands - 1) / 2) * (0.45 / strands);
      sleeve([V(innerL + 0.03, cy + o, CZ + 1.9), V(innerL + 0.58, cy + o, CZ + 1.92), V(innerL + 0.88, cy + o, CZ + 1.6), V(innerL + 0.68, cy + o, CZ + 1.25), V(bFace + 0.17, cy + o, CZ + 1.25)], 0.032, 0xe9e4d7, 28, 6);
    }
    kit.box(0.16, 0.48, 0.16, "plastic", 0x111112, bFace + 0.08, cy, CZ + 1.25, undefined, { bevel: 0.02 });
    kit.box(0.12, 0.52, 0.08, "plastic", 0xd97757, innerL + 0.87, cy, CZ + 1.6, undefined, { bevel: 0.02 });
    // CPU (8 pines): baja de la esquina de arriba, por detrás de los ventiladores del radiador.
    for (let i = 0; i < (quality === "baja" ? 2 : 4); i++) {
      const o = (i - 1.5) * 0.07;
      sleeve([V(innerL + 0.03, inTop - 0.25 + o * 0.3, CZ - 2.0), V(innerL + 0.38, inTop - 0.28, CZ - 2.15 + o), V(innerL + 0.33, inTop - 0.45, CZ - 2.45 + o), V(bFace + 0.08, inTop - 0.55, CZ - 2.5 + o)], 0.028, 0x161617, 20, 6);
    }
  }

  /* --- luces RGB: anillos y tiras continuas en una sola malla; la u de cada vértice es su tono y el color, su intensidad --- */
  const ledParts: THREE.BufferGeometry[] = [];
  /**
   * Fija el tono de cada vértice de una pieza de luz (u0 + du · su coordenada de textura `axis`: 0 = la u, que en un toro da
   * la vuelta; 1 = la v, que en una píldora va a lo largo) y su intensidad (`gain`).
   */
  const led = (geo: THREE.BufferGeometry, u0: number, du: number, gain: number, axis: 0 | 1 = 0) => {
    const uv = geo.getAttribute("uv");
    const n = geo.getAttribute("position").count;
    const col = new Float32Array(n * 3).fill(gain);
    for (let i = 0; i < n; i++) uv.setXY(i, u0 + (axis === 0 ? uv.getX(i) : uv.getY(i)) * du, 0.5);
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    ledParts.push(geo);
  };
  // Anillo de la bomba (mira al cristal) y barras de la RAM (el arcoíris corre a lo largo de cada una).
  led(new THREE.TorusGeometry(0.5, 0.045, 6, 48).rotateY(Math.PI / 2).translate(pump.x + 0.29, pump.y, pump.z), 0, 1, 1.2);
  ramZ.forEach((z, i) => led(new THREE.CapsuleGeometry(0.035, 1.7, 4, 8).translate(bFace + 0.53, pump.y, z), 0.1 + i * 0.06, 0.3, 1.1, 1));
  // Franja de luz sobre el canto de arriba de la gráfica (se ve desde arriba a través del cristal).
  led(new THREE.CapsuleGeometry(0.03, gpu.l - 0.7, 4, 8).rotateX(Math.PI / 2).translate(gx.sink + 0.06, gpu.y + gpu.h / 2 + 0.02, gpu.z), 0.6, 0.32, 1, 1);
  // Ventiladores del frente: aro sobre la cara del marco y aro del cubo; cada uno con la vuelta entera del arcoíris.
  const fanY = [inBottom + 1.05, inBottom + 3.05, inBottom + 5.05];
  const fanZ = front - 0.62;
  fanY.forEach((fy, f) => {
    led(new THREE.TorusGeometry(0.82, 0.035, 6, 56).translate(CX, fy, fanZ + 0.09), f * 0.12, 1, 1.15);
    led(new THREE.TorusGeometry(0.21, 0.022, 5, 28).translate(CX, fy, fanZ + 0.1), f * 0.12 + 0.5, 1, 1);
  });
  // Aros de los ventiladores de la gráfica (sobre el borde de cada hueco) y de los del radiador (miran abajo).
  gpuFanZ.forEach((z, f) => led(new THREE.TorusGeometry(0.5, 0.022, 5, 40).rotateY(Math.PI / 2).translate(gx.plate + 0.05, gpu.y, z), 0.3 + f * 0.1, 1, 1));
  const radFanZ = [rad.z - 0.84, rad.z + 0.84];
  const radFanY = radLow - 0.15;
  radFanZ.forEach((z, f) => led(new THREE.TorusGeometry(0.7, 0.03, 5, 44).rotateX(Math.PI / 2).translate(rad.x, radFanY - 0.16, z), 0.7 + f * 0.1, 1, 1));
  const hueTex = kit.own(hueTexture(0.85, 0.52));
  const ledMat = kit.own(new THREE.MeshBasicMaterial({ map: hueTex, vertexColors: true, toneMapped: false }));
  kit.glow(kit.mesh(fuse(ledParts, ["position", "normal", "uv", "color"]), ledMat, 0, 0, 0, undefined, false, false));
  ledParts.forEach((g) => g.dispose());

  /* --- ventiladores: marco con su hueco redondo y rotor (cubo y aspas curvas) --- */
  // Aspa: un perfil de ala redondeado, extruido fino con canto suave, con paso (inclinada) y un poco de curva.
  const wing = new THREE.Shape();
  wing.moveTo(-0.09, 0.16);
  wing.bezierCurveTo(-0.2, 0.36, -0.2, 0.66, -0.02, 0.8);
  wing.bezierCurveTo(0.12, 0.86, 0.22, 0.72, 0.2, 0.56);
  wing.bezierCurveTo(0.17, 0.4, 0.1, 0.26, 0.08, 0.16);
  wing.closePath();
  // Fuera de alta, menos tramos en el perfil del aspa y en el cubo (la mitad de triángulos; en un móvil no se distingue).
  const fine = kit.relief;
  const bladeGeo = new THREE.ExtrudeGeometry(wing, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: fine ? 6 : 3 });
  bladeGeo.translate(0, 0, -0.01);
  const rotorParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) rotorParts.push(bladeGeo.clone().rotateY(0.45).rotateZ((i / 9) * Math.PI * 2));
  rotorParts.push(new THREE.CylinderGeometry(0.2, 0.2, 0.12, fine ? 28 : 16).rotateX(Math.PI / 2));
  rotorParts.push(new THREE.SphereGeometry(0.2, fine ? 28 : 16, fine ? 10 : 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(Math.PI / 2).translate(0, 0, 0.06));
  const rotorGeo = kit.own(fuse(rotorParts));
  rotorParts.forEach((g) => g.dispose());
  bladeGeo.dispose();
  // Marco: un cuadrado de esquinas redondeadas con el hueco circular, extruido y con canto biselado (los tres caben justos).
  const frame = new THREE.Shape();
  const FS = 0.93;
  const FR = 0.2;
  frame.moveTo(-FS + FR, -FS);
  frame.lineTo(FS - FR, -FS);
  frame.absarc(FS - FR, -FS + FR, FR, -Math.PI / 2, 0, false);
  frame.lineTo(FS, FS - FR);
  frame.absarc(FS - FR, FS - FR, FR, 0, Math.PI / 2, false);
  frame.lineTo(-FS + FR, FS);
  frame.absarc(-FS + FR, FS - FR, FR, Math.PI / 2, Math.PI, false);
  frame.lineTo(-FS, -FS + FR);
  frame.absarc(-FS + FR, -FS + FR, FR, Math.PI, Math.PI * 1.5, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.8, 0, Math.PI * 2, true);
  frame.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(frame, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 14 });
  frameGeo.translate(0, 0, -0.11);
  const screw = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16).rotateX(Math.PI / 2);
  fanY.forEach((fy) => {
    const fz = fanZ - 0.07;
    kit.put(frameGeo, "plastic", 0x191817, CX, fy, fz);
    for (const sx of [-0.76, 0.76]) for (const sy of [-0.76, 0.76]) kit.put(screw, "chrome", 0x2e2e30, CX + sx, fy + sy, fz + 0.17);
  });
  // Soporte de los ventiladores del frente: sus dos costados tapan el hueco entre los marcos y el chasis.
  for (const sx of [-1, 1]) kit.box(0.34, top - 0.34 - inBottom, 0.04, "powder", 0x18181a, CX + sx * (W / 2 - 0.47), (top - 0.34 + inBottom) / 2, fanZ - 0.24, undefined, { bevel: 0.01 });
  // Los del radiador, bajo él y mirando abajo (el marco, algo más pequeño).
  radFanZ.forEach((z) => kit.put(frameGeo, "plastic", 0x191817, rad.x, radFanY, z, undefined, { rx: Math.PI / 2, sx: 0.85, sy: 0.85 }));
  frameGeo.dispose();
  screw.dispose();
  // Rotores: una malla instanciada (tres del frente, tres de la gráfica, dos del radiador).
  type Rotor = { p: THREE.Vector3; q: THREE.Quaternion; s: number; speed: number };
  const faceX = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2);
  const faceDown = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
  const rotors: Rotor[] = [
    ...fanY.map((fy, i) => ({ p: V(CX, fy, fanZ + 0.02), q: new THREE.Quaternion(), s: 0.86, speed: i % 2 ? 0.92 : 1 })),
    ...gpuFanZ.map((z, i) => ({ p: V(gx.fan, gpu.y, z), q: faceX.clone(), s: 0.52, speed: i % 2 ? 1.3 : 1.2 })),
    ...radFanZ.map((z, i) => ({ p: V(rad.x, radFanY - 0.02, z), q: faceDown.clone(), s: 0.73, speed: i % 2 ? 0.8 : 0.85 })),
  ];
  const rotorMesh = kit.instanced(rotorGeo, kit.mat("plastic", 0x242321), rotors.length, false, false);
  const spinQ = new THREE.Quaternion();
  const zAxis = V(0, 0, 1);
  const tmpQ = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const placeRotors = (spin: number) => {
    rotors.forEach((r, i) => {
      spinQ.setFromAxisAngle(zAxis, spin * r.speed + i * 0.7);
      tmpQ.copy(r.q).multiply(spinQ);
      rotorMesh.setMatrixAt(i, tmpM.compose(r.p, tmpQ, tmpS.setScalar(r.s)));
    });
    rotorMesh.instanceMatrix.needsUpdate = true;
  };
  placeRotors(0.5);

  /* --- frente de chapa microperforada --- */
  const perf = kit.own(perforatedTexture());
  const fw = right - left - 0.6 + 0.08;
  const fh = top - 0.34 - inBottom + 0.08;
  perf.repeat.set(fw / 0.32, fh / 0.32);
  const meshMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ color: 0x232326, map: perf, transparent: true, roughness: 0.5, metalness: 0.45, depthWrite: false })
      : new THREE.MeshLambertMaterial({ color: 0x232326, map: perf, transparent: true, depthWrite: false }),
  );
  const frontMesh = kit.mesh(new THREE.PlaneGeometry(fw, fh), meshMat, CX, (top - 0.34 + inBottom) / 2, front - 0.16, undefined, false, false);
  // Antes que el resto de transparentes: lo que haya delante (nieve, vapor, brillos) se pinta encima; lo de detrás lo tapa
  // el interior opaco.
  frontMesh.renderOrder = -1;

  /* --- lateral de cristal templado: banda serigrafiada en el borde, tornillos de mano y el cristal --- */
  const gz = frontIn - inBack;
  const gh = inTop - inBottom;
  const gzc = (frontIn + inBack) / 2;
  const gyc = (inTop + inBottom) / 2;
  const frit = 0x0b0b0c;
  kit.box(0.01, 0.24, gz, "matte", frit, glassX - 0.012, inTop - 0.12, gzc, undefined, { bevel: 0.004 });
  kit.box(0.01, 0.24, gz, "matte", frit, glassX - 0.012, inBottom + 0.12, gzc, undefined, { bevel: 0.004 });
  kit.box(0.01, gh, 0.24, "matte", frit, glassX - 0.012, gyc, inBack + 0.12, undefined, { bevel: 0.004 });
  kit.box(0.01, gh, 0.24, "matte", frit, glassX - 0.012, gyc, frontIn - 0.12, undefined, { bevel: 0.004 });
  const thumb = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 20).rotateZ(Math.PI / 2);
  const washer = new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20).rotateZ(Math.PI / 2);
  for (const y of [inBottom + 0.12, inTop - 0.12]) {
    for (const z of [inBack + 0.12, frontIn - 0.12]) {
      kit.put(washer, "rubber", 0x0f0f10, glassX + 0.012, y, z);
      kit.put(thumb, "chrome", 0xbfbcb5, glassX + 0.055, y, z);
    }
  }
  thumb.dispose();
  washer.dispose();
  const glassMat = kit.own(
    kit.pbr
      ? new THREE.MeshPhysicalMaterial({
          color: 0x101317,
          metalness: 0,
          roughness: 0.02,
          ior: 1.5,
          specularIntensity: 0.6,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.ConstantColorFactor,
        })
      : new THREE.MeshLambertMaterial({ color: 0x9aa8b4, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  // El ahumado: lo de detrás pasa a algo más de la mitad, con un pelín de azul.
  glassMat.blendColor.setRGB(0.56, 0.6, 0.64);
  const sideGlass = kit.mesh(new THREE.PlaneGeometry(gz + 0.08, gh + 0.08), glassMat, glassX, gyc, gzc, undefined, false, false);
  sideGlass.rotation.y = Math.PI / 2;
  sideGlass.renderOrder = -1;

  /* --- pegatinas: vinilos troquelados de un atlas, colocados a mano para que ninguna pise a otra ---
     Antes eran cajitas al azar con la cara de arriba a la misma altura: se solapaban y, donde coincidían, parpadeaban
     (z-fighting) mezclando colores. Ahora cada una es un plano recortado por su alfa, separado de la chapa con
     `polygonOffset` y un poco más alto que la anterior. */
  const [cols, rows] = STICKER_GRID;
  const decal = (cell: number, size: number, place: (g: THREE.PlaneGeometry) => void) => {
    const g = new THREE.PlaneGeometry(size, size);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const col = cell % cols;
    const row = Math.floor(cell / cols);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / cols, (rows - 1 - row + uv.getY(k)) / rows);
    place(g);
    return g;
  };
  const srand = rng(21);
  const decals: THREE.BufferGeometry[] = [];
  // Tapa (se ve desde arriba): [celda, x, z, lado]. Separadas más que la suma de sus radios.
  const lid: readonly (readonly [number, number, number, number])[] = [
    [0, -0.55, 1.6, 0.95],
    [1, 0.6, 0.9, 0.8],
    [2, -0.45, 0.2, 0.75],
    [3, 0.5, -0.6, 0.85],
    [4, -0.4, -1.5, 0.7],
    [5, 0.55, -2.1, 0.65],
  ];
  lid.forEach(([cell, dx, dz, size], i) => {
    decals.push(decal(cell, size, (g) => g.rotateX(-Math.PI / 2).rotateY((srand() - 0.5) * 1.1).translate(CX + dx, top + 0.004 + i * 0.002, CZ + dz)));
  });
  // Franja inferior del frente y del lateral: pequeñas y en fila, con aire entre ellas.
  const stripY = base + 0.215;
  [6, 7, 3].forEach((cell, i) => {
    decals.push(decal(cell, 0.38, (g) => g.rotateZ((srand() - 0.5) * 0.3).translate(CX - 0.8 + i * 0.8, stripY, front + 0.004)));
  });
  [2, 0].forEach((cell, i) => {
    decals.push(decal(cell, 0.38, (g) => g.rotateZ((srand() - 0.5) * 0.3).rotateY(Math.PI / 2).translate(right + 0.004, stripY, CZ - 1.2 + i * 1.6)));
  });
  const stickerGeo = fuse(decals, ["position", "normal", "uv"]);
  decals.forEach((g) => g.dispose());
  const atlas = kit.own(stickerAtlas());
  const vinyl = { map: atlas, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const stickerMat = kit.own(kit.pbr ? new THREE.MeshStandardMaterial({ ...vinyl, roughness: 0.38, metalness: 0 }) : new THREE.MeshLambertMaterial(vinyl));
  kit.mesh(stickerGeo, stickerMat, 0, 0, 0, undefined, false, true);

  // Brillo suave frente a cada ventilador (se nota sobre todo de noche).
  const halo = kit.glowPoints(new Float32Array(fanY.flatMap((fy) => [CX, fy, front + 0.35])), 3.6, 0xffffff);

  /* --- animación: el arcoíris corre moviendo el mapa; los rotores giran --- */
  let bright = 0.9;
  let spin = 0.5;
  const paint = (t: number) => {
    hueTex.offset.x = (t * 0.22) % 1;
    ledMat.color.setScalar(bright);
  };
  paint(1.2);

  return {
    update(t, dt) {
      if (!still) {
        spin += dt * 7.5;
        placeRotors(spin);
      }
      paint(t);
    },
    night(k) {
      const on = ctx.portada?.luces.torre ?? 1;
      bright = lerp(0.9, 1.35, k) * on;
      halo.material.opacity = (0.04 + k * 0.5) * on;
      if (still) paint(1.2);
    },
  };
}
