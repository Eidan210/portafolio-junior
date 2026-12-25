/**
 * El entorno del diorama: todo lo que rodea al escritorio. Nada es una rejilla de cubos: cada pieza es una superficie
 * continua con normales suaves, y el detalle fino (veta, trenzado, briznas, corteza) lo ponen texturas procedurales.
 *
 *  - `buildTerrain`: el prado es UNA malla continua (relieve suave hacia el horizonte, sin escalones ni juntas), con el
 *    color en los vértices a gran escala y una textura orgánica de briznas y manchas encima; hierba de cuchillas curvas que
 *    se mecen con el viento, en matas que siguen un ruido (más densas junto a la tarima y al pie del árbol), flores en 3D
 *    (margaritas y amapolas con tallo, hojas y corola) y piedras redondeadas medio hundidas, con musgo las del pie del árbol.
 *  - `buildDeck`: la tarima de tablas largas de punta a punta, cada una con su trozo de veta (relieve y rugosidad), juntas
 *    y bisel, tornillos de cabeza en cruz en las vigas y la alfombra trenzada ovalada: una sola superficie con el canto enrollado, el trenzado
 *    en espiral pintado por filas y flecos finos alrededor.
 *  - `buildTree`: tronco torneado con base acampanada y corteza con relieve, que sube afinándose por dentro de la copa, y
 *    raíces que se hunden en el suelo. La copa es solo ramas y hojas: una rama principal hacia cada lóbulo, secundarias en
 *    abanico hacia la piel de hojas y una ramilla por racimo, con miles de hojas instanciadas (curvas, recortadas por una
 *    textura alfa pintada, en verdes de bosque, oliva y brotes claros) que tiemblan, se sombrean como un volumen y dejan
 *    pasar algo de sol a contraluz. En temporada, bolas lacadas con casquillo metidas entre las hojas, estrella facetada de
 *    oro y microluces en hilo de cobre, enrolladas en las ramas y entre las hojas. El columpio de neumático cuelga de su rama.
 *  - `buildGarland`: guirnalda de curva catenaria entre dos postes de madera: cable trenzado, portalámparas con pinza y
 *    bombillas de vela con su filamento, cada una encendida por separado.
 *  - `buildGifts`: cajas de regalo redondeadas con papel estampado y cinta satinada con lazo de dos lazadas (temporada).
 *  - `buildFx`: nieve de copos suaves (o, fuera de temporada, hojas), mariposas de día y luciérnagas de noche.
 *
 * Las piezas fijas van al acumulador del kit (una malla por material); lo repetido (hierba, flores, hojas, bolas, bombillas,
 * flecos) son `InstancedMesh`. Cada función devuelve su `update`/`night` para que `world.ts` los llame en el bucle.
 */
import * as THREE from "three";
import type { Ctx, Part } from "@/scene/ctx";
import { KEEP, cableGeometry, clamp01, displace, fbm3, fuse, helixAround, lerp, makeNoise, makeNoise3, mix, rng, roundedBox, shade, smooth, smoothNormals, taperTube, deCercaALejos } from "@/scene/kit";
import { DECK, GIFTS, RUG, TREE } from "@/scene/layout";
import { braidMaps, giftPaperTexture, leafMaps, meadowMaps, screwHeadTexture } from "@/scene/textures";

/* ---------- suelo ---------- */

const X0 = -48;
const X1 = 48;
const Z0 = -44;
const Z1 = 40;
const GREENS = [0x78ad52, 0x7db356, 0x86bb5e, 0x8bbf60, 0x93c566] as const;

/** La zona del escritorio (tarima, alfombra, silla, regalos, árbol): ahí no crece hierba y el suelo es plano. */
export const blocked = (x: number, z: number) =>
  (x > DECK.x0 - 0.3 && x < DECK.x1 + 0.3 && z > DECK.z0 - 0.3 && z < DECK.z1 + 0.5) || (x > TREE.x - 7 && z < TREE.z + 11);

/** Verde del prado para un valor en [0, 1]: mezcla continua de la paleta (sin saltos de color entre zonas). */
export const greenAt = (t: number) => {
  const f = clamp01(t) * (GREENS.length - 1);
  const i = Math.min(GREENS.length - 2, Math.floor(f));
  return mix(GREENS[i] ?? 0x86bb5e, GREENS[i + 1] ?? 0x86bb5e, f - i);
};

/**
 * Inicio del cálculo de la normal sin darle la vuelta en la cara de atrás: hierba y hojas son láminas finas que dejan pasar
 * la luz, así que las dos caras se iluminan con la normal del haz (si no, el envés queda casi negro). Va expandido porque
 * `onBeforeCompile` ve el shader con los `#include` aún sin resolver.
 */
const FRONT_NORMAL = THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", "");

/**
 * Material con la hierba mecida por el viento: la punta de cada cuchilla se desplaza con el tiempo y la posición. Las dos
 * caras de la cuchilla usan la misma normal (casi hacia arriba): la hierba se ilumina pareja, sin reversos negros.
 */
export function swayPatch(material: THREE.Material, time: { value: number }, amount: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float bend = position.y * position.y;
      float sw = sin(uTime * 1.5 + ip.x * 0.55 + ip.z * 0.4) + 0.5 * sin(uTime * 2.7 + ip.x * 1.1 - ip.z * 0.8);
      transformed.x += sw * ${amount.toFixed(3)} * bend;
      transformed.z += cos(uTime * 1.3 + ip.z * 0.5) * ${(amount * 0.5).toFixed(3)} * bend;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", FRONT_NORMAL);
  };
  material.customProgramCacheKey = () => `sway${amount}`;
}

/** El cristal de color brilla con su propio color (el de cada instancia) por la luz de dentro: emisión = color × `glow`. */
function colorGlow<M extends THREE.Material>(material: M, glow: { value: number }): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = `uniform float uGlow;\n${shader.fragmentShader}`.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n#ifdef USE_COLOR\n  totalEmissiveRadiance += vColor.rgb * uGlow;\n#endif",
    );
  };
  material.customProgramCacheKey = () => "colorglow";
  return material;
}

/**
 * Cuchilla de hierba: tira que se afina hasta la punta y se curva hacia delante (`rows − 1` tramos). El color de los vértices
 * multiplica el verde de cada mata: de la raíz (en sombra, verde frío) a la punta (al sol, con un punto amarillo).
 */
