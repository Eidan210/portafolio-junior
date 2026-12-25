/**
 * Luz del diorama: tone mapping, entorno, luz ambiente, sol con sombras suaves y el registro de las luces cálidas que
 * ponen los demás módulos (el foco de la lámpara, el brillo de las pantallas y de las bombillas de fiesta).
 *
 *  - `ACESFilmicToneMapping`, la curva de cine: sombras con cuerpo y brillos que se funden a blanco sin quemar. three.js
 *    multiplica por `exposición / 0,6` antes de la curva. La exposición se fijó midiendo píxeles en capturas: 0,8 de día y
 *    0,88 de noche, un punto por encima de la que dejaba el naranja de Clawd donde estaba con la curva anterior (0,75 y 0,8),
 *    para una escena cálida y luminosa. El color del cielo y la niebla no pasan por la curva: la noche no se aclara con ella.
 *    ACES le quita algo de saturación a todo (≈ 17 % en Clawd): en Clawd se acepta tal cual (su material no se toca); la hierba, la
 *    madera y el árbol la recuperan en su propio color. Las pantallas y las luces pequeñas no pasan por la curva
 *    (`toneMapped: false`): muestran su diseño exacto.
 *  - Un relleno suave (direccional, sin sombra, desde delante a la derecha y bajo): cálido de noche (0,45) y casi blanco de día
 *    (0,3). Levanta las sombras de los personajes y del hueco bajo la mesa sin agrisar los negros del cielo.
 *  - El entorno (IBL) son dos cielos procedurales convertidos con PMREM: el de día (degradado, el sol y dos ventanas altas) y
 *    el de noche (azul marino, la luna y unos puntos cálidos bajos: las guirnaldas y la lámpara). Lo reflejan metales,
 *    cerámica y cristales, borroso según la rugosidad. Solo en calidad media y alta.
 *  - Las sombras del sol usan `PCFShadowMap`: en three 0.187 `PCFSoftShadowMap` ya no existe, y el PCF actual (disco de
 *    Vogel con ruido) es el suave; `shadow.radius` gobierna cuánto se difumina el borde.
 *  - De día las luces cálidas apenas se notan; de noche toman el relevo. `setNight(k)` mezcla todo con un fundido.
 */
import * as THREE from "three";
import type { Portada } from "@/scene/ctx";
import { lerp } from "@/scene/kit";
import type { SceneQuality } from "@/scene/world";

type Tint = { day: number; night: number };

/** Día y noche: la escena interpola entre estos dos conjuntos de colores e intensidades. */
const LOOK_BASE = {
  day: { sky: new THREE.Color(0xe3ecd2), hemiSky: new THREE.Color(0xfff6df), hemiGround: new THREE.Color(0x7a9a55), sun: new THREE.Color(0xffefcc), hemi: 0.75, sunI: 3.1, env: 0.55, exposure: 0.8, fill: new THREE.Color(0xfff1dc), fillI: 0.3 },
  night: { sky: new THREE.Color(0x0d1530), hemiSky: new THREE.Color(0x7f8cff), hemiGround: new THREE.Color(0x1a3a35), sun: new THREE.Color(0xaec2ff), hemi: 0.5, sunI: 0.95, env: 0.7, exposure: 0.88, fill: new THREE.Color(0xffc890), fillI: 0.45 },
};

/** La portada nueva: noche más honda en lo que no tiene luz, luna que recorta por detrás y el cálido de las bombillas al mando. */
const LOOK_PORTADA: typeof LOOK_BASE = {
  day: { ...LOOK_BASE.day, sky: new THREE.Color(0xdde8e4), hemi: 0.85 },
  night: { sky: new THREE.Color(0x141f42), hemiSky: new THREE.Color(0x6f86d8), hemiGround: new THREE.Color(0x1b2a34), sun: new THREE.Color(0xa9c2ff), hemi: 0.42, sunI: 1.5, env: 0.55, exposure: 0.92, fill: new THREE.Color(0xffc08a), fillI: 0.5 },
};

/** Cuántas luces reales (cada una cuesta en cada píxel) se permiten por calidad. */
export type LightBudget = { screens: number; festive: number; lamp: boolean; lampShadow: boolean };

export type Lighting = {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  /** Color de fondo y de la niebla (se mezcla de día a noche). */
  sky: THREE.Color;
  budget: LightBudget;
  /** Registra una luz que va de `day` a `night` de intensidad con el fundido. */
  light: <T extends THREE.Light>(l: T, tint: Tint, nivel?: () => number) => T;
  /** 0 = día, 1 = noche. */
  setNight: (k: number) => void;
  dispose: () => void;
};

type Env = { texture: THREE.Texture; dispose: () => void };

/** Un brillo del cielo que reflejan metales y cristales: una esfera en la dirección `dir`, `k` veces más brillante que su color. */
type Glow = { dir: THREE.Vector3; r: number; color: number; k: number };