export function bladeGeometry(rows = 4): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r < rows; r++) {
    const u = r / (rows - 1);
    const w = 0.075 * Math.pow(1 - u, 0.85) + 0.004;
    const z = 0.24 * u * u;
    // Normal de la cuchilla (mira a +z, inclinada por la curva) mezclada con «arriba».
    const n = new THREE.Vector3(0, -0.48 * u, 1).normalize().multiplyScalar(0.35).add(new THREE.Vector3(0, 0.65, 0)).normalize();
    const k = Math.pow(u, 0.8);
    const tint = [lerp(0.42, 1.16, k), lerp(0.5, 1.1, k), lerp(0.4, 0.8, k)] as const;
    for (const sx of [-1, 1]) {
      pos.push(sx * w, u, z);
      nor.push(n.x, n.y, n.z);
      col.push(...tint);
    }
    if (r > 0) {
      const a = (r - 1) * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Cabeza de flor: `petals` pétalos redondeados en una sola superficie que se curva en copa hacia la punta (`cup`: lo que sube
 * el borde). La margarita, ocho pétalos finos y una copa leve; la amapola, cinco anchos en una copa honda.
 */
export function flowerGeometry(petals: number, inner: number, outer: number, sharp: number, cup: number, RINGS = 2): THREE.BufferGeometry {
  const SEG = petals * 6;
  const pos: number[] = [0, 0.02, 0];
  const idx: number[] = [];
  const reach = inner + outer;
  const outline = (a: number) => inner + outer * Math.pow(Math.abs(Math.cos((a * petals) / 2)), sharp);
  for (let ring = 1; ring <= RINGS; ring++) {
    const f = ring / RINGS;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const r = outline(a) * f;
      pos.push(Math.cos(a) * r, cup * (r / reach) ** 2, Math.sin(a) * r);
    }
  }
  for (let i = 0; i < SEG; i++) idx.push(0, 1 + ((i + 1) % SEG), 1 + i);
  for (let ring = 1; ring < RINGS; ring++) {
    const a0 = 1 + (ring - 1) * SEG;
    const a1 = 1 + ring * SEG;
    for (let i = 0; i < SEG; i++) {
      const j = (i + 1) % SEG;
      idx.push(a0 + i, a0 + j, a1 + j, a0 + i, a1 + j, a1 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTerrain(ctx: Ctx): Part & { heightAt: (x: number, z: number) => number } {
  const { kit, scene, rand, quality } = ctx;
  const noise = makeNoise(5);
  const micro = makeNoise(9);
  const tone = makeNoise(17);
  const dens = makeNoise(13);

  /** Distancia a la zona protegida (donde el suelo es plano): el escritorio y el pie del árbol. */
  const protDist = (x: number, z: number) => {
    const rx = Math.max(DECK.x0 - 2 - x, 0, x - (DECK.x1 + 3));
    const rz = Math.max(DECK.z0 - 3 - z, 0, z - (DECK.z1 + 3));
    return Math.min(Math.hypot(rx, rz), Math.max(0, Math.hypot(x - TREE.x, z - TREE.z) - 6));
  };
  /**
   * Relieve continuo: fuera de la zona de juego el prado se ondula en colinas suaves hacia el horizonte (un máximo suave con
   * 0, sin pliegue), y cerca de la tarima apenas respira. Sin escalones: es la misma función que dibuja la malla.
   */
  const heightAt = (x: number, z: number) => {
    const dx = Math.max(DECK.x0 - 4 - x, 0, x - (DECK.x1 + 9));
    const dz = Math.max(DECK.z0 - 19 - z, 0, z - (DECK.z1 + 5));
    const far = smooth(3, 24, Math.hypot(dx, dz));
    const n = noise(x * 0.085, z * 0.085) * 0.65 + noise(x * 0.21 + 9, z * 0.21 - 4) * 0.35;
    const v = ((n - 0.3) * far * 11) / 4;
    const hill = v > 0 ? (v * v) / (v + 0.15) : 0;
    const ripple = (micro(x * 0.3, z * 0.3) - 0.5) * 0.18 * smooth(0, 5, protDist(x, z));
    return hill + ripple;
  };

  const segX = quality === "alta" ? 120 : quality === "media" ? 96 : 64;
  const segZ = Math.round((segX * (Z1 - Z0)) / (X1 - X0));
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, segX, segZ).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = x <= X0 + 1e-3 || x >= X1 - 1e-3 || z <= Z0 + 1e-3 || z >= Z1 - 1e-3;
    const y = edge ? -1.5 : heightAt(x, z);
    pos.setY(i, y);
    uv.setXY(i, x, z);
    // Color a gran escala: los verdes se funden por un ruido lento, con claros más secos y las lomas algo más claras.
    let rgb = greenAt(tone(x * 0.045 + 3, z * 0.045 - 7) * 1.25 - 0.12);
    const dry = dens(x * 0.11 - 11, z * 0.11 + 5);
    rgb = mix(rgb, 0xa9bb62, smooth(0.6, 0.85, dry) * 0.35);
    const lush = noise(x * 0.16 + 21, z * 0.16 - 13);
    rgb = mix(rgb, 0x5f9a45, smooth(0.62, 0.9, lush) * 0.3);
    const k = 1.06 + Math.min(1.5, y) * 0.05 - (1 - smooth(0, 2.2, protDist(x, z) + 1.2)) * 0.06;
    c.setHex(shade(rgb, k));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const meadow = meadowMaps();
  for (const t of [meadow.map, meadow.bump]) if (t) kit.own(t);
  const groundMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ vertexColors: true, map: meadow.map ?? null, bumpMap: kit.relief ? (meadow.bump ?? null) : null, bumpScale: meadow.bumpScale ?? 1, roughness: 0.96, metalness: 0 })
      : new THREE.MeshLambertMaterial({ vertexColors: true, map: meadow.map ?? null }),
  );
  const ground = new THREE.Mesh(kit.own(geo), groundMat);
  ground.name = "terrain";
  ground.receiveShadow = true;
  scene.add(ground);

  /* --- hierba: matas de cuchillas curvas, más densas donde el ruido lo pide, junto a la tarima y al pie del árbol --- */
  const time = { value: 0 };
  const blade = kit.own(bladeGeometry(quality === "alta" ? 5 : 4));
  const grassMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  swayPatch(grassMat, time, 0.17);
  const clusters = quality === "alta" ? 1500 : quality === "media" ? 700 : 120;
  type Blade = { x: number; y: number; z: number; h: number; w: number; yaw: number; tx: number; tz: number; rgb: number };
  const blades: Blade[] = [];
  // Los regalos que van en el suelo, al pie del árbol (la hierba no los tapa).
  const gifts = GIFTS.filter((g) => g[5] === 0).map((g) => [g[0], g[1]] as const);
  const addCluster = (cx: number, cz: number, tallChance: number) => {
    const n = (quality === "alta" ? 4 : 3) + Math.floor(rand() * 3);
    const tall = rand() > 1 - tallChance;
    const base = shade(greenAt(tone(cx * 0.045 + 3, cz * 0.045 - 7) * 1.25 - 0.12), 0.86 + rand() * 0.24);
    for (let k = 0; k < n; k++) {
      const x = cx + (rand() - 0.5) * 0.8;
      const z = cz + (rand() - 0.5) * 0.8;
      blades.push({
        x,
        y: heightAt(x, z) - 0.02,
        z,
        h: (tall ? 1.0 : 0.45) + rand() * (tall ? 0.8 : 0.55),
        w: 0.85 + rand() * 0.5,
        yaw: rand() * Math.PI * 2,
        tx: (rand() - 0.5) * 0.35,
        tz: (rand() - 0.5) * 0.35,
        rgb: shade(base, 0.9 + rand() * 0.2),
      });
    }
  };
  for (let i = 0, tries = 0; i < clusters && tries < clusters * 5; tries++) {
    const cx = (rand() - 0.5) * 80;
    const cz = -29 + rand() * 64;
    if (blocked(cx, cz)) continue;
    // Matas: el ruido decide dónde se agrupan (claros y rodales, no una lluvia uniforme).
    if (rand() > 0.3 + dens(cx * 0.12, cz * 0.12) * 0.95) continue;
    addCluster(cx, cz, 0.1);
    i++;
  }
  // Borde de la tarima: la hierba crece pegada a las tablas, algo más alta.
  const edgeN = Math.round(clusters * 0.1);
  for (let i = 0; i < edgeN; i++) {
    const side = i % 4;
    const cx = side < 2 ? DECK.x0 + rand() * (DECK.x1 - DECK.x0) : side === 2 ? DECK.x0 - 0.6 - rand() * 0.6 : DECK.x1 + 0.6 + rand() * 0.6;
    const cz = side === 0 ? DECK.z0 - 0.5 - rand() * 0.6 : side === 1 ? DECK.z1 + 0.8 + rand() * 0.6 : DECK.z0 + rand() * (DECK.z1 - DECK.z0);
    if (cx > TREE.x - 7 && cz < TREE.z + 11) continue;
    addCluster(cx, cz, 0.3);
  }
  // Al pie del árbol, entre las raíces (sin tapar los regalos).
  for (let i = 0; i < Math.round(clusters * 0.05); i++) {
    const a = rand() * Math.PI * 2;
    const r = 3.6 + rand() * 1.8;
    const cx = TREE.x + Math.cos(a) * r;
    const cz = TREE.z + Math.sin(a) * r;
    if (gifts.some(([gx, gz]) => Math.hypot(cx - gx, cz - gz) < 2.2)) continue;
    addCluster(cx, cz, 0.35);
  }
  const grass = kit.instanced(blade, grassMat, blades.length, false, true);
  grass.name = "grass";
  {
    const o = new THREE.Object3D();
    const cc = new THREE.Color();
    blades.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(b.tx, b.yaw, b.tz);
      o.scale.set(b.w, b.h, b.w);
      o.updateMatrix();
      grass.setMatrixAt(i, o.matrix);
      grass.setColorAt(i, cc.setHex(b.rgb));
    });
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  }

  /* --- flores silvestres: margaritas y amapolas, cada una con su tallo, dos hojas, la corola en copa y el centro --- */
  {
    const count = quality === "alta" ? 150 : quality === "media" ? 84 : 16;
    type Spot = { x: number; z: number; h: number; tint: number; poppy: boolean };
    const spots: Spot[] = [];
    const daisyTints = [0xffffff, 0xffffff, 0xfff4d6, 0xffe27a, 0xffc4d8, 0xd9c8ff];
    const poppyTints = [0xe8402f, 0xdd3a2a, 0xf0662e, 0xe8502f];
    for (let i = 0, tries = 0; i < count && tries < count * 10; tries++) {
      const x = (rand() - 0.5) * 76;
      const z = -26 + rand() * 58;
      if (blocked(x, z)) continue;
      // En grupitos donde la hierba es más densa; las amapolas, en sus propios rodales.
      const d = dens(x * 0.12, z * 0.12);
      if (rand() > 0.25 + d) continue;
      const poppy = quality !== "baja" && tone(x * 0.09 + 40, z * 0.09 - 12) > 0.62;
      const tints = poppy ? poppyTints : daisyTints;
      spots.push({ x, z, h: (poppy ? 1.1 : 0.9) + rand() * 0.9, tint: tints[Math.floor(rand() * tints.length)] ?? 0xffffff, poppy });
      i++;
    }
    const stemGeo = kit.own(new THREE.CylinderGeometry(0.022, 0.034, 1, 5, 1, true).translate(0, 0.5, 0));
    const stems = kit.instanced(stemGeo, kit.mat("leaf", 0x5f9a45), spots.length, false, true);
    // Hoja del tallo: lanceolada, plana, con la base en el tallo y la punta hacia −z (luego se levanta).
    const leafOutline = new THREE.Shape();
    leafOutline.moveTo(0, 0);
    leafOutline.quadraticCurveTo(0.11, 0.2, 0, 0.46);
    leafOutline.quadraticCurveTo(-0.11, 0.2, 0, 0);
    const leafGeo = kit.own(new THREE.ShapeGeometry(leafOutline, 4).rotateX(-Math.PI / 2));
    const leaves = kit.instanced(leafGeo, kit.mat("leaf", 0x6aa44a, { side: THREE.DoubleSide }), spots.length * 2, false, true);
    const daisies = spots.filter((p) => !p.poppy);
    const poppies = spots.filter((p) => p.poppy);
    const daisyGeo = kit.own(flowerGeometry(8, 0.16, 0.34, 0.55, 0.11));
    const poppyGeo = kit.own(flowerGeometry(5, 0.2, 0.26, 0.32, 0.3, 3));
    const headMat = kit.mat("matte", 0xffffff, { side: THREE.DoubleSide });
    const daisyHeads = kit.instanced(daisyGeo, headMat, daisies.length, false, true);
    const poppyHeads = kit.instanced(poppyGeo, headMat, Math.max(1, poppies.length), false, true);
    poppyHeads.count = poppies.length;
    const centerGeo = kit.own(new THREE.SphereGeometry(0.15, 8, 5).scale(1, 0.6, 1));
    const centers = kit.instanced(centerGeo, kit.mat("matte", 0xffffff), spots.length, false, true);
    const o = new THREE.Object3D();
    const cc = new THREE.Color();
    let di = 0;
    let pi = 0;
    spots.forEach((s, i) => {
      const y = heightAt(s.x, s.z) - 0.02;
      const tilt = (rand() - 0.5) * 0.3;
      o.position.set(s.x, y, s.z);
      o.rotation.set(tilt, rand() * 6.28, tilt * 0.6);
      o.scale.set(0.9, s.h, 0.9);
      o.updateMatrix();
      stems.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 2; k++) {
        o.position.set(s.x, y + s.h * (0.28 + k * 0.22), s.z);
        o.rotation.set(0.55 + rand() * 0.35, rand() * 6.28 + k * Math.PI, 0, "YXZ");
        o.scale.setScalar(0.8 + rand() * 0.5);
        o.updateMatrix();
        leaves.setMatrixAt(i * 2 + k, o.matrix);
      }
      o.scale.set(1, 1, 1);
      o.position.set(s.x, y + s.h * 0.98, s.z);
      o.rotation.set(0.35 + tilt, rand() * 6.28, tilt);
      o.updateMatrix();
      if (s.poppy) {
        poppyHeads.setMatrixAt(pi, o.matrix);
        poppyHeads.setColorAt(pi++, cc.setHex(s.tint));
      } else {
        daisyHeads.setMatrixAt(di, o.matrix);
        daisyHeads.setColorAt(di++, cc.setHex(s.tint));
      }
      o.position.y += s.poppy ? 0.07 : 0.04;
      if (s.poppy) o.scale.set(0.8, 0.9, 0.8);
      o.updateMatrix();
      centers.setMatrixAt(i, o.matrix);
      centers.setColorAt(i, cc.setHex(s.poppy ? 0x2b1f26 : 0xf2b61f));
    });
    [stems, leaves, daisyHeads, poppyHeads, centers].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }

  /* --- piedras redondeadas, medio hundidas --- */
  {
    const count = quality === "alta" ? 38 : quality === "media" ? 22 : 8;
    const n3 = makeNoise3(19);
    const stoneGeo = kit.own(displace(new THREE.IcosahedronGeometry(0.5, quality === "baja" ? 1 : 2), (x, y, z) => fbm3(n3, x * 2.2, y * 2.2, z * 2.2, 2) * 0.09));
    const stones = kit.instanced(stoneGeo, kit.mat("stone", 0xffffff), count, true, true);
    const grays = [0x9b968d, 0x8a867e, 0xaaa59a, 0x7d7a72, 0xb2ab9c];
    const o = new THREE.Object3D();
    const cc = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x = (rand() - 0.5) * 76;
      let z = -24 + rand() * 56;
      // Unas cuantas junto a la tarima, como si las hubieran apartado del camino.
      if (i < 8) {
        const side = i % 4;
        x = side === 0 ? DECK.x0 - 1.4 + rand() * 1.0 : side === 1 ? DECK.x1 + 0.6 + rand() * 1.6 : DECK.x0 + 2 + rand() * (DECK.x1 - DECK.x0 - 4);
        z = side === 2 ? DECK.z1 + 1 + rand() * 1.2 : side === 3 ? DECK.z0 - 1.2 - rand() : DECK.z0 + 1 + rand() * (DECK.z1 - DECK.z0 - 2);
      } else if (blocked(x, z)) {
        z = DECK.z1 + 2 + rand() * 12;
      }
      const s = 0.5 + rand() * 0.9;
      o.position.set(x, heightAt(x, z) + s * 0.08, z);
      o.rotation.set(rand() * 0.5, rand() * 6.28, rand() * 0.5);
      o.scale.set(s * (0.9 + rand() * 0.5), s * (0.5 + rand() * 0.3), s * (0.9 + rand() * 0.5));
      o.updateMatrix();
      stones.setMatrixAt(i, o.matrix);
      stones.setColorAt(i, cc.setHex(grays[i % grays.length] ?? 0x9b968d));
      if (i < 8) kit.blob(x, heightAt(x, z), z, s * 0.9, s * 0.8, 0.6);
    }
    stones.instanceMatrix.needsUpdate = true;
    if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
    // Su propio material de profundidad para la sombra. El de three es uno solo para todo lo que proyecta sombra sin recorte
    // alfa, y estas piedras son lo único instanciado que lo usa: le cambiaban el modo dos veces por cuadro (de pieza suelta a
    // instancias y vuelta) y three reevaluaba su programa cada vez. Es el mismo material que three usaría, y three le copia
    // igual la cara, el alfa y el mapa: la sombra no cambia.
    if (kit.shadows) stones.customDepthMaterial = kit.own(new THREE.MeshDepthMaterial());

    // Al pie del árbol, en corro: piedras con musgo en la cara de arriba (más espeso en los huecos, ralo en las aristas).
    const nm = makeNoise3(31);
    const mosses = [0x587a2b, 0x67893a, 0x4e6d27];
    const ring = quality === "baja" ? 5 : 11;
    const gc = new THREE.Color();
    const mc = new THREE.Color();
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2 + rand() * 0.4;
      const r = 4.9 + rand() * 1.8;
      const x = TREE.x + Math.cos(a) * r;
      const z = TREE.z + Math.sin(a) * r;
      if (z > DECK.z0 - 0.8 || gifts.some(([gx, gz]) => Math.hypot(x - gx, z - gz) < 1.9)) continue;
      const s = 0.55 + rand() * 0.6;
      const geo = displace(new THREE.IcosahedronGeometry(0.5, quality === "baja" ? 1 : 2), (px, py, pz) => fbm3(nm, px * 2.4 + i, py * 2.4, pz * 2.4 - i, 2) * 0.1);
      geo.scale(s * (0.9 + rand() * 0.5), s * (0.45 + rand() * 0.25), s * (0.9 + rand() * 0.5)).rotateY(rand() * 6.28);
      const pos = geo.getAttribute("position");
      const nor = geo.getAttribute("normal");
      const colors = new Float32Array(pos.count * 3);
      gc.setHex(grays[i % grays.length] ?? 0x9b968d);
      for (let k = 0; k < pos.count; k++) {
        const grain = nm(pos.getX(k) * 3.1 + i, pos.getY(k) * 3.1, pos.getZ(k) * 3.1);
        const m = smooth(0.12, 0.62, nor.getY(k) + (grain - 0.5) * 0.9);
        mc.setHex(mosses[Math.floor(grain * 2.99)] ?? 0x587a2b);
        mc.lerpColors(gc, mc, m * 0.92);
        colors.set([mc.r, mc.g, mc.b], k * 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      kit.put(geo, "stone", KEEP, x, heightAt(x, z) + s * 0.05, z);
      geo.dispose();
      kit.blob(x, heightAt(x, z), z, s * 0.8, s * 0.7, 0.5);
    }
  }

  return {
    heightAt,
    update(t) {
      time.value = t;
    },
  };
}

/** Funde geometrías indexadas o no, sin atributos de color (bolas con casquillo, cabezas): posición, normal y uv. */
function mergeSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    uv.push(...(g.getAttribute("uv").array as Float32Array));
    p.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/** UV de un tubo en unidades: u alrededor (perímetro) y v a lo largo, para que la corteza corra a lo largo de la rama. */
function barkUv(geo: THREE.TubeGeometry, length: number, radius: number): THREE.TubeGeometry {
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * Math.PI * 2 * radius, uv.getX(i) * length);
  return geo;
}

/* ---------- tarima y alfombra ---------- */

export function buildDeck(ctx: Ctx): void {
  const { kit, rand, quality } = ctx;
  const WOODS = [0xc99a5e, 0xd2a46a, 0xbf8f54, 0xcaa066, 0xc4925a];
  const rows = Math.round(DECK.z1 - DECK.z0);
  const len = DECK.x1 - DECK.x0;
  const cx = (DECK.x0 + DECK.x1) / 2;
  // Vigas: una cada ~5,5 unidades. Las tablas se empalman a tope sobre una viga, en juntas alternas de fila en fila (como
  // se coloca una tarima de verdad), con 4 mm de holgura; cada tabla con su tono y su trozo de veta.
  const spans = Math.round(len / 5.5);
  const joists = Array.from({ length: spans + 1 }, (_, i) => DECK.x0 + 0.7 + (i * (len - 1.4)) / spans);
  const GAP = 0.04;
  type Screw = { x: number; z: number };
  const screws: Screw[] = [];
  for (let r = 0; r < rows; r++) {
    const zc = DECK.z0 + 0.5 + r;
    // Juntas de esta fila: cada 3 vigas, desfasadas una viga por fila (sin dos juntas seguidas en la misma viga).
    const cuts = joists.filter((_, j) => j > 0 && j < spans && (j + r) % 3 === 0);
    const edges = [DECK.x0 + 0.03, ...cuts, DECK.x1 - 0.03];
    for (let b = 0; b + 1 < edges.length; b++) {
      const a0 = (edges[b] ?? 0) + (b > 0 ? GAP / 2 : 0);
      const a1 = (edges[b + 1] ?? 0) - (b + 2 < edges.length ? GAP / 2 : 0);
      const tone = WOODS[(r * 7 + b * 3) % WOODS.length] ?? 0xc99a5e;
      kit.box(a1 - a0, 0.34, 0.92, "wood", shade(tone, 0.92 + rand() * 0.14), (a0 + a1) / 2, 0.17, zc, undefined, { bevel: 0.06, u0: rand() * 8, v0: rand() * 2 });
    }
    // Dos tornillos por tabla en cada viga; donde hay junta, dos a cada lado.
    for (const jx of joists) {
      const cut = cuts.includes(jx);
      for (const dx of cut ? [-0.16, 0.16] : [0]) for (const nz of [-0.27, 0.27]) screws.push({ x: jx + dx + (rand() - 0.5) * 0.05, z: zc + nz });
    }
  }
  // Entre tabla y tabla se ve la sombra de debajo, no el césped.
  kit.mesh(new THREE.PlaneGeometry(len, rows + 0.2).rotateX(-Math.PI / 2), kit.mat("matte", 0x2c2117), cx, 0.03, (DECK.z0 + DECK.z1) / 2, undefined, false, true);
  // Tornillos de acero inoxidable: la cabeza apenas asoma (un canto y la tapa, sin fondo, que no se ve) y la cruz Phillips
  // va pintada en la tapa: muy pocos triángulos para los cientos que hay. Fuera de alta, solo la tapa.
  const cap = new THREE.CircleGeometry(0.07, quality === "alta" ? 8 : 6).rotateX(-Math.PI / 2).translate(0, 0.015, 0);
  const pieces: THREE.BufferGeometry[] = [cap];
  if (quality === "alta") {
    const head = new THREE.CylinderGeometry(0.07, 0.064, 0.03, 8, 1, true);
    const edgeUv = head.getAttribute("uv");
    for (let i = 0; i < edgeUv.count; i++) edgeUv.setXY(i, 0.5, 0.03);
    pieces.push(head);
  }
  const screwGeo = kit.own(fuse(pieces, ["position", "normal", "uv"]));
  pieces.forEach((g) => g.dispose());
  const screwMat = kit.mat("chrome", 0xc9c5bc, { map: kit.own(screwHeadTexture()), rough: 0.3 });
  const screwMesh = kit.instanced(screwGeo, screwMat, screws.length, false, true);
  const o = new THREE.Object3D();
  screws.forEach((sc, i) => {
    o.position.set(sc.x, 0.333, sc.z);
    o.rotation.set(0, rand() * Math.PI, 0);
    o.updateMatrix();
    screwMesh.setMatrixAt(i, o.matrix);
  });
  screwMesh.instanceMatrix.needsUpdate = true;

  /* --- alfombra trenzada ovalada: medallón naranja, anillos crema y azul y borde naranja, en una sola superficie --- */
  const { x: rcx, z: rcz, a: ra, b: rb } = RUG;
  const bands = (r: number) => (r < 0.3 ? 0xd97757 : r < 0.42 ? 0xf3ead8 : r < 0.64 ? 0x6a9bcc : r < 0.74 ? 0xf3ead8 : r < 0.93 ? 0xd97757 : 0x9c4f33);
  const perimeter = (r: number) => 2 * Math.PI * Math.sqrt(((ra * r) ** 2 + (rb * r) ** 2) / 2);
  const braid = braidMaps(bands, perimeter, 15, 0.62);
  for (const t of [braid.map, braid.bump]) if (t) kit.own(t);
  const TOP = 0.47;
  const ROLL = 0.07;
  const SEG = quality === "baja" ? 72 : 144;
  const RINGS = quality === "baja" ? 10 : 22;
  const EDGE = 4;
  const rpos: number[] = [];
  const ruv: number[] = [];
  const ridx: number[] = [];
  const cols = SEG + 1;
  for (let ring = 0; ring <= RINGS + EDGE; ring++) {
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let rho: number;
      let y: number;
      if (ring <= RINGS) {
        rho = ring / RINGS;
        // Un abombado mínimo: la alfombra se asienta y el centro queda un pelín más alto.
        y = TOP + 0.012 * (1 - rho * rho);
      } else {
        // Canto enrollado: cuarto y medio de círculo hacia fuera y hacia abajo, hasta las tablas.
        const phi = ((ring - RINGS) / EDGE) * Math.PI * 0.75;
        const dirLen = Math.hypot(ra * ca, rb * sa);
        rho = 1 + (Math.sin(phi) * ROLL) / dirLen;
        y = TOP - ROLL + Math.cos(phi) * ROLL;
      }
      rpos.push(rcx + ca * ra * rho, y, rcz + sa * rb * rho);
      ruv.push(i / SEG, Math.min(0.999, ring <= RINGS ? rho : 0.999));
    }
  }
  for (let ring = 0; ring < RINGS + EDGE; ring++) {
    for (let i = 0; i < SEG; i++) {
      const a = ring * cols + i;
      const b = a + cols;
      // Antihorario visto desde arriba: la cara buena mira al cielo.
      ridx.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  const rugGeo = new THREE.BufferGeometry();
  rugGeo.setAttribute("position", new THREE.Float32BufferAttribute(rpos, 3));
  rugGeo.setAttribute("uv", new THREE.Float32BufferAttribute(ruv, 2));
  rugGeo.setIndex(ridx);
  smoothNormals(rugGeo);
  const rugMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ map: braid.map ?? null, bumpMap: kit.relief ? (braid.bump ?? null) : null, bumpScale: braid.bumpScale ?? 1, roughness: 0.97, metalness: 0 })
      : new THREE.MeshLambertMaterial({ map: braid.map ?? null }),
  );
  const rug = kit.mesh(rugGeo, rugMat, 0, 0, 0, undefined, false, true);
  rug.name = "rug";

  // Flecos: borlas de tres hilos finos que salen del canto y se tienden sobre las tablas.
  const perim = perimeter(1);
  const tassels = quality === "baja" ? 48 : Math.round(perim / 0.3);
  const per = quality === "baja" ? 2 : 3;
  const strand = kit.own(new THREE.CylinderGeometry(0.017, 0.011, 1, 5, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2));
  const fringe = kit.instanced(strand, kit.mat("fabric", 0xffffff), tassels * per, false, true);
  const knots = kit.instanced(kit.own(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 0.8, 1.25)), kit.mat("fabric", 0xffffff), tassels, false, true);
  const fo = new THREE.Object3D();
  const fc = new THREE.Color();
  let fi = 0;
  for (let i = 0; i < tassels; i++) {
    const a = ((i + 0.5) / tassels) * Math.PI * 2;
    // Normal de la elipse: (cos/ra, sin/rb) normalizada.
    const nx = Math.cos(a) / ra;
    const nz = Math.sin(a) / rb;
    const nl = Math.hypot(nx, nz) || 1;
    const yaw = Math.atan2(nx / nl, nz / nl);
    const ex = rcx + Math.cos(a) * (ra + 0.02);
    const ez = rcz + Math.sin(a) * (rb + 0.02);
    const knotTone = rand() > 0.6 ? 0xe2cfae : 0xeee2c8;
    fo.position.set(ex + (nx / nl) * 0.06, 0.39, ez + (nz / nl) * 0.06);
    fo.rotation.set(0, yaw, 0);
    fo.scale.set(1, 1, 1);
    fo.updateMatrix();
    knots.setMatrixAt(i, fo.matrix);
    knots.setColorAt(i, fc.setHex(knotTone));
    for (let k = 0; k < per; k++) {
      const spread = (k - (per - 1) / 2) * 0.16 + (rand() - 0.5) * 0.08;
      fo.position.set(ex, 0.36, ez);
      fo.rotation.set(0.04, yaw + spread, 0);
      fo.scale.set(1, 1, 0.42 + rand() * 0.2);
      fo.updateMatrix();
      fringe.setMatrixAt(fi, fo.matrix);
      fringe.setColorAt(fi, fc.setHex(rand() > 0.6 ? 0xe6d3b3 : 0xf1e6cf));
      fi++;
    }
  }
  fringe.instanceMatrix.needsUpdate = true;
  if (fringe.instanceColor) fringe.instanceColor.needsUpdate = true;
  knots.instanceMatrix.needsUpdate = true;
  if (knots.instanceColor) knots.instanceColor.needsUpdate = true;
  kit.blob(rcx, 0.36, rcz, ra + 1.2, rb + 1.2, 0.5);
}

/* ---------- árbol ---------- */

/** Los lóbulos de la copa (centro y radio, en coordenadas del árbol): el volumen que llenan las ramas y las hojas. */
const BLOBS: readonly (readonly [number, number, number, number])[] = [
  [0, 19, 0, 7],
  [6, 17, 3, 5.2],
  [-6, 18, -1, 5.6],
  [2, 23, -3, 4.6],
  [-1, 16, 6, 4.4],
  [-9, 15, 3, 3.6],
];

/**
 * Cuántas veces sacaba azar del flujo compartido (`ctx.rand`) el árbol anterior, por calidad: [fuera de temporada, en
 * temporada]. El de ahora saca de ahí solo las raíces (igual que antes) y la copa usa un azar propio; al terminar gasta del
 * compartido lo que gastaba aquel, así la guirnalda, los regalos y la nieve (que se construyen después) salen idénticos.
 */
const OLD_TREE_DRAWS: Record<Ctx["quality"], readonly [number, number]> = { alta: [14389, 14534], media: [7605, 7720], baja: [36, 82] };

/** Una rama para `branchGeometry`: sus puntos de la base a la punta, el grosor en cada extremo, su tono y sus lados. */
type Branch = { pts: readonly THREE.Vector3[]; r0: number; r1: number; rgb: number; radial: number };

/**
 * Muchas ramas en una sola geometría indexada: cada una es un tubo por sus puntos que se afina de `r0` a `r1`, con marcos de
 * transporte paralelo (el tubo no se retuerce en las curvas), las UV de la corteza en unidades (u alrededor, v a lo largo)
 * y su tono en el color de los vértices. Para cientos de ramillas sale mucho más barato que un `TubeGeometry` por rama.
 */