/** Cúpula de cielo: degradado de suelo a horizonte a cénit, brillos puntuales y paneles (ventanas altas) para reflejos largos. */
type Dome = { top: number; horizon: number; ground: number; glows: Glow[]; panels: { at: THREE.Vector3; w: number; h: number; color: number; k: number }[] };

/** Convierte una cúpula en un mapa de entorno con PMREM (reflejos borrosos según la rugosidad de cada material). */
function domeEnvironment(renderer: THREE.WebGLRenderer, dome: Dome): Env {
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color(dome.top);
  const horizon = new THREE.Color(dome.horizon);
  const ground = new THREE.Color(dome.ground);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 50;
    if (y >= 0) c.copy(horizon).lerp(top, Math.pow(y, 0.55));
    else c.copy(horizon).lerp(ground, Math.pow(-y, 0.4));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const owned: { dispose: () => void }[] = [geo];
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  owned.push(domeMat);
  env.add(new THREE.Mesh(geo, domeMat));
  for (const g of dome.glows) {
    const gg = new THREE.SphereGeometry(g.r, 16, 8);
    const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(g.color).multiplyScalar(g.k) });
    const m = new THREE.Mesh(gg, gm);
    m.position.copy(g.dir).setLength(42);
    env.add(m);
    owned.push(gg, gm);
  }
  for (const p of dome.panels) {
    const pg = new THREE.PlaneGeometry(p.w, p.h);
    const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.k), side: THREE.DoubleSide });
    const m = new THREE.Mesh(pg, pm);
    m.position.copy(p.at);
    m.lookAt(0, 0, 0);
    env.add(m);
    owned.push(pg, pm);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.03);
  pmrem.dispose();
  for (const o of owned) o.dispose();
  return { texture: rt.texture, dispose: () => rt.dispose() };
}

/** De día: horizonte cálido, cielo azul, prado verde, el sol muy brillante y dos ventanas altas (reflejos largos y limpios). */
const dayDome = (sunDir: THREE.Vector3): Dome => ({
  top: 0x8fbbea,
  horizon: 0xfff0d2,
  ground: 0x86a35a,
  glows: [{ dir: sunDir, r: 4.5, color: 0xfff1cf, k: 22 }],
  panels: [
    { at: new THREE.Vector3(32, 26, 10), w: 24, h: 9, color: 0xfff6e4, k: 2.2 },
    { at: new THREE.Vector3(-6, 30, 34), w: 24, h: 9, color: 0xfff6e4, k: 2.2 },
  ],
});

/**
 * De noche: azul marino que aclara en el horizonte, la luna (donde de día está el sol: la luz de luna sale de ahí), un panel
 * azul grisáceo alto (el resplandor del cielo en los cristales) y unos puntos cálidos bajos, del lado de la cámara: las
 * guirnaldas y la lámpara, que de noche son lo que brilla en los metales.
 */
const nightDome = (moonDir: THREE.Vector3): Dome => ({
  top: 0x070c22,
  horizon: 0x222c4c,
  ground: 0x0b1610,
  glows: [
    { dir: moonDir, r: 2.4, color: 0xdfe8ff, k: 9 },
    { dir: new THREE.Vector3(0.62, 0.16, 0.77), r: 1.7, color: 0xffb36b, k: 4 },
    { dir: new THREE.Vector3(-0.7, 0.22, 0.68), r: 1.5, color: 0xffc27f, k: 3.5 },
    { dir: new THREE.Vector3(0.12, 0.3, 0.95), r: 1.3, color: 0xff9f5a, k: 3 },
  ],
  panels: [{ at: new THREE.Vector3(10, 30, 26), w: 26, h: 10, color: 0x4a5a8c, k: 0.9 }],
});