function branchGeometry(list: readonly Branch[]): THREE.BufferGeometry {
  let nv = 0;
  let ni = 0;
  for (const b of list) {
    nv += b.pts.length * (b.radial + 1);
    ni += (b.pts.length - 1) * b.radial * 6;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const col = new Float32Array(nv * 3);
  const idx = new Uint32Array(ni);
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const c = new THREE.Color();
  let v = 0;
  let k = 0;
  for (const b of list) {
    const n = b.pts.length;
    const base = v;
    const around = Math.PI * (b.r0 + b.r1);
    c.setHex(b.rgb);
    let len = 0;
    for (let i = 0; i < n; i++) {
      const p = b.pts[i] ?? T;
      const prev = b.pts[Math.max(0, i - 1)] ?? p;
      const next = b.pts[Math.min(n - 1, i + 1)] ?? p;
      T.subVectors(next, prev).normalize();
      if (i === 0) N.crossVectors(T, Math.abs(T.y) < 0.9 ? Y_UP : X_AXIS).normalize();
      else N.addScaledVector(T, -N.dot(T)).normalize();
      B.crossVectors(T, N);
      if (i > 0) len += p.distanceTo(prev);
      const r = lerp(b.r0, b.r1, i / (n - 1));
      for (let j = 0; j <= b.radial; j++) {
        const a = (j / b.radial) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = N.x * ca + B.x * sa;
        const ny = N.y * ca + B.y * sa;
        const nz = N.z * ca + B.z * sa;
        pos.set([p.x + nx * r, p.y + ny * r, p.z + nz * r], v * 3);
        nor.set([nx, ny, nz], v * 3);
        uv.set([(j / b.radial) * around, len], v * 2);
        col.set([c.r, c.g, c.b], v * 3);
        v++;
      }
    }
    for (let i = 0; i + 1 < n; i++) {
      for (let j = 0; j < b.radial; j++) {
        const a0 = base + i * (b.radial + 1) + j;
        const b0 = a0 + b.radial + 1;
        idx.set([a0, a0 + 1, b0, a0 + 1, b0 + 1, b0], k);
        k += 6;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
const Y_UP = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);

/**
 * La hoja: un rectángulo (la silueta la recorta la textura) con la base en el origen y la punta hacia +y y el haz hacia +z,
 * plegado en V a lo largo del nervio y arqueado (la punta cae hacia el envés), en `rows` filas a lo largo.
 */
function leafGeometry(rows: number): THREE.BufferGeometry {
  const W = 0.46;
  const L = 0.9;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < rows; i++) {
    const f = i / (rows - 1);
    for (const s of [-1, 0, 1]) {
      pos.push((s * W) / 2, f * L, Math.abs(s) * 0.075 - 0.2 * f * f);
      uv.push(s * 0.5 + 0.5, f);
    }
  }
  for (let i = 0; i + 1 < rows; i++) {
    for (let j = 0; j < 2; j++) {
      const a = i * 3 + j;
      idx.push(a, a + 1, a + 4, a, a + 4, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

type LeafLook = { uTime: { value: number }; uSunDir: { value: THREE.Vector3 }; uSunCol: { value: THREE.Color }; uTrans: { value: number } };

/**
 * Material de las hojas. Tiemblan con la brisa (cada una se dobla sobre su base, con la fase de su posición y rachas lentas)
 * y se sombrean como un volumen: la normal de cada hoja se mezcla con la de la copa en ese punto (atributo por instancia
 * `aOut`, cuya longitud es cuánta luz llega ahí), así la copa tiene luz arriba y sombra abajo en vez de un ruido de hojas
 * sueltas. Las dos caras usan esa normal (el envés no queda negro), el envés es algo más claro y, a contraluz, la hoja deja
 * pasar el sol: un poco de translucidez, con la normal propia de la hoja (luz por una cara, ojo por la otra).
 */
function leafPatch(material: THREE.Material, look: LeafLook) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look);
    shader.vertexShader = `uniform float uTime;\nattribute vec3 aOut;\nvarying vec3 vLeafN;\nvarying float vLit;\n${shader.vertexShader}`
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 lp = vec3(instanceMatrix[3]);
          float ph = lp.x * 0.7 + lp.y * 0.45 + lp.z * 0.6;
          float gust = 0.55 + 0.45 * sin(uTime * 0.42 + lp.x * 0.09 - lp.z * 0.06);
          transformed.z += sin(uTime * 2.3 + ph) * 0.09 * gust * position.y;
          transformed.x += cos(uTime * 1.7 + ph * 1.3) * 0.045 * gust * position.y;
        #endif`,
      )
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>
        vLeafN = transformedNormal;
        vLit = length(aOut);
        transformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * aOut), 0.55));`,
      );
    shader.fragmentShader = `uniform vec3 uSunDir;\nuniform vec3 uSunCol;\nuniform float uTrans;\nvarying vec3 vLeafN;\nvarying float vLit;\n${shader.fragmentShader}`
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.1, 1.12, 0.94);`,
      )
      .replace("#include <normal_fragment_begin>", FRONT_NORMAL)
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 sunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          vec3 toEye = normalize(vViewPosition);
          vec3 ln = normalize(vLeafN);
          float nl = dot(ln, sunV);
          float through = nl * dot(ln, toEye) < 0.0 ? abs(nl) : 0.0;
          float toward = 0.3 + 0.7 * pow(max(0.0, -dot(toEye, sunV)), 2.0);
          totalEmissiveRadiance += diffuseColor.rgb * uSunCol * (through * toward * uTrans * vLit * vLit);
        }`,
      );
  };
  material.customProgramCacheKey = () => "leaf-v2";
}

export type TreePart = Part & { group: THREE.Group };

export function buildTree(ctx: Ctx): TreePart {
  const { kit, scene, quality, xmas, lighting } = ctx;
  let draws = 0;
  const rand = () => {
    draws++;
    return ctx.rand();
  };
  const R = rng(4111);
  const luz = () => ctx.portada?.luces.arbol ?? 1;
  const group = new THREE.Group();
  group.position.set(TREE.x, 0, TREE.z);
  scene.add(group);
  const BARK = 0x6f4e37;
  const n3 = makeNoise3(23);
  const V = THREE.Vector3;
  const sunDir = new V().subVectors(lighting.sun.position, lighting.sun.target.position).normalize();

  /* --- tronco: torno con la base acampanada, un poco torcido, que sube afinándose por dentro de la copa hasta la punta --- */
  const TOP = 25.2;
  const trunkR = (y: number) => (1.0 + 0.42 * (1 - y / 15.6) + 0.78 * Math.exp(-y / 0.95)) * (1 - 0.84 * smooth(10.5, TOP, y));
  const axis = (y: number) => new V(Math.sin(y * 0.5) * 0.22, y, Math.cos(y * 0.4) * 0.18);
  {
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i < 34; i++) {
      const y = TOP * Math.pow(i / 34, 1.3);
      prof.push(new THREE.Vector2(trunkR(y), y));
    }
    prof.push(new THREE.Vector2(0.001, TOP));
    const seg = quality === "alta" ? 30 : quality === "media" ? 22 : 14;
    const trunk = new THREE.LatheGeometry(prof, seg);
    const pos = trunk.getAttribute("position");
    const uv = trunk.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const a = axis(y);
      pos.setXYZ(i, pos.getX(i) + a.x, y, pos.getZ(i) + a.z);
      uv.setXY(i, uv.getX(i) * 8.5, y);
    }
    displace(trunk, (x, y, z) => fbm3(n3, x * 0.9, y * 0.28, z * 0.9, 2) * 0.12 * (1 - 0.8 * smooth(13, 24, y)));
    const tc = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      c.setHex(shade(BARK, (0.8 + 0.22 * smooth(0, 6, y) + (n3(pos.getX(i), y * 0.5, pos.getZ(i)) - 0.5) * 0.14) * (1 - 0.3 * smooth(12, 17, y))));
      if (ctx.portada) {
        // Musgo por el lado de la sombra y al pie; vetas más oscuras en los huecos.
        const px = pos.getX(i);
        const pz = pos.getZ(i);
        const a = Math.atan2(pz, px);
        const g = fbm3(n3, px * 1.6, y * 0.7, pz * 1.6, 3);
        const musgo = smooth(0.15, 0.62, 0.55 * Math.cos(a - 0.6) + g * 0.9 + 0.75 * (1 - smooth(0, 5, y)) - 0.12) * (1 - smooth(8, 13, y));
        c.lerp(new THREE.Color(0x4f6b2c), musgo * 0.75);
        c.multiplyScalar(0.86 + 0.3 * n3(px * 2.4, y * 0.9, pz * 2.4));
      }
      tc.set([c.r, c.g, c.b], i * 3);
    }
    trunk.setAttribute("color", new THREE.BufferAttribute(tc, 3));
    kit.put(trunk, "bark", KEEP, 0, 0, 0, group);
  }
  // Raíces: cinco tubos que se afinan y se hunden en el suelo.
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.9, 1.5, sa * 0.9),
      new THREE.Vector3(ca * 2.0, 0.62, sa * 2.0),
      new THREE.Vector3(ca * 3.1, 0.14, sa * 3.1 + 0.2),
      new THREE.Vector3(ca * (3.9 + rand() * 0.6), -0.2, sa * (3.9 + rand() * 0.6)),
    ]);
    const root = barkUv(taperTube(curve, 14, 10, 0.78, 0.1, (u) => 0.1 + 0.68 * Math.pow(1 - u, 1.2)), curve.getLength(), 0.5);
    kit.put(root, "bark", shade(BARK, 0.74 + rand() * 0.1), 0, 0, 0, group);
  }
  // Raíces menores entre las grandes: más finas y cortas, apenas asoman.
  for (let k = 0; k < 5; k++) {
    const a = ((k + 0.5) / 5) * Math.PI * 2 + 0.5 + (rand() - 0.5) * 0.3;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = 2.6 + rand() * 0.8;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(ca * 1.0, 0.75, sa * 1.0), new THREE.Vector3(ca * 1.8, 0.24, sa * 1.8), new THREE.Vector3(ca * reach, -0.18, sa * reach)]);
    kit.put(barkUv(taperTube(curve, 10, 8, 0.4, 0.06, (u) => 0.06 + 0.34 * Math.pow(1 - u, 1.3)), curve.getLength(), 0.25), "bark", shade(BARK, 0.7 + rand() * 0.1), 0, 0, 0, group);
  }
  kit.blob(TREE.x, 0, TREE.z, 4.6, 4.6, 1.6);

  // La rama gruesa del columpio (casi horizontal, por debajo de la copa).
  const swing = new THREE.CatmullRomCurve3([new V(-0.6, 10.3, 0), new V(-4.6, 10.85, 0.1), new V(-8.4, 10.8, 0), new V(-10.4, 11.3, -0.1)]);
  kit.put(barkUv(taperTube(swing, 18, 10, 0.6, 0.22), swing.getLength(), 0.4), "bark", shade(BARK, 0.95), 0, 0, 0, group);

  /* --- el volumen de la copa: lóbulos deformados con ruido (lomas), con su profundidad y su normal en cada punto --- */
  /** Cuánto se aparta el lóbulo `bi` de su esfera en la dirección (dx, dy, dz) unitaria. */
  const bulge = (bi: number, dx: number, dy: number, dz: number) => {
    const s = bi * 3.7;
    const big = fbm3(n3, dx * 1.35 + s, dy * 1.35 - s, dz * 1.35 + s * 0.5, 3);
    const fine = fbm3(n3, dx * 3.6 - s, dy * 3.6 + s, dz * 3.6, 2);
    let k = 1 + big * 0.18 + fine * 0.05;
    if (dy < 0) k *= 1 + dy * 0.12;
    return k;
  };
  const dep = new Float64Array(BLOBS.length * 4);
  /** Profundidad bajo la superficie de la copa en `p` (positiva dentro) y, en `n`, la normal de la copa ahí: suave entre lóbulos. */
  const depthAt = (p: THREE.Vector3, n?: THREE.Vector3) => {
    let best = -Infinity;
    for (let bi = 0; bi < BLOBS.length; bi++) {
      const [cx, cy, cz, r] = BLOBS[bi] ?? [0, 19, 0, 7];
      const d = Math.hypot(p.x - cx, p.y - cy, p.z - cz) || 1e-6;
      const dx = (p.x - cx) / d;
      const dy = (p.y - cy) / d;
      const dz = (p.z - cz) / d;
      const v = r * (d < r * 1.5 ? bulge(bi, dx, dy, dz) : 1) - d;
      dep[bi * 4] = v;
      dep[bi * 4 + 1] = dx;
      dep[bi * 4 + 2] = dy;
      dep[bi * 4 + 3] = dz;
      if (v > best) best = v;
    }
    if (n) {
      n.set(0, 0, 0);
      for (let bi = 0; bi < BLOBS.length; bi++) {
        const w = Math.exp(((dep[bi * 4] ?? 0) - best) * 3);
        n.x += (dep[bi * 4 + 1] ?? 0) * w;
        n.y += (dep[bi * 4 + 2] ?? 0) * w;
        n.z += (dep[bi * 4 + 3] ?? 0) * w;
      }
      n.normalize();
    }
    return best;
  };

  /* --- esqueleto: ramas principales desde el tronco a cada lóbulo, secundarias en abanico hacia la piel de hojas --- */
  const bez = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const s = 1 - t;
      return new V(s * s * a.x + 2 * s * t * c.x + t * t * b.x, s * s * a.y + 2 * s * t * c.y + t * t * b.y, s * s * a.z + 2 * s * t * c.z + t * t * b.z);
    });
  const along = (pts: readonly THREE.Vector3[], u: number) => {
    const f = u * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    return (pts[i] ?? Y_UP).clone().lerp(pts[i + 1] ?? Y_UP, f - i);
  };
  const branches: Branch[] = [];
  type Anchor = { p: THREE.Vector3; r: number; uses: number };
  const anchors: Anchor[] = [];
  type Limb = { pts: THREE.Vector3[]; r0: number; r1: number };
  const limbs = new Map<number, Limb>();
  for (const [bi, start, r0] of [
    [1, axis(12.0), 0.5],
    [2, axis(12.8), 0.52],
    [4, axis(11.4), 0.46],
    [3, axis(19.6), 0.34],
    [5, swing.getPointAt(0.78), 0.26],
  ] as const) {
    const [cx, cy, cz] = BLOBS[bi] ?? [0, 19, 0];
    const end = new V(cx, cy, cz);
    const d = end.clone().sub(start);
    const pts = bez(start, start.clone().add(new V(d.x * 0.55, d.y * 0.22, d.z * 0.55)), end, 12);
    limbs.set(bi, { pts, r0, r1: 0.16 });
    branches.push({ pts, r0, r1: 0.16, rgb: shade(BARK, 0.86), radial: quality === "baja" ? 7 : 10 });
    for (const u of [0.72, 0.86, 1]) anchors.push({ p: along(pts, u), r: lerp(r0, 0.16, u), uses: 0 });
  }
  // El extremo de la rama del columpio sigue, ya fina, hacia arriba entre las hojas.
  branches.push({ pts: bez(new V(-10.4, 11.3, -0.1), new V(-11.2, 12.1, 0.3), new V(-11, 13.3, 1.3), 6), r0: 0.21, r1: 0.05, rgb: shade(BARK, 0.92), radial: 6 });
  for (const y of [13.5, 16, 18.5, 21, 23, 24.4]) anchors.push({ p: axis(y), r: trunkR(y), uses: 0 });
  const golden = Math.PI * (3 - Math.sqrt(5));
  BLOBS.forEach(([cx, cy, cz, r], bi) => {
    const c = new V(cx, cy, cz);
    const limb = limbs.get(bi);
    const limbDir = limb ? c.clone().sub(limb.pts[0] ?? c).normalize() : Y_UP;
    const M = Math.max(4, Math.round((r * r) / 2.8));
    for (let i = 0; i < M; i++) {
      const y = 0.92 - (1.38 * (i + 0.5)) / M;
      const rr = Math.sqrt(1 - y * y);
      const th = i * golden + bi * 1.7 + R() * 0.3;
      const dir = new V(Math.cos(th) * rr, y, Math.sin(th) * rr);
      const end = c.clone().addScaledVector(dir, r * bulge(bi, dir.x, dir.y, dir.z) - 1.25);
      if (end.y < 10.6 || depthAt(end) > 2.4) continue;
      let start: THREE.Vector3;
      let rs: number;
      if (limb) {
        const u = 0.6 + 0.38 * clamp01(0.5 + 0.5 * dir.dot(limbDir));
        start = along(limb.pts, u);
        rs = lerp(limb.r0, limb.r1, u);
      } else {
        const ys = Math.min(24, Math.max(12.6, cy + dir.y * r * 0.45));
        start = axis(ys);
        rs = trunkR(ys);
      }
      const len = start.distanceTo(end);
      const ctrl = start.clone().lerp(end, 0.5).add(new V((R() - 0.5) * 0.3 * len, 0.14 * len, (R() - 0.5) * 0.3 * len));
      const pts = bez(start, ctrl, end, quality === "baja" ? 5 : 8);
      const r0 = Math.min(rs * 0.72, 0.12 + 0.017 * len);
      branches.push({ pts, r0, r1: 0.045, rgb: shade(BARK, 0.9 + R() * 0.08), radial: quality === "baja" ? 5 : 7 });
      for (const u of [0.35, 0.5, 0.65, 0.8, 0.92, 1]) anchors.push({ p: along(pts, u), r: lerp(r0, 0.045, u), uses: 0 });
    }
  });

  /* --- racimos: puntos repartidos sin amontonarse (disco de Poisson) por la piel de la copa, y alguno más adentro --- */
  type Clump = { p: THREE.Vector3; n: THREE.Vector3; depth: number };
  const clumps: Clump[] = [];
  const DMIN = quality === "alta" ? 1.05 : quality === "media" ? 1.25 : 1.42;
  const SHELL = 2.4;
  const CELL = DMIN * 1.35;
  const cells = new Map<number, Clump[]>();
  const cellKey = (x: number, y: number, z: number) => (Math.floor(x / CELL) + 64) * 16384 + (Math.floor(y / CELL) + 64) * 128 + (Math.floor(z / CELL) + 64);
  const crowded = (p: THREE.Vector3, dmin: number) => {
    const [gx, gy, gz] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL)];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const list = cells.get((gx + i + 64) * 16384 + (gy + j + 64) * 128 + (gz + k + 64));
          if (list?.some((o) => o.p.distanceToSquared(p) < dmin * dmin)) return true;
        }
    return false;
  };
  BLOBS.forEach(([cx, cy, cz, r], bi) => {
    const tries = Math.round(((r * r * 4 * Math.PI * SHELL * 0.73) / DMIN ** 3) * 3.2);
    for (let i = 0; i < tries; i++) {
      const inner = i % 7 === 6;
      const y = R() * 2 - 1;
      const th = R() * Math.PI * 2;
      const rr = Math.sqrt(1 - y * y);
      const dir = new V(Math.cos(th) * rr, y, Math.sin(th) * rr);
      const want = inner ? SHELL + R() * 1.6 : 0.25 + R() * (SHELL - 0.25);
      const p = new V(cx, cy, cz).addScaledVector(dir, r * bulge(bi, dir.x, dir.y, dir.z) - want);
      const dmin = inner ? DMIN * 1.35 : DMIN;
      if (p.y < 10.4 || crowded(p, dmin)) continue;
      const n = new V();
      const depth = depthAt(p, n);
      if (inner ? depth > SHELL + 1.8 : depth > SHELL) continue;
      if (n.y < -0.5 && R() > 0.65) continue;
      const cl = { p, n, depth };
      clumps.push(cl);
      const key = cellKey(p.x, p.y, p.z);
      const list = cells.get(key);
      if (list) list.push(cl);
      else cells.set(key, [cl]);
    }
  });

  /* --- temporada: dónde van las bolas (en la piel de la copa, separadas), para que las hojas les dejen sitio --- */
  const balls: { p: THREE.Vector3; s: number }[] = [];
  if (xmas) {
    const want = quality === "baja" ? 16 : 34;
    const spots = clumps.filter((c) => c.depth < 1.2 && c.p.y > 12.6 && c.n.y > -0.35);
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [spots[i], spots[j]] = [spots[j] as Clump, spots[i] as Clump];
    }
    for (const c of spots) {
      if (balls.length >= want) break;
      const p = c.p.clone().addScaledVector(c.n, c.depth + 0.02);
      if (balls.some((b) => b.p.distanceToSquared(p) < 3.1 * 3.1)) continue;
      balls.push({ p, s: 0.85 + R() * 0.35 });
    }
  }

  /* --- ramillas (de la rama más cercana a cada racimo) y las hojas de cada una, en espiral hacia la punta --- */
  const LEAVES = quality === "alta" ? (ctx.portada ? 19500 : 15000) : quality === "media" ? 8600 : 5600;
  const SIZE = quality === "alta" ? (ctx.portada ? 0.9 : 1) : quality === "media" ? 1.14 : 1.28;
  const cap = Math.ceil(LEAVES * 1.2);
  const leafGeo = kit.own(leafGeometry(quality === "alta" ? 4 : 3));
  const outs = new Float32Array(cap * 3);
  leafGeo.setAttribute("aOut", new THREE.InstancedBufferAttribute(outs, 3));
  const textures = leafMaps();
  kit.own(textures.map);
  kit.own(textures.alpha);
  // Con MSAA (todo menos «baja», ver `world.ts`) el recorte de cada hoja pasa a cobertura de muestras: el canto queda
  // suavizado en vez de en escalera y la copa no titila al moverse la cámara. La sombra sigue recortando a 0,5 (three).
  const coverage = quality !== "baja";
  const leafMat = kit.own(
    kit.pbr
      ? new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.map, alphaMap: textures.alpha, alphaTest: 0.5, alphaToCoverage: coverage, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 })
      : new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.map, alphaMap: textures.alpha, alphaTest: 0.5, alphaToCoverage: coverage, side: THREE.DoubleSide }),
  );
  const leafTime = { value: 0 };
  const look: LeafLook = { uTime: leafTime, uSunDir: { value: sunDir }, uSunCol: { value: new THREE.Color() }, uTrans: { value: 0.14 } };
  const sunLight = () => look.uSunCol.value.copy(lighting.sun.color).multiplyScalar(lighting.sun.intensity);
  sunLight();
  leafPatch(leafMat, look);
  const leaves = kit.instanced(leafGeo, leafMat, cap, true, true, group);
  leaves.name = "leaves";
  // En la portada nueva la copa es más honda: verdes de bosque con volumen, pocos brotes claros y, en temporada, nieve cuajada.
  const FOREST = ctx.portada ? [0x1f5530, 0x276338, 0x31713f, 0x3d8048] : [0x2f6a2a, 0x3a7631, 0x468238, 0x528e3e];
  const OLIVE = ctx.portada ? [0x4d6d35, 0x5b7a3c, 0x688544] : [0x6f7f35, 0x7d8b3e, 0x8a9447];
  const SPRING = ctx.portada ? [0x6fa04a, 0x7fae55, 0x8fba62] : [0x96c552, 0xa8d062, 0xb9da70];
  const nevada = Boolean(ctx.portada) && xmas;
  const twigs: Branch[] = [];
  const m = new THREE.Matrix4();
  const cc = new THREE.Color();
  const [b, T, N1, N2, rad, A, U, X, nl] = [new V(), new V(), new V(), new V(), new V(), new V(), new V(), new V(), new V()] as const;
  const per = LEAVES / Math.max(1, clumps.length);
  let li = 0;
  for (const cl of clumps) {
    let anchor: Anchor | null = null;
    let bestD = Infinity;
    for (const a of anchors) {
      const d2 = a.p.distanceToSquared(cl.p);
      if (d2 >= bestD * bestD) continue;
      const d = Math.sqrt(d2) + a.uses * 0.25;
      if (d < bestD) {
        bestD = d;
        anchor = a;
      }
    }
    const a0 = anchor?.p ?? cl.p;
    if (anchor) anchor.uses++;
    const len = Math.max(0.3, a0.distanceTo(cl.p));
    const ctrl = a0.clone().lerp(cl.p, 0.5).add(new V(0, 0.12 * len, 0)).addScaledVector(cl.n, 0.08 * len);
    if (quality !== "baja" && anchor) {
      twigs.push({ pts: bez(a0, ctrl, cl.p, 3), r0: Math.min(anchor.r * 0.6, 0.028 + 0.011 * len), r1: 0.012, rgb: mix(shade(BARK, 0.95), 0x8a7a55, 0.35), radial: quality === "alta" ? 5 : 4 });
    }
    const K = Math.max(3, Math.round(per * (cl.depth > SHELL ? 0.7 : 1) * (0.8 + R() * 0.4)));
    const phase = R() * Math.PI * 2;
    for (let j = 0; j < K && li < cap; j++) {
      const t = 0.45 + 0.55 * Math.pow((j + 0.5) / K, 0.75);
      const s = 1 - t;
      b.set(s * s * a0.x + 2 * s * t * ctrl.x + t * t * cl.p.x, s * s * a0.y + 2 * s * t * ctrl.y + t * t * cl.p.y, s * s * a0.z + 2 * s * t * ctrl.z + t * t * cl.p.z);
      T.set(2 * s * (ctrl.x - a0.x) + 2 * t * (cl.p.x - ctrl.x), 2 * s * (ctrl.y - a0.y) + 2 * t * (cl.p.y - ctrl.y), 2 * s * (ctrl.z - a0.z) + 2 * t * (cl.p.z - ctrl.z)).normalize();
      N1.crossVectors(T, Math.abs(T.y) < 0.9 ? Y_UP : X_AXIS).normalize();
      N2.crossVectors(T, N1);
      const phi = j * 2.399 + phase;
      rad.copy(N1).multiplyScalar(Math.cos(phi)).addScaledVector(N2, Math.sin(phi));
      // A lo largo de la hoja: sale de la ramilla hacia fuera y hacia la punta, cae un poco y se abre hacia fuera de la copa.
      const beta = 0.35 + 0.6 * t;
      A.copy(rad).multiplyScalar(Math.cos(beta)).addScaledVector(T, Math.sin(beta)).add(new V(0, -0.2, 0)).addScaledVector(cl.n, 0.25).normalize();
      // El haz mira arriba y hacia fuera, cada una a su aire.
      U.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9).add(new V(0, 0.8, 0)).addScaledVector(cl.n, 0.5);
      U.addScaledVector(A, -U.dot(A));
      if (U.lengthSq() < 0.02) U.copy(rad).addScaledVector(A, -rad.dot(A));
      U.normalize();
      const sl = SIZE * (0.8 + R() * 0.42) * (1 - 0.28 * smooth(0.8, 1, t));
      const sw = sl * (0.85 + R() * 0.3);
      b.addScaledVector(rad, 0.02);
      if (balls.length > 0) {
        X.copy(b).addScaledVector(A, 0.9 * sl);
        if (balls.some((o) => o.p.distanceToSquared(b) < (0.62 * o.s + 0.45) ** 2 || o.p.distanceToSquared(X) < (0.62 * o.s + 0.2) ** 2)) continue;
      }
      X.crossVectors(A, U);
      m.makeBasis(X.multiplyScalar(sw), A.multiplyScalar(sl), U.multiplyScalar(sl)).setPosition(b);
      leaves.setMatrixAt(li, m);
      // Color: más oscuras cuanto más adentro (no les llega la luz) y a la sombra; brotes claros arriba, en la piel.
      const depth = depthAt(b, nl);
      const expo = clamp01(1 - depth / 3);
      const sunF = clamp01(0.5 + 0.5 * nl.dot(sunDir));
      let rgb: number;
      const cuaja = nevada && fbm3(n3, b.x * 0.34, b.y * 0.34, b.z * 0.34, 2) > 0.1 - nl.y * 0.2 && nl.y > 0.2 && expo > 0.6 && R() < 0.9;
      if (cuaja) rgb = 0xe4edf7;
      else if (R() < 0.04 + (ctx.portada ? 0.2 : 0.32) * smooth(0.1, 0.9, nl.y) * expo * expo) rgb = SPRING[Math.floor(R() * SPRING.length)] ?? 0xa8d062;
      else if (R() < 0.22) rgb = OLIVE[Math.floor(R() * OLIVE.length)] ?? 0x7d8b3e;
      else rgb = FOREST[Math.min(FOREST.length - 1, Math.floor(expo * 3.2 + R() * 1.2))] ?? 0x468238;
      // Con sombras reales el hueco ya se oscurece solo; sin el entorno (calidad baja, Lambert), más claras para compensar.
      const ao = kit.shadows ? 0.62 + 0.38 * expo : kit.pbr ? 0.5 + 0.5 * expo : 0.66 + 0.34 * expo;
      const lift = kit.pbr ? 1 : 1.3;
      leaves.setColorAt(li, cc.setHex(shade(rgb, lift * ao * (0.86 + 0.24 * sunF) * (0.92 + R() * 0.16))));
      outs.set([nl.x * (0.2 + 0.8 * expo), nl.y * (0.2 + 0.8 * expo), nl.z * (0.2 + 0.8 * expo)], li * 3);
      li++;
    }
  }
  leaves.count = li;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  if (ctx.portada) {
    // Vista desde casa (en el sitio del árbol): las hojas de delante primero.
    deCercaALejos(leaves, new V(26 - TREE.x, 18, 55 - TREE.z));
    leaves.userData.capa = 1;
  }
  kit.mesh(branchGeometry([...branches, ...twigs]), kit.vmat("bark"), 0, 0, 0, group);

  /* --- columpio de neumático colgado de su rama --- */
  const pivot = new THREE.Group();
  pivot.position.set(-8.4, 10.45, 0);
  group.add(pivot);
  kit.mesh(new THREE.CylinderGeometry(0.075, 0.075, 6.75, 8), kit.mat("fabric", 0xcfa56a), 0, -3.375, 0, pivot);
  kit.mesh(new THREE.TorusGeometry(0.16, 0.07, 8, 14), kit.mat("fabric", 0xc29758), 0, -6.6, 0, pivot);
  const tire = kit.mesh(new THREE.TorusGeometry(1.25, 0.55, 14, 30), kit.mat("plastic", 0x2b2926, { rough: 0.82 }), 0, -7.25, 0, pivot);
  tire.rotation.x = Math.PI / 2 - 0.35;
  pivot.rotation.set(0.12, 0, -0.08);

  /* --- la portada nueva: dos faroles colgados y un búho despierto en la rama --- */
  let buho: { g: THREE.Group; cabeza: THREE.Group; ojos: THREE.Mesh } | null = null;
  let llamas: THREE.MeshBasicMaterial | null = null;
  let resplandor: THREE.PointsMaterial | null = null;
  const colgantes: THREE.Group[] = [];
  if (ctx.portada) {
    llamas = kit.emit(0xffd08a);
    const donde: [number, number, number, number][] = [[-5.6, 10.55, 0.1, 2.3], [-3.1, 10.35, 0.1, 3.5]];
    const puntos: number[] = [];
    for (const [x, y, z, largo] of donde) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      group.add(g);
      colgantes.push(g);
      const negro = kit.mat("powder", 0x1d1c1b);
      kit.mesh(new THREE.CylinderGeometry(0.03, 0.03, largo, 6).translate(0, -largo / 2, 0), kit.mat("fabric", 0x6b5236), 0, 0, 0, g);
      const caja: THREE.BufferGeometry[] = [new THREE.ConeGeometry(0.56, 0.36, 6).translate(0, -largo - 0.12, 0), new THREE.CylinderGeometry(0.42, 0.42, 0.09, 6).translate(0, -largo - 1.12, 0), new THREE.TorusGeometry(0.1, 0.025, 6, 12).translate(0, -largo + 0.1, 0)];
      for (let k = 0; k < 6; k++) caja.push(new THREE.BoxGeometry(0.045, 0.82, 0.045).translate(Math.cos((k / 6) * Math.PI * 2) * 0.37, -largo - 0.7, Math.sin((k / 6) * Math.PI * 2) * 0.37));
      kit.mesh(fuse(caja, ["position", "normal", "uv"]), negro, 0, 0, 0, g);
      caja.forEach((p) => p.dispose());
      kit.glow(kit.mesh(new THREE.SphereGeometry(0.21, 14, 10).scale(1, 1.5, 1).translate(0, -largo - 0.72, 0), llamas, 0, 0, 0, g, false, false));
      puntos.push(group.position.x + x, y - largo - 0.7, group.position.z + z);
    }
    resplandor = kit.glowPoints(new Float32Array(puntos), 5.4, 0xffb867).material;
    // El búho: cuerpo, disco de la cara, pico, alas y dos ojos que siguen la noche.
    const g = new THREE.Group();
    g.position.set(-6.9, 11.35, 0.15);
    g.rotation.y = 0.35;
    group.add(g);
    const pluma = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const tinta = (geo: THREE.BufferGeometry, rgb: number, veta = 0.16) => {
      const p = geo.getAttribute("position");
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        cc.setHex(shade(rgb, 1 + (n3(p.getX(i) * 7, p.getY(i) * 11, p.getZ(i) * 7) - 0.5) * 2 * veta));
        a.set([cc.r, cc.g, cc.b], i * 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
      return geo;
    };
    const cuerpo = [
      tinta(new THREE.SphereGeometry(0.62, 22, 16).scale(1, 1.25, 0.92).translate(0, 0.62, 0), 0x7a5a3e, 0.3),
      tinta(new THREE.SphereGeometry(0.5, 18, 14).scale(0.9, 1.15, 0.6).translate(0, 0.56, 0.32), 0xd9c3a0, 0.34),
      tinta(new THREE.SphereGeometry(0.42, 14, 10).scale(0.42, 1.35, 0.95).rotateZ(0.14).translate(0.56, 0.6, -0.04), 0x5d4330, 0.3),
      tinta(new THREE.SphereGeometry(0.42, 14, 10).scale(0.42, 1.35, 0.95).rotateZ(-0.14).translate(-0.56, 0.6, -0.04), 0x5d4330, 0.3),
      tinta(new THREE.ConeGeometry(0.22, 0.6, 8).rotateX(2.6).translate(0, 0.02, -0.4), 0x5d4330, 0.2),
    ];
    kit.mesh(fuse(cuerpo, ["position", "normal", "color"]), pluma, 0, 0, 0, g);
    const cabeza = new THREE.Group();
    cabeza.position.set(0, 1.42, 0.04);
    g.add(cabeza);
    const testa = [
      tinta(new THREE.SphereGeometry(0.54, 22, 16).scale(1.08, 0.9, 0.95), 0x7a5a3e, 0.3),
      tinta(new THREE.SphereGeometry(0.27, 16, 12).scale(1, 1, 0.45).translate(0.23, 0.02, 0.4), 0xe6d5b6, 0.14),
      tinta(new THREE.SphereGeometry(0.27, 16, 12).scale(1, 1, 0.45).translate(-0.23, 0.02, 0.4), 0xe6d5b6, 0.14),
      tinta(new THREE.ConeGeometry(0.13, 0.36, 8).rotateZ(-0.4).translate(0.36, 0.48, 0.02), 0x5d4330, 0.2),
      tinta(new THREE.ConeGeometry(0.13, 0.36, 8).rotateZ(0.4).translate(-0.36, 0.48, 0.02), 0x5d4330, 0.2),
      tinta(new THREE.ConeGeometry(0.075, 0.22, 8).rotateX(2.7).translate(0, -0.12, 0.56), 0xd99a3a, 0.05),
    ];
    kit.mesh(fuse(testa, ["position", "normal", "color"]), pluma, 0, 0, 0, cabeza);
    [...cuerpo, ...testa].forEach((p) => p.dispose());
    const iris = [new THREE.SphereGeometry(0.14, 14, 10).scale(1, 1, 0.5).translate(0.23, 0.03, 0.51), new THREE.SphereGeometry(0.14, 14, 10).scale(1, 1, 0.5).translate(-0.23, 0.03, 0.51)];
    const ojos = kit.mesh(fuse(iris, ["position", "normal"]), kit.emit(0xffb52e), 0, 0, 0, cabeza, false, false);
    const pupila = [new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1, 0.6).translate(0.23, 0.03, 0.56), new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1, 0.6).translate(-0.23, 0.03, 0.56)];
    kit.mesh(fuse(pupila, ["position", "normal"]), kit.emit(0x0c0906), 0, 0, 0, ojos, false, false);
    [...iris, ...pupila].forEach((p) => p.dispose());
    buho = { g, cabeza, ojos };
  }

  /* --- temporada: bolas de vidrio lacado entre las hojas, estrella de oro facetada y microluces cálidas --- */
  let star: THREE.Mesh | null = null;
  let starMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial | null = null;
  let bulbs: THREE.InstancedMesh | null = null;
  const bulbColors = [0xffd9a0, 0xffe7c4, 0xffc88a, 0xffdcae];
  const bulbPhase: number[] = [];
  const haloState: { setOpacity: ((k: number) => void) | null } = { setOpacity: null };
  if (xmas) {
    // Bolas: vidrio lacado (metal muy pulido bajo una capa de barniz: el reflejo nítido del cielo sobre el color), con su
    // casquillo dorado y la anilla, metidas en la piel de hojas (las hojas que las atravesarían no se ponen).
    const ballGeo = kit.own(new THREE.SphereGeometry(0.62, quality === "alta" ? 20 : quality === "media" ? 14 : 12, quality === "alta" ? 14 : quality === "media" ? 10 : 9));
    const capGeo = kit.own(mergeSimple([new THREE.CylinderGeometry(0.17, 0.2, 0.22, 10).translate(0, 0.66, 0), new THREE.TorusGeometry(0.075, 0.022, 6, 12).translate(0, 0.84, 0)]));
    const ballMat = kit.own(
      kit.pbr ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }),
    );
    const ballMesh = kit.instanced(ballGeo, ballMat, balls.length, false, false, group);
    const caps = kit.instanced(capGeo, kit.mat("chrome", 0xd9b45f, { rough: 0.28 }), balls.length, false, false, group);
    const ballColors = [0xc8262a, 0xe9a62a, 0x2f74c8, 0xdfe3ea, 0xb51f3a, 0x2f9a5e];
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    balls.forEach(({ p, s }, i) => {
      o.position.copy(p);
      o.rotation.set(0, R() * 6, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      ballMesh.setMatrixAt(i, o.matrix);
      caps.setMatrixAt(i, o.matrix);
      ballMesh.setColorAt(i, c.setHex(ballColors[i % ballColors.length] ?? 0xc8262a));
    });
    ballMesh.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    if (ballMesh.instanceColor) ballMesh.instanceColor.needsUpdate = true;

    // Estrella de cinco puntas facetada (dos pirámides que se juntan en el canto), de oro pulido que refleja el cielo, con un
    // brillo cálido propio que de noche sube.
    const tip = (i: number): readonly [number, number] => {
      const r = i % 2 === 0 ? 1.65 : 0.7;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const sp: number[] = [];
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = tip(i);
      const [bx, by] = tip(i + 1);
      sp.push(0, 0, 0.46, ax, ay, 0, bx, by, 0, 0, 0, -0.46, bx, by, 0, ax, ay, 0);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    starGeo.computeVertexNormals();
    starMat = kit.own(
      kit.pbr
        ? new THREE.MeshStandardMaterial({ color: 0xffcb52, metalness: 1, roughness: 0.2, emissive: 0xff9a2a, emissiveIntensity: 0.35, flatShading: true })
        : new THREE.MeshLambertMaterial({ color: 0xffd24d, emissive: 0xffa21a, emissiveIntensity: 0.6 }),
    );
    star = kit.glow(new THREE.Mesh(kit.own(starGeo), starMat));
    star.position.set(2, 28.9, -3);
    group.add(star);
    if (kit.shadows) star.castShadow = true;

    // Microluces cálidas en hilo fino de cobre: enrolladas en las ramas principales (se ven bajo la copa y por sus huecos) y en
    // espiral entre las hojas de tres lóbulos, un poco hundidas en la piel, así unas asoman y otras brillan entre las hojas.
    const total = quality === "baja" ? 40 : quality === "media" ? 96 : 150;
    const pts: THREE.Vector3[] = [];
    const wire = (path: THREE.Vector3[]) => {
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), path.length * 3, 0.026, 5, false);
      kit.put(geo, "chrome", 0x9a643a, 0, 0, 0, group);
      geo.dispose();
    };
    for (const [bi, share, turns] of [
      [0, 0.52, 3.6],
      [1, 0.24, 2.3],
      [2, 0.24, 2.5],
    ] as const) {
      const [cx, cy, cz, r] = BLOBS[bi] ?? [0, 19, 0, 7];
      const n = Math.round(total * share);
      const path: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / Math.max(1, n - 1);
        const yy = -0.62 + f * 1.45;
        const rr = Math.sqrt(Math.max(0, 1 - yy * yy));
        const a = f * turns * Math.PI * 2 + bi * 1.9;
        const dir = new V(Math.cos(a) * rr, yy, Math.sin(a) * rr);
        const p = new V(cx, cy, cz).addScaledVector(dir, r * bulge(bi, dir.x, dir.y, dir.z) - 0.22);
        path.push(p);
        if (depthAt(p) < 0.5) pts.push(p);
      }
      wire(path);
    }
    if (quality !== "baja") {
      const F = new V();
      const G = new V();
      for (const bi of [1, 2, 4] as const) {
        const limb = limbs.get(bi);
        if (!limb) continue;
        const path: THREE.Vector3[] = [];
        const n = 64;
        for (let i = 0; i <= n; i++) {
          const u = 0.06 + (i / n) * 0.6;
          const p = along(limb.pts, u);
          T.subVectors(along(limb.pts, Math.min(1, u + 0.02)), along(limb.pts, Math.max(0, u - 0.02))).normalize();
          F.crossVectors(T, Y_UP).normalize();
          G.crossVectors(T, F);
          const a = (i / n) * 3.2 * Math.PI * 2 + bi;
          const rr = lerp(limb.r0, limb.r1, u) + 0.05;
          path.push(p.addScaledVector(F, Math.cos(a) * rr).addScaledVector(G, Math.sin(a) * rr));
        }
        wire(path);
        path.forEach((p, i) => {
          if (i % 4 === 2) pts.push(p);
        });
      }
    }
    const bulbGeo = kit.own(new THREE.SphereGeometry(0.11, 8, 6));
    bulbs = kit.glow(kit.instanced(bulbGeo, kit.emit(0xffffff), pts.length, false, false, group));
    const oo = new THREE.Object3D();
    pts.forEach((p, i) => {
      oo.position.copy(p);
      oo.updateMatrix();
      bulbs?.setMatrixAt(i, oo.matrix);
      bulbs?.setColorAt(i, new THREE.Color(bulbColors[i % bulbColors.length] ?? 0xffd9a0));
      bulbPhase.push(R() * 6.28);
    });
    bulbs.instanceMatrix.needsUpdate = true;
    // Halo aditivo: uno pequeño por microluz y uno grande, dorado, en la estrella.
    const hp = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => hp.set([p.x + group.position.x, p.y + group.position.y, p.z + group.position.z], i * 3));
    const halo = kit.glowPoints(hp, 1.35, 0xffd9a0);
    const starHalo = kit.glowPoints(new Float32Array([group.position.x + 2, group.position.y + 28.9, group.position.z - 3]), 6.5, 0xffc860);
    haloState.setOpacity = (k) => {
      halo.material.opacity = (0.12 + k * 0.7) * luz();
      starHalo.material.opacity = (0.25 + k * 0.6) * luz();
    };
    // Luz dorada de la estrella (y en alta, un foco más abajo): calientan la copa y la esquina derecha de noche.
    if (lighting.budget.festive > 0) {
      const l = lighting.light(new THREE.PointLight(0xffd070, 1, 35, 2), { day: 3, night: ctx.portada ? 34 : 300 }, luz);
      l.position.set(group.position.x + 2, group.position.y + (ctx.portada ? 28.6 : 27.2), group.position.z - (ctx.portada ? 0.6 : 2.2));
    }
    if (lighting.budget.festive > 2) {
      const l2 = lighting.light(new THREE.PointLight(ctx.portada ? 0xffb36a : 0xff7a66, 1, 31, 2), { day: 2, night: ctx.portada ? 190 : 175 }, luz);
      l2.position.set(group.position.x + 4.5, group.position.y + 17, group.position.z + 6.5);
    }
  }

  // Lo que el árbol anterior gastaba del azar compartido (ver OLD_TREE_DRAWS).
  while (draws < (OLD_TREE_DRAWS[quality][xmas ? 1 : 0] ?? 0)) rand();

  let nextTwinkle = 0;
  const col = new THREE.Color();
  return {
    group,
    update(t) {
      leafTime.value = t;
      sunLight();
      pivot.rotation.x = Math.sin(t * 1.35) * 0.2;
      pivot.rotation.z = Math.cos(t * 1.35) * 0.13;
      if (star) star.rotation.y = Math.sin(t * 0.8) * 0.5;
      colgantes.forEach((g, i) => {
        g.rotation.z = Math.sin(t * 1.1 + i * 1.8) * 0.05;
        g.rotation.x = Math.cos(t * 0.9 + i) * 0.035;
      });
      if (buho) {
        // Gira la cabeza a golpes, como los búhos, y parpadea despacio.
        const paso = Math.floor(t / 2.7);
        const de = Math.sin(paso * 12.9898) * 1.15;
        const a = Math.sin((paso + 1) * 12.9898) * 1.15;
        buho.cabeza.rotation.y = lerp(de, a, smooth(0.86, 1, (t / 2.7) % 1));
        const p = t % 5.3;
        buho.ojos.scale.y = p < 0.22 ? Math.max(0.06, Math.abs(p - 0.11) / 0.11) : 1;
        buho.g.scale.y = 1 + Math.sin(t * 1.6) * 0.012;
      }
      if (bulbs && t > nextTwinkle) {
        nextTwinkle = t + 1 / 18;
        for (let i = 0; i < bulbs.count; i++) {
          const k = 0.55 + 0.45 * Math.sin(t * (1.6 + (i % 5) * 0.37) + (bulbPhase[i] ?? 0));
          bulbs.setColorAt(i, col.setHex(bulbColors[i % bulbColors.length] ?? 0xffffff).multiplyScalar((0.35 + k * 0.85) * luz()));
        }
        if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
      }
    },
    night(k) {
      look.uTrans.value = lerp(0.14, 0.04, k);
      sunLight();
      haloState.setOpacity?.(k);
      if (llamas) llamas.color.setHex(mix(0xc9b390, 0xffd08a, k)).multiplyScalar(0.12 + 0.88 * luz());
      if (resplandor) resplandor.opacity = 0.85 * k * luz();
      if (starMat) starMat.emissiveIntensity = ((kit.pbr ? 0.35 : 0.6) + k * (ctx.portada ? 0.12 : 1.25)) * luz();
    },
  };
}

/* ---------- guirnalda ---------- */

export function buildGarland(ctx: Ctx): Part {
  const { kit, rand, xmas, quality, lighting } = ctx;
  const luz = () => ctx.portada?.luces.guirnalda ?? 1;
  // Dos postes en las esquinas traseras de la tarima.
  const [ax, bx, pz, top] = [DECK.x0 + 0.6, DECK.x1 - 0.6, DECK.z0 + 0.4, 21] as const;
  const POLE = 0x6f4e37;
  for (const x of [ax, bx]) {
    kit.put(new THREE.CylinderGeometry(0.24, 0.3, top, 14, 1, true), "bark", shade(POLE, 0.92), x, top / 2, pz);
    kit.put(new THREE.CylinderGeometry(0.5, 0.42, 0.34, 16), "bark", shade(POLE, 0.8), x, top + 0.12, pz);
    kit.put(new THREE.CylinderGeometry(0.62, 0.78, 0.5, 16), "bark", shade(POLE, 0.7), x, 0.25, pz);
    kit.blob(x, 0, pz, 1.4, 1.4, 1);
  }
  // Curva catenaria y = a·cosh(x/a): `a` sale de pedir que la flecha sea de 4,2 en el vano.
  const L = bx - ax;
  const sag = 4.2;
  let a = 30;
  for (let i = 0; i < 40; i++) {
    const f = a * (Math.cosh(L / 2 / a) - 1) - sag;
    const df = Math.cosh(L / 2 / a) - 1 - (L / 2 / a) * Math.sinh(L / 2 / a);
    a -= f / df;
  }
  const xc = (ax + bx) / 2;
  const yAt = (x: number) => top - 0.5 - sag + a * (Math.cosh((x - xc) / a) - 1);
  const wire: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = lerp(ax, bx, i / 60);
    wire.push(new THREE.Vector3(x, yAt(x), pz));
  }
  // Cable de dos hilos de PVC negro trenzados a lo largo de la catenaria (fuera de alta, un solo hilo: de lejos no se nota).
  const guide = new THREE.CatmullRomCurve3(wire);
  if (quality !== "alta") {
    const g = cableGeometry(guide, 0.05, 120, 6);
    kit.put(g, "plastic", 0x161616, 0, 0, 0);
    g.dispose();
  } else {
    const turns = Math.round(guide.getLength() / 0.42);
    for (const phase of [0, Math.PI]) {
      const pts = helixAround(guide, 0.036, turns, 0, 1, turns * 9, phase);
      const g = cableGeometry(new THREE.CatmullRomCurve3(pts), 0.032, pts.length, 5);
      kit.put(g, "plastic", 0x161616, 0, 0, 0);
      g.dispose();
    }
  }

  // Bombillas equiespaciadas por longitud de arco: portalámparas de plástico negro con su pinza al cable y su anillo, el
  // cristal de color translúcido (que brilla con su color) y, dentro, el filamento cálido.
  const arc: number[] = [0];
  for (let i = 1; i < wire.length; i++) arc.push((arc[i - 1] ?? 0) + (wire[i]?.distanceTo(wire[i - 1] ?? wire[i] ?? new THREE.Vector3()) ?? 0));
  const total = arc[arc.length - 1] ?? 1;
  const n = quality === "baja" ? 20 : 30;
  const palette = xmas ? [0xff5a5a, 0xffd24d, 0x58b8ff, 0x7ee08a] : [0xfff0c2, 0xffe3a0];
  const pos = new Float32Array(n * 3);
  const bulbPos: THREE.Vector3[] = [];
  const clip = new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6);
  const socket = new THREE.CylinderGeometry(0.115, 0.1, 0.3, 14);
  const ridge = new THREE.TorusGeometry(0.112, 0.022, 6, 14).rotateX(Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const target = ((i + 0.5) / n) * total;
    let j = 1;
    while (j < arc.length - 1 && (arc[j] ?? 0) < target) j++;
    const a0 = arc[j - 1] ?? 0;
    const a1 = arc[j] ?? 1;
    const u = (target - a0) / Math.max(1e-6, a1 - a0);
    const p = (wire[j - 1] ?? new THREE.Vector3()).clone().lerp(wire[j] ?? new THREE.Vector3(), u);
    kit.put(clip, "plastic", 0x161616, p.x, p.y - 0.1, p.z);
    kit.put(socket, "plastic", 0x121212, p.x, p.y - 0.33, p.z);
    kit.put(ridge, "plastic", 0x121212, p.x, p.y - 0.24, p.z);
    bulbPos.push(new THREE.Vector3(p.x, p.y - 0.48 + (rand() - 0.5) * 0.02, p.z));
  }
  clip.dispose();
  socket.dispose();
  ridge.dispose();
  // Cristal: perfil de bombilla de vela (cuello estrecho, panza y punta redondeada), de abajo arriba.
  const profile = [
    [0.001, -0.66],
    [0.07, -0.64],
    [0.14, -0.57],
    [0.19, -0.45],
    [0.2, -0.34],
    [0.17, -0.22],
    [0.12, -0.11],
    [0.095, -0.03],
    [0.095, 0],
  ].map(([x = 0, y = 0]) => new THREE.Vector2(x, y));
  const glow = { value: 0.9 };
  const glassMat = kit.pbr
    ? kit.own(colorGlow(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false }), glow))
    : kit.emit(0xffffff);
  const bulbs = kit.glow(kit.instanced(kit.own(new THREE.LatheGeometry(profile, 14)), glassMat, n, false, false));
  // Filamento: un rizo vertical sostenido por dos alambres.
  let filaments: THREE.InstancedMesh | null = null;
  if (kit.pbr) {
    const coil = new THREE.TorusGeometry(0.045, 0.01, 4, 12).translate(0, -0.33, 0);
    const legs = [-1, 1].map((sx) => new THREE.CylinderGeometry(0.006, 0.006, 0.26, 4).translate(sx * 0.04, -0.17, 0));
    const filGeo = kit.own(fuse([coil, ...legs]));
    coil.dispose();
    legs.forEach((l) => l.dispose());
    filaments = kit.glow(kit.instanced(filGeo, kit.own(new THREE.MeshBasicMaterial({ color: 0xffe2a6, toneMapped: false })), n, false, false));
  }
  const o = new THREE.Object3D();
  bulbPos.forEach((p, i) => {
    o.position.copy(p);
    o.rotation.set(0, rand() * Math.PI, 0);
    o.updateMatrix();
    bulbs.setMatrixAt(i, o.matrix);
    filaments?.setMatrixAt(i, o.matrix);
    bulbs.setColorAt(i, new THREE.Color(palette[i % palette.length] ?? 0xfff0c2));
    pos.set([p.x, p.y - 0.36, p.z], i * 3);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  if (filaments) filaments.instanceMatrix.needsUpdate = true;
  const halo = kit.glowPoints(pos, 3.3, 0xffffff);

  // Focos cálidos a lo largo del vano (de noche iluminan el escritorio y el prado).
  const spots = lighting.budget.festive > 1 ? (lighting.budget.festive > 3 ? [0.22, 0.5, 0.78] : [0.5]) : [];
  for (const u of spots) {
    const x = lerp(ax, bx, u);
    const l = lighting.light(new THREE.PointLight(0xffd29a, 1, ctx.portada ? 34 : 26, 2), { day: 1, night: ctx.portada ? 150 : 85 }, () => clamp01(luz() * n - u * n + 1));
    l.position.set(x, yAt(x) - 0.8, pz + 1.2);
  }

  const base = new THREE.Color();
  let next = 0;
  let puestas = -1;
  return {
    update(t) {
      if (t < next) return;
      next = t + 1 / 16;
      // En la entrada las bombillas se prenden de un poste al otro.
      const van = luz() * n;
      if (van !== puestas) {
        puestas = van;
        halo.geo.setDrawRange(0, Math.floor(van));
        if (filaments) filaments.count = Math.floor(van);
      }
      for (let i = 0; i < n; i++) {
        const k = 0.62 + 0.38 * Math.sin(t * (1.9 + (i % 4) * 0.5) + i * 1.3);
        bulbs.setColorAt(i, base.setHex(palette[i % palette.length] ?? 0xfff0c2).multiplyScalar((0.55 + k * 0.7) * lerp(0.04, 1, clamp01(van - i))));
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    },
    night(k) {
      halo.material.opacity = 0.05 + k * 0.85;
      glow.value = 0.9 + k * 1.3;
    },
  };
}

/* ---------- regalos ---------- */

/**
 * Cinta: tira de sección rectangular (ancho `w`, grosor `t`) por los puntos `pts`. El ancho sigue `side` (un vector fijo: las
 * lazadas, de canto) o, si es null, queda tumbado (las colas, sobre la tapa). `cut` corta el extremo final en diagonal.
 */
function ribbonStrip(pts: THREE.Vector3[], w: number, t: number, side: THREE.Vector3 | null, cut = 0): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const n = Math.max(8, pts.length * 5);
  const up = new THREE.Vector3(0, 1, 0);
  type Ring = { c: THREE.Vector3[]; W: THREE.Vector3; N: THREE.Vector3 };
  const rings: Ring[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const P = curve.getPointAt(u);
    const T = curve.getTangentAt(u);
    const W = side ? side.clone().addScaledVector(T, -side.dot(T)).normalize() : up.clone().cross(T).normalize();
    const N = new THREE.Vector3().crossVectors(T, W).normalize();
    const a = P.clone().addScaledVector(W, w / 2);
    const b = P.clone().addScaledVector(W, -w / 2);
    if (i === n && cut) {
      a.addScaledVector(T, cut);
      b.addScaledVector(T, -cut);
    }
    rings.push({ c: [a.clone().addScaledVector(N, t / 2), b.clone().addScaledVector(N, t / 2), b.clone().addScaledVector(N, -t / 2), a.clone().addScaledVector(N, -t / 2)], W, N });
  }
  // Cuatro caras (haz, canto, envés, canto), cada una con su normal; cada triángulo, girado hacia la suya.
  const faceNormal = (r: Ring, f: number) => (f === 0 ? r.N : f === 1 ? r.W.clone().negate() : f === 2 ? r.N.clone().negate() : r.W);
  const pos: number[] = [];
  const nor: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let f = 0; f < 4; f++) {
    for (let i = 0; i < n; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      if (!r0 || !r1) continue;
      const q = [r0.c[f], r0.c[(f + 1) % 4], r1.c[(f + 1) % 4], r1.c[f]];
      const qn = [faceNormal(r0, f), faceNormal(r0, f), faceNormal(r1, f), faceNormal(r1, f)];
      for (const tri of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        const [A, B, C] = tri.map((k) => q[k] ?? up);
        if (!A || !B || !C) continue;
        e1.subVectors(B, A);
        e2.subVectors(C, A);
        const order = e1.cross(e2).dot(qn[tri[0] ?? 0] ?? up) >= 0 ? tri : [tri[0] ?? 0, tri[2] ?? 0, tri[1] ?? 0];
        for (const k of order) {
          const P = q[k] ?? up;
          const Nn = qn[k] ?? up;
          pos.push(P.x, P.y, P.z);
          nor.push(Nn.x, Nn.y, Nn.z);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return geo;
}

/** Pinta una geometría entera de un color (para fundir piezas de colores distintos en una malla). */
function tint(geo: THREE.BufferGeometry, rgb: number): THREE.BufferGeometry {
  const c = new THREE.Color(rgb);
  const n = geo.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return geo;
}

/** Estampado del papel de cada regalo (en el orden de `GIFTS`): rayas, lunares, copos, cuadros y estrellas. */
const PAPER = [0, 1, 3, 4, 2] as const;

/**
 * Regalos (temporada): caja y tapa forradas de papel estampado satinado, y la cinta de raso (una malla para todos): dos bandas
 * que abrazan la caja, un lazo de dos lazadas en gota, el nudo y dos colas con el extremo cortado en diagonal.
 */
export function buildGifts(ctx: Ctx): void {
  if (!ctx.xmas) return;
  const { kit, scene } = ctx;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const ribbons: THREE.BufferGeometry[] = [];
  GIFTS.forEach(([x, z, s, body, ribbon, y, ry], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);
    g.updateMatrixWorld(true);
    const paper = kit.own(giftPaperTexture(body, ribbon, PAPER[i % PAPER.length] ?? 0, 70 + i));
    const box = [roundedBox(s, s * 0.82, s, 0.09).clone().translate(0, s * 0.41, 0), roundedBox(s + 0.14, s * 0.2, s + 0.14, 0.08).clone().translate(0, s * 0.92, 0)];
    kit.mesh(fuse(box, ["position", "normal", "uv"]), kit.mat("paper", 0xffffff, { map: paper, rough: 0.5 }), 0, 0, 0, g);
    box.forEach((b) => b.dispose());
    const lidTop = s * 1.02 + 0.015;
    const knot = V(0, lidTop + 0.1, 0);
    const R = (0.34 + s * 0.05) * 2.2;
    const loop = (sx: number) =>
      [
        [0.04, 0.03],
        [0.22, 0.2],
        [0.5, 0.34],
        [0.78, 0.3],
        [0.86, 0.12],
        [0.66, 0.0],
        [0.36, -0.02],
        [0.08, 0.0],
      ].map(([lx = 0, ly = 0]) => V(sx * lx * R, ly * R, 0).add(knot));
    const parts = [
      roundedBox(0.3, s * 1.02 + 0.03, s + 0.19, 0.05).clone().translate(0, s * 0.51, 0),
      roundedBox(s + 0.19, s * 1.02 + 0.03, 0.3, 0.05).clone().translate(0, s * 0.51, 0),
      ribbonStrip(loop(1), 0.3, 0.03, V(0, 0, 1)),
      ribbonStrip(loop(-1), 0.3, 0.03, V(0, 0, 1)),
      new THREE.SphereGeometry(0.19, 14, 10).scale(1, 0.8, 1.25).translate(knot.x, knot.y, knot.z),
      ribbonStrip([V(0.05, -0.04, 0.12), V(0.14, -0.08, 0.38), V(0.22, -0.085, 0.66)].map((p) => p.add(knot)), 0.2, 0.025, null, 0.07),
      ribbonStrip([V(-0.05, -0.04, 0.12), V(-0.12, -0.08, 0.4), V(-0.19, -0.085, 0.7)].map((p) => p.add(knot)), 0.2, 0.025, null, -0.07),
    ];
    for (const p of parts) ribbons.push(tint(p, ribbon).applyMatrix4(g.matrixWorld));
    kit.blob(x, y, z, s * 0.95, s * 0.95, 1.1);
  });
  const satin = kit.own(
    kit.pbr
      ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, sheen: 1, sheenRoughness: 0.3, sheenColor: 0xffffff })
      : new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  kit.mesh(fuse(ribbons, ["position", "normal", "color"]), satin, 0, 0, 0);
  ribbons.forEach((r) => r.dispose());
}

/* ---------- partículas y bichos ---------- */

/** Hoja suelta: contorno de hoja con su punta (dos curvas), plana. */
function leafShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.3);
  s.quadraticCurveTo(0.26, -0.06, 0, 0.32);
  s.quadraticCurveTo(-0.26, -0.06, 0, -0.3);
  return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2);
}

/** Ala de mariosa: dos lóbulos redondeados que salen de la bisagra (en x positiva). */
function wingShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.02);
  s.bezierCurveTo(0.16, 0.5, 0.72, 0.56, 0.84, 0.18);
  s.bezierCurveTo(0.9, -0.04, 0.62, -0.08, 0.5, -0.06);
  s.bezierCurveTo(0.66, -0.3, 0.44, -0.5, 0.24, -0.38);
  s.quadraticCurveTo(0.08, -0.24, 0, -0.02);
  return new THREE.ShapeGeometry(s, 10).rotateX(-Math.PI / 2);
}

export function buildFx(ctx: Ctx): Part {
  const { kit, scene, rand, quality, xmas } = ctx;
  const updaters: ((t: number, dt: number) => void)[] = [];
  const nightHooks: ((k: number) => void)[] = [];
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  type Flake = { x: number; y: number; z: number; vy: number; ph: number; spin: number; size: number; amp: number; freq: number };
  if (xmas) {
    /* --- nieve: copos redondos y suaves, cada uno con su tamaño, su caída y su balanceo --- */
    const count = quality === "alta" ? 240 : quality === "media" ? 150 : 70;
    const snow = kit.softPoints(count, 0xffffff);
    // Un copo que toca el suelo vuelve arriba en el mismo objeto (el bucle no crea nada). El orden de las llamadas al azar es
    // el de siempre: el azar es compartido y con semilla, y lo que viene después depende de él.
    const reset = (p: Flake, initial: boolean): Flake => {
      p.x = -32 + rand() * 72;
      p.y = initial ? rand() * 42 : 42 - rand() * 3;
      p.z = -28 + rand() * 58;
      p.vy = 1.1 + rand() * 2.2;
      p.ph = rand() * 6.28;
      p.spin = 0;
      p.size = 0.12 + rand() * rand() * 0.45 + 0.08;
      p.amp = 0.35 + rand() * 1.15;
      p.freq = 0.5 + rand() * 1.1;
      return p;
    };
    const st = Array.from({ length: count }, () => reset({ x: 0, y: 0, z: 0, vy: 0, ph: 0, spin: 0, size: 0, amp: 0, freq: 0 }, true));
    const place = (t: number, dt: number) => {
      for (let i = 0; i < st.length; i++) {
        const p = st[i]!;
        p.y -= p.vy * dt;
        // Balanceo pendular: la deriva lateral oscila con su propia amplitud y frecuencia, más una brisa común.
        p.x += (Math.sin(t * p.freq + p.ph) * p.amp * 0.55 + 0.28) * dt;
        p.z += Math.cos(t * p.freq * 0.8 + p.ph) * p.amp * 0.3 * dt;
        if (p.y < 0.4) reset(p, false);
        snow.position[i * 3] = p.x;
        snow.position[i * 3 + 1] = p.y;
        snow.position[i * 3 + 2] = p.z;
        snow.size[i] = p.size * 1.9;
        // Se funden al tocar el suelo en vez de desaparecer de golpe.
        snow.alpha[i] = 0.92 * Math.min(1, (p.y - 0.4) / 1.2);
      }
      snow.touch();
    };
    place(2, 0);
    updaters.push(place);
    nightHooks.push((k) => snow.color.setHex(mix(0xffffff, 0xb4c4ea, k)));
  } else {
    /* --- fuera de temporada, hojas que caen del árbol girando --- */
    const count = quality === "baja" ? 8 : 16;
    const geo = kit.own(leafShape());
    const material = kit.own(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    const parts = new THREE.InstancedMesh(geo, material, count);
    parts.frustumCulled = false;
    const leafColors = [0x8fc650, 0x6fae43, 0xd2a23a, 0xc86b3a];
    // Como la nieve: la hoja que llega al suelo vuelve arriba en el mismo objeto, con el azar en el orden de siempre.
    const reset = (p: Flake, initial: boolean): Flake => {
      p.x = TREE.x - 8 + rand() * 15;
      p.y = initial ? 10 + rand() * 7 : 17 - rand() * 2;
      p.z = TREE.z - 6 + rand() * 11;
      p.vy = 0.9 + rand() * 0.9;
      p.ph = rand() * 6.28;
      p.spin = 1 + rand() * 2.5;
      p.size = 1;
      p.amp = 0.9;
      p.freq = 0.7;
      return p;
    };
    const st = Array.from({ length: count }, (_, i) => {
      parts.setColorAt(i, tmpCol.setHex(leafColors[i % leafColors.length] ?? 0x8fc650));
      return reset({ x: 0, y: 0, z: 0, vy: 0, ph: 0, spin: 0, size: 0, amp: 0, freq: 0 }, true);
    });
    if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
    scene.add(parts);
    const place = (t: number, dt: number) => {
      for (let i = 0; i < st.length; i++) {
        const p = st[i]!;
        p.y -= p.vy * dt;
        p.x += (Math.sin(t * p.freq + p.ph) * p.amp * 0.55 + 1.1) * dt;
        p.z += Math.cos(t * p.freq * 0.8 + p.ph) * p.amp * 0.3 * dt;
        if (p.y < 0.4) reset(p, false);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * p.spin * 0.6 + p.ph, t * p.spin, p.ph);
        dummy.scale.setScalar(p.size);
        dummy.updateMatrix();
        parts.setMatrixAt(i, dummy.matrix);
      }
      parts.instanceMatrix.needsUpdate = true;
    };
    place(2, 0);
    updaters.push(place);
  }

  /* --- mariposas de día (en temporada no: hace frío) --- */
  const butterflies = new THREE.Group();
  {
    scene.add(butterflies);
    const palette = [0xff9a3c, 0x58b8ff, 0xffffff, 0xff6b9a];
    const count = xmas ? 0 : quality === "baja" ? 2 : 4;
    const homes: [number, number, number, number][] = [
      [16, 13, 5, 3.4],
      [-3, 14, 6, 3],
      [8, 16, 7, 3],
      [-9, 11, 4, 3.4],
    ];
    const wingR = count ? kit.own(wingShape()) : null;
    const wingL = count ? kit.own(wingShape().scale(-1, 1, 1)) : null;
    const bodyGeo = count ? kit.own(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8).rotateX(Math.PI / 2)) : null;
    const flies: { g: THREE.Group; l: THREE.Group; r: THREE.Group; cx: number; cz: number; rx: number; rz: number; y: number; sp: number; ph: number }[] = [];
    for (let i = 0; i < count && wingR && wingL && bodyGeo; i++) {
      const home = homes[i % homes.length] ?? [0, 12, 5, 3];
      const g = new THREE.Group();
      const wingMat = kit.mat("plastic", palette[i % palette.length] ?? 0xffffff, { side: THREE.DoubleSide });
      const mk = (geo: THREE.BufferGeometry) => {
        const pivot = new THREE.Group();
        pivot.add(new THREE.Mesh(geo, wingMat));
        g.add(pivot);
        return pivot;
      };
      const l = mk(wingL);
      const r = mk(wingR);
      g.add(new THREE.Mesh(bodyGeo, kit.mat("matte", 0x2b2926)));
      butterflies.add(g);
      flies.push({ g, l, r, cx: home[0], cz: home[1], rx: home[2], rz: home[3], y: 3.4 + (i % 3) * 0.9, sp: 0.32 + i * 0.07, ph: i * 1.9 });
    }
    updaters.push((t) => {
      for (const f of flies) {
        const a = t * f.sp + f.ph;
        const x = f.cx + Math.sin(a) * f.rx;
        const z = f.cz + Math.cos(a * 0.83 + f.ph) * f.rz;
        const nx = f.cx + Math.sin(a + 0.05) * f.rx;
        const nz = f.cz + Math.cos((a + 0.05) * 0.83 + f.ph) * f.rz;
        f.g.position.set(x, f.y + Math.sin(t * 1.6 + f.ph) * 0.7, z);
        f.g.rotation.y = Math.atan2(nx - x, nz - z);
        const flap = 0.15 + (Math.sin(t * 26 + f.ph) * 0.5 + 0.5) * 1.0;
        f.l.rotation.z = -flap;
        f.r.rotation.z = flap;
      }
    });
    nightHooks.push((k) => {
      butterflies.visible = k < 0.5;
    });
  }

  /* --- luciérnagas de noche --- */
  {
    const n = quality === "baja" ? 18 : 34;
    const pos = new Float32Array(n * 3);
    const seeds = Array.from({ length: n }, () => ({ cx: -26 + rand() * 60, cz: -14 + rand() * 36, cy: 1.2 + rand() * 5, rx: 1.5 + rand() * 3, rz: 1.5 + rand() * 3, sp: 0.2 + rand() * 0.35, ph: rand() * 6.28 }));
    const fl = kit.glowPoints(pos, 1.5, 0xe8ff9a);
    fl.pts.visible = false;
    const flPos = fl.geo.getAttribute("position") as THREE.BufferAttribute;
    const place = (t: number) => {
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i]!;
        pos[i * 3] = s.cx + Math.sin(t * s.sp + s.ph) * s.rx;
        pos[i * 3 + 1] = s.cy + Math.sin(t * s.sp * 1.7 + s.ph) * 0.9;
        pos[i * 3 + 2] = s.cz + Math.cos(t * s.sp * 0.9 + s.ph) * s.rz;
      }
      flPos.needsUpdate = true;
    };
    place(1);
    let nightK = 0;
    updaters.push((t) => {
      if (nightK < 0.02) return;
      place(t);
      fl.material.opacity = nightK * (0.65 + Math.sin(t * 2.1) * 0.25);
    });
    nightHooks.push((k) => {
      nightK = k;
      fl.pts.visible = k > 0.02;
      fl.material.opacity = k * 0.7;
    });
  }

  return {
    update(t, dt) {
      for (const u of updaters) u(t, dt);
    },
    night(k) {
      for (const h of nightHooks) h(k);
    },
  };
}