export function createLighting(renderer: THREE.WebGLRenderer, scene: THREE.Scene, quality: SceneQuality, shadows: boolean, portada?: Portada): Lighting {
  const pbr = quality !== "baja";
  const LOOK = portada ? LOOK_PORTADA : LOOK_BASE;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LOOK.day.exposure;
  if (shadows) renderer.shadowMap.type = THREE.PCFShadowMap;

  const sky = new THREE.Color(0xe3ecd2);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 85, 170);

  const hemi = new THREE.HemisphereLight(0xfff6df, 0x7a9a55, LOOK.day.hemi);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffefcc, LOOK.day.sunI);
  sun.position.set(-26, 48, 30);
  sun.target.position.set(3, 0, -2);
  if (shadows) {
    sun.castShadow = true;
    const size = quality === "alta" ? 2048 : 1024;
    sun.shadow.mapSize.set(size, size);
    const sc = sun.shadow.camera;
    // Ajustada a lo que proyecta sombra visible, medido en el espacio de la luz: la tarima entera (≈ 42,5 × 21), los postes
    // de la guirnalda, la silla con Clawd y la copa del árbol, con un margen. Es asimétrica (la copa del árbol queda alta en
    // la vista del sol): 49 × 55 en vez de 84 × 84, así cada texel cubre la mitad de superficie y los bordes salen más finos.
    sc.left = -23;
    sc.right = 26;
    sc.top = 35;
    sc.bottom = -20;
    sc.near = 30;
    sc.far = 95;
    sc.updateProjectionMatrix();
    // Sin acné: un sesgo de profundidad pequeño (el rango de profundidad es corto) y un desplazamiento a lo largo de la normal
    // de algo más de un texel (≈ 0,027 en alta).
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = quality === "alta" ? 0.06 : 0.09;
    sun.shadow.radius = quality === "alta" ? 4 : 3;
    if (portada) {
      // De noche la luz llega por detrás (la luna): el encuadre de la sombra cubre la tarima y el árbol desde los dos lados.
      Object.assign(sc, { left: -34, right: 34, top: 36, bottom: -30, near: 5, far: 140 });
      sc.updateProjectionMatrix();
      sun.shadow.normalBias = quality === "alta" ? 0.09 : 0.13;
    }
  }
  const solDia = sun.position.clone();
  const solNoche = portada ? portada.luna.clone().multiplyScalar(66).add(sun.target.position) : solDia;
  scene.add(sun, sun.target);

  // Relleno: direccional, sin sombra, baja y desde delante a la derecha (de donde mira la cámara). Aclara las caras que el sol
  // y la lámpara dejan en penumbra (Clawd, el gato dormido, el hueco bajo la mesa); el cielo no es una superficie y no cambia.
  const fill = new THREE.DirectionalLight(LOOK.day.fill, LOOK.day.fillI);
  fill.target.position.set(3, 3, 0);
  fill.position.set(0.55, 0.3, 0.8).normalize().multiplyScalar(60).add(fill.target.position);
  scene.add(fill, fill.target);

  // Dos entornos (día y noche) del mismo tamaño: cambiar de uno a otro no recompila ningún material.
  let envs: { day: Env; night: Env } | null = null;
  if (pbr) {
    const sunDir = sun.position.clone().sub(sun.target.position).normalize();
    envs = { day: domeEnvironment(renderer, dayDome(sunDir)), night: domeEnvironment(renderer, nightDome(sunDir)) };
    scene.environment = envs.day.texture;
    scene.environmentIntensity = LOOK.day.env;
  }

  const budget: LightBudget =
    quality === "alta"
      ? { screens: 3, festive: 4, lamp: true, lampShadow: true }
      : quality === "media"
        ? { screens: 1, festive: 2, lamp: true, lampShadow: false }
        : { screens: 0, festive: 0, lamp: false, lampShadow: false };

  const tracked: { light: THREE.Light; tint: Tint; nivel?: () => number }[] = [];
  const light = <T extends THREE.Light>(l: T, tint: Tint, nivel?: () => number): T => {
    l.intensity = tint.day;
    scene.add(l);
    tracked.push({ light: l, tint, nivel });
    return l;
  };

  const setNight = (k: number) => {
    const amb = portada ? portada.luces.ambiente : 1;
    sky.lerpColors(LOOK.day.sky, LOOK.night.sky, k);
    if (scene.fog) scene.fog.color.copy(sky);
    hemi.color.lerpColors(LOOK.day.hemiSky, LOOK.night.hemiSky, k);
    hemi.groundColor.lerpColors(LOOK.day.hemiGround, LOOK.night.hemiGround, k);
    hemi.intensity = lerp(LOOK.day.hemi, LOOK.night.hemi, k) * amb;
    sun.color.lerpColors(LOOK.day.sun, LOOK.night.sun, k);
    sun.intensity = lerp(LOOK.day.sunI, LOOK.night.sunI, k) * (0.35 + 0.65 * amb);
    if (portada) sun.position.lerpVectors(solDia, solNoche, k);
    fill.color.lerpColors(LOOK.day.fill, LOOK.night.fill, k);
    fill.intensity = lerp(LOOK.day.fillI, LOOK.night.fillI, k) * amb;
    if (envs) {
      // Solo puede haber un entorno: el de día se apaga en la primera mitad del fundido y el de noche se enciende en la
      // segunda, así el cambio ocurre cuando los dos están a cero y no se nota.
      const night = k >= 0.5;
      const tex = night ? envs.night.texture : envs.day.texture;
      if (scene.environment !== tex) scene.environment = tex;
      scene.environmentIntensity = (night ? LOOK.night.env * (2 * k - 1) : LOOK.day.env * (1 - 2 * k)) * amb;
    }
    renderer.toneMappingExposure = lerp(LOOK.day.exposure, LOOK.night.exposure, k);
    for (const t of tracked) t.light.intensity = lerp(t.tint.day, t.tint.night, k) * (t.nivel ? t.nivel() : 1);
  };

  return {
    sun,
    hemi,
    sky,
    budget,
    light,
    setNight,
    dispose: () => {
      envs?.day.dispose();
      envs?.night.dispose();
    },
  };
}
