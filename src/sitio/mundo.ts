/**
 * Escena 3D del hero: el escritorio de Clawd en un prado, un diorama de modelos continuos y redondeados con three.js.
 *
 * Este módulo solo orquesta; cada pieza vive en el suyo:
 *   · `lighting`    tone mapping, cielo y entorno, sol con sombras suaves y el registro de luces cálidas.
 *   · `kit`         materiales PBR por rol, cajas redondeadas, geometría continua (fundir, pintar, esculpir, desplazar),
 *                   fusión de piezas y sombras de contacto.
 *   · `environment` terreno continuo con briznas de hierba, tarima de tablas largas, alfombra trenzada, árbol, guirnalda,
 *                   regalos y partículas.
 *   · `deskSetup`   la mesa con todo lo que lleva (dos pantallas, teclado, alfombrilla, taza, lámpara…) y `pcTower`.
 *   · `layout`      la planta: medidas de la mesa y la tarima, y dónde van la silla, el árbol, las pantallas y la torre.
 *   · `mascot`      Clawd de una pieza (sus proporciones, ojos y gorro se leen del sprite de `/clawd/*.png`), la silla y el gato.
 *
 * Se importa con `import()` desde `SceneStage`: three.js solo viaja si la escena se va a ver. La API (`World`), la cámara,
 * las posiciones y las zonas pulsables son las de siempre; cambia cómo se ve y cuánto se mueve.
 */
import * as THREE from "three";
import { createBloom } from "@/scene/bloom";
import type { Cell, Ctx, Luces, Part, Portada } from "@/scene/ctx";
import { buildDesk } from "@/scene/deskSetup";
import { buildDeck, buildFx, buildGarland, buildGifts, buildTree } from "@/scene/environment";
import { clamp01, createKit, rng, smooth } from "@/scene/kit";
import { CHAIR, replantear } from "@/scene/layout";
import { estilo } from "@/scene/textures";
import { guardarSombras } from "./sombras";
import { createLighting } from "@/scene/lighting";
import { createGovernor } from "@/scene/governor";
import { paceDue, paceStep } from "@/scene/pace";
import { springStep } from "@/lib/dockSpring";
import { buildCat, buildChair, buildMascot } from "@/scene/mascot";
import { crearCielo, LUZ_LUNA, ponerBruma } from "./cielo3d";
import { crearPaisaje } from "./paisaje3d";

export type SceneQuality = "alta" | "media" | "baja";
/** Las dos pantallas del escritorio que se pueden pulsar (y en las que entra la cámara). */
export type HotspotId = "monitor" | "tablet";
export type ScreenPoint = { x: number; y: number; on: boolean };
export type ClawdRect = { left: number; top: number; width: number; height: number };
/** Adónde mira la cámara: a casa (`null`, el encuadre del hero), a una pantalla encuadrada o ya casi dentro de ella. */
export type CamTarget = { id: HotspotId; inside?: boolean } | null;
/** Rectángulo en px del canvas. */
export type ViewRect = { x: number; y: number; w: number; h: number };
export type ClawdFrame =
  | "clawd-coding"
  | "clawd-happy"
  | "clawd-hands-up"
  | "clawd-looking-left"
  | "clawd-looking-right"
  | "clawd-thinking"
  | "clawd-surprised"
  | "clawd-sleeping";

export type WorldOptions = {
  canvas: HTMLCanvasElement;
  /** `import.meta.env.BASE_URL`: los PNG viven en `${base}clawd/`. */
  base: string;
  quality: SceneQuality;
  /** Decoración de Navidad: luces en el árbol, regalos y nieve. */
  xmas: boolean;
  /** Gorro de Clawd en la escena (`clawd/<hat>.png`, el mismo de la página), o `null` sin gorro. */
  hat: "santa-hat" | "witch-hat" | null;
  /** Movimiento reducido: sin bucle de animación, solo cuadros cuando algo cambia. */
  still: boolean;
  /** Se llama tras cada cuadro con la posición en pantalla (px del canvas) de cada zona pulsable. */
  onProject?: (points: Record<HotspotId, ScreenPoint>) => void;
  /**
   * Devuelve true si quien pidió la escena ya se fue (el efecto se limpió). Se consulta antes de tomar el contexto WebGL
   * del canvas: así un montaje cancelado no lo pierde ni se lo quita al montaje siguiente (StrictMode en desarrollo).
   */
  cancelled?: () => boolean;
  /** Arranca de noche (la preferencia guardada del visitante): sin un cuadro de día antes. */
  night?: boolean;
  /** Avance de la carga (0 a 1) y la etapa en curso, para la pantalla de carga. */
  onProgress?: (progress: number, stage: LoadStage) => void;
  /** Cercanía de la cámara a una pantalla (0 en casa, 1 encuadrándola), en cada cuadro en que cambia: viñeta y avisos. */
  onCam?: (k: number) => void;
  /**
   * Escena para celular: la geometría «media» (menos hierba y hojas, sin relieve), pero con las sombras del sol,
   * las pantallas nítidas y un encuadre propio en vertical. Sin la pasada del halo: las bombillas usan su brillo pintado.
   */
  movil?: boolean;
};

export type LoadStage = "sprites" | "world" | "desk" | "ready";

export type WorldStats = { calls: number; triangles: number; geometries: number; textures: number; programs: number };

export type World = {
  resize: () => void;
  setActive: (on: boolean) => void;
  /**
   * Lejos de la vista (`false`) el lienzo se queda en 1 × 1 px y suelta su memoria de vídeo (el búfer con antialiasing y el
   * del halo: en un teléfono, decenas de MB); al volver (`true`) recupera su tamaño y pinta un cuadro antes de verse.
   */
  setNear: (near: boolean) => void;
  /** Posición del puntero en [-1, 1] (paralaje de cámara y mirada de Clawd). */
  pointer: (nx: number, ny: number) => void;
  hover: (id: HotspotId | null) => void;
  /** Clawd sentado (true) o de paseo por la ruta (false: la silla queda vacía). */
  setClawdPresent: (on: boolean) => void;
  setFrame: (frame: ClawdFrame) => void;
  /** Día (false) o noche (true): la escena se transforma con un fundido. */
  setNight: (on: boolean) => void;
  /** Rectángulo de Clawd en px del canvas, para que el salto en arco de la ruta salga de él. */
  clawdRect: () => ClawdRect | null;
  /**
   * Vuelo de cámara, con reloj de pared (dura lo mismo vaya la escena a 60 o a 5 cuadros por segundo): hasta ponerse de
   * frente a una pantalla, hasta casi atravesarla (`inside`) o de vuelta al encuadre del hero (`null`). Resuelve al llegar;
   * un vuelo nuevo sale de donde esté la cámara en ese momento. Hay que tener la escena activa mientras dura. `onRect`
   * recibe en cada cuadro del vuelo el rectángulo (px del canvas) donde se ve la pantalla, antes de pintarlo, y los ms que
   * lleva el vuelo (su reloj empieza en su primer cuadro, ver `placeCamera`).
   */
  fly: (to: CamTarget, ms?: number, onRect?: (r: ViewRect, elapsed: number) => void) => Promise<void>;
  /** Rectángulo (px del canvas) que ocupa la pantalla cuando la cámara la encuadra (o está dentro), sin mover la cámara. */
  screenRect: (id: HotspotId, inside?: boolean) => ViewRect | null;
  /** Llamadas de dibujo, triángulos y recursos del último cuadro (para vigilar el presupuesto). */
  stats: () => WorldStats;
  /** Girar la escena con el dedo o el ratón (px) y soltarla con inercia (px/s). */
  drag: (dx: number, dy: number) => void;
  release: (vx: number, vy: number) => void;
  /** Avance del desplazamiento de la página sobre la portada (0 a 1): la cámara sube y se aleja. */
  setScroll: (k: number) => void;
  /** Tocar a Clawd: salta. */
  poke: () => void;
  /** Densidad de píxeles actual. */
  ratio: () => number;
  dispose: () => void;
};

/* ---------- carga de sprites ---------- */

/** Ajustes del encuadre vertical (se suman a los de siempre según lo alta que sea la pantalla). */
export const CEL = { az: 0.16, el: 0.02, x: 1.2, y: 1.2, z: 4, w: 6.5, up: 9.3 };
/** Encuadre de escritorio: la cámara mira más de frente que antes, para que se vean el valle, las montañas y el cielo. */
export const CASA = { az: 0.42, el: 0.2, dist: 57, ancho: 40, x: 3.4, y: 7, z: 2.5, up: 5.1, fov: 32 };

/** Buddy tiene dos puestos: girado hacia la visita, a un lado del teclado, y pegado a la mesa, tecleando. */
const VISITA = { x: 3.5, z: 11, yaw: 0.4 };
const TECLADO = { x: -2.4, z: 8.7, yaw: -2.98 };
/** Cada cuánto se da la vuelta (s): lo que mira y lo que teclea. */
const TURNO = { mira: 15, teclea: 8, gira: 1.7 };

const GRID = 16;
const BLOCK = 32;

/** Lee un sprite de 16 × 16 bloques de 32 px y devuelve el color del centro de cada bloque no transparente. */
async function loadCells(url: string): Promise<Cell[]> {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode();
  const side = GRID * BLOCK;
  const cv = document.createElement("canvas");
  cv.width = side;
  cv.height = side;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (!g) return [];
  g.drawImage(img, 0, 0, side, side);
  const data = g.getImageData(0, 0, side, side).data;
  const out: Cell[] = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const i = ((r * BLOCK + BLOCK / 2) * side + (c * BLOCK + BLOCK / 2)) * 4;
      if ((data[i + 3] ?? 0) < 128) continue;
      out.push({ c, r, rgb: ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0) });
    }
  }
  return out;
}

/** Un respiro hasta el siguiente cuadro (o 50 ms si la pestaña está oculta y no hay cuadros): deja pintar la carga. */
const yieldFrame = () =>
  new Promise<void>((resolve) => {
    let done = false;
    const fin = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    requestAnimationFrame(fin);
    window.setTimeout(fin, 50);
  });

export async function createWorld(opts: WorldOptions): Promise<World> {
  const { canvas, still } = opts;
  const movil = Boolean(opts.movil);
  const quality: SceneQuality = movil ? "media" : opts.quality;
  const clawdUrl = (n: string) => `${opts.base}clawd/${n}.png`;
  const report = (p: number, stage: LoadStage) => opts.onProgress?.(p, stage);
  const aborted = () => new DOMException("Escena cancelada", "AbortError");

  report(0.12, "sprites");
  const [coding, hat] = await Promise.all([loadCells(clawdUrl("clawd-coding")), opts.hat ? loadCells(clawdUrl(opts.hat)) : Promise.resolve([] as Cell[])]);
  report(0.4, "world");
  // Un respiro para que la pantalla de carga pinte su avance antes del trabajo largo de construir el mundo.
  await yieldFrame();

  if (opts.cancelled?.()) throw aborted();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality !== "baja",
    alpha: false,
    // Con stencil: las pantallas lo marcan al pintarse y el halo no se suma encima de ellas (`bloom.ts`).
    stencil: true,
    powerPreference: "high-performance",
  });
  // Densidad de píxeles fija durante toda la visita: la de la pantalla, hasta 2 (las calidades media y baja solo existen
  // para las pruebas con `?q=`, y ahí se limita más para que el render por software no se eternice).
  const dprCap = movil || quality === "alta" ? 2 : quality === "media" ? 1.25 : 1;
  const dprMax = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dprMax);
  // Si el equipo no llega al ritmo, la resolución interna baja un escalón (y sube cuando sobra margen): ver `governor.ts`.
  // Solo en alta (las otras calidades son para pruebas) y nunca por debajo de 1.
  // En celular arranca en 1,6 como mucho y puede subir o bajar: la primera impresión nunca va a tirones.
  const governor = (quality === "alta" || movil) && !still ? createGovernor({ max: dprMax, min: Math.min(movil ? 1.1 : 1, dprMax) }) : null;
  const shadows = quality === "alta" || movil;
  renderer.shadowMap.enabled = shadows;
  // Los mapas de sombras se piden a mano (ver `render`): no hace falta repintarlos en cada cuadro.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  ponerBruma();
  estilo.cortezaHonda = true;
  // Buddy frente al teclado: la tarima crece hacia delante para que quepan él, la alfombra y el gato.
  replantear({ deck: { z1: 17 }, rug: { x: 8.6, z: 10.3 }, cat: { x: 13.7, z: 12.1, yaw: 0.35 }, tree: { x: 19.5, z: -22 } });
  const camera = new THREE.PerspectiveCamera(CASA.fov, 1, 1, 1700);
  // Con movimiento reducido (o de día) no hay entrada: todo nace encendido.
  const entrada = !still && Boolean(opts.night);
  const nada = entrada ? 0 : 1;
  const luces: Luces = { ambiente: entrada ? 0.1 : 1, faroles: nada, guirnalda: nada, arbol: nada, lampara: nada, torre: nada, tableta: nada, monitor: nada };
  const portada: Portada = { luces, luna: LUZ_LUNA, teclea: { k: entrada ? 1 : 0 }, gafas: { k: 0 }, risa: { on: false } };
  const lighting = createLighting(renderer, scene, quality, shadows, portada);
  const kit = createKit({ scene, quality, shadows });
  const rand = rng(7);
  const ctx: Ctx = { kit, scene, lighting, rand, quality, xmas: opts.xmas, still, portada };
  const parts: Part[] = [];
  /** El eje de la silla: todo lo del carro se mide desde ahí. */
  const EJE = new THREE.Vector3(CHAIR.x, 0, CHAIR.z);

  /* --- mundo: suelo, tarima y alfombra, árbol, guirnalda y regalos --- */
  /** Lo que tapa el texto en un computador: ahí no crecen flores ni piedras. */
  const ojo = new THREE.PerspectiveCamera(CASA.fov, 1.9, 1, 400);
  const punto = new THREE.Vector3();
  {
    const ancho = 2 * Math.tan((CASA.fov * Math.PI) / 360) * CASA.dist * 1.9;
    const sx0 = 0.123 * ancho - 1.2;
    const tx = CASA.x - sx0 * Math.cos(CASA.az);
    const tz = CASA.z + sx0 * Math.sin(CASA.az);
    ojo.position.set(tx + Math.sin(CASA.az) * Math.cos(CASA.el) * CASA.dist, CASA.y + Math.sin(CASA.el) * CASA.dist, tz + Math.cos(CASA.az) * Math.cos(CASA.el) * CASA.dist);
    ojo.lookAt(tx, CASA.y + CASA.up, tz);
    ojo.updateMatrixWorld(true);
  }
  const despejado = (x: number, z: number) => {
    punto.set(x, 0.5, z).project(ojo);
    return punto.z < 1 && punto.x < -0.38 && punto.y > -0.68;
  };
  const cielo = crearCielo(scene, quality === "alta" && !movil);
  parts.push(cielo);
  parts.push(crearPaisaje(ctx, despejado));
  buildDeck(ctx);
  parts.push(buildTree(ctx));
  parts.push(buildGarland(ctx));
  buildGifts(ctx);

  report(0.62, "desk");
  await yieldFrame();
  if (opts.cancelled?.()) {
    kit.dispose();
    lighting.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw aborted();
  }

  /* --- escritorio, silla, Clawd, gato y partículas --- */
  // La silla con Buddy es una sola pieza que rueda y gira: se arma con su propio acumulador dentro de `carro`.
  const carro = new THREE.Group();
  const sillaKit = createKit({ scene: carro as unknown as THREE.Scene, quality, shadows });
  const enCarro: Ctx = { ...ctx, kit: sillaKit, scene: carro as unknown as THREE.Scene };
  buildChair(enCarro);
  const desk = buildDesk(ctx, { clawd: coding });
  parts.push(desk);
  const mascot = buildMascot(enCarro, { frame: "clawd-coding", cells: coding, hat });
  sillaKit.flush();
  for (const o of carro.children) o.position.sub(EJE);
  scene.add(carro);
  parts.push(mascot);
  parts.push(buildCat(ctx));
  parts.push(buildFx(ctx));
  // Todo lo fijo se funde aquí: una malla por rol de material y las sombras de contacto.
  kit.flush();
  // Halo de los emisores (solo en alta): una pasada aparte sobre el render principal, que no cambia. Siempre encendido.
  const bloom = quality === "alta" && !movil ? createBloom(renderer, scene, camera) : null;
  // De delante a atrás: lo cercano primero, luego el prado, los pinos, el valle, las montañas y el cielo. Lo que queda tapado
  // no llega a colorearse. (Solo cambia el orden de lo opaco: la imagen es la misma.)
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.material.transparent || o.renderOrder !== 0) return;
    if (typeof o.userData.capa === "number") o.renderOrder = o.userData.capa;
  });
  const sombras = shadows ? guardarSombras(renderer, scene) : null;
  // Las estadísticas suman el cuadro entero (render principal y pasadas del halo): se ponen a cero al empezar cada uno.
  renderer.info.autoReset = false;

  /* --- día y noche --- */
  let nightK = opts.night ? 1 : 0;
  let nightTarget = nightK;
  const applyLook = (k: number) => {
    lighting.setNight(k);
    bloom?.setNight(k);
    for (const p of parts) p.night?.(k);
  };
  applyLook(nightK);
  /* --- Buddy va y viene: 0 = mira a la visita, 1 = teclea --- */
  let puesto = portada.teclea.k;
  let quiere = puesto;
  let turno = 0;
  const colocar = (k: number) => {
    // Primero se separa de la mesa y luego gira (y al revés al volver): el respaldo nunca la atraviesa.
    const g = smooth(0.12, 0.86, 1 - k);
    const z = k > 0.5 ? THREE.MathUtils.lerp(VISITA.z + 0.6, TECLADO.z, smooth(0.62, 1, k)) : THREE.MathUtils.lerp(VISITA.z, VISITA.z + 0.6, smooth(0, 0.5, k));
    carro.position.set(THREE.MathUtils.lerp(TECLADO.x, VISITA.x, g), 0, z);
    carro.rotation.y = THREE.MathUtils.lerp(TECLADO.yaw, VISITA.yaw, g);
    portada.teclea.k = smooth(0.7, 1, k);
  };
  colocar(puesto);
  const mirar = () => {
    quiere = 0;
    turno = 0;
  };
  /* --- sus caras: al darse la vuelta aprieta los ojos de contento (><); una visita sí y otra no se pone las gafas --- */
  let visita = 0;
  let llego = !entrada;
  let risaT = 0;
  let gafasSi = false;
  const caras = (dt: number) => {
    if (puesto > 0.4) llego = false;
    else if (puesto === 0 && !llego) {
      llego = true;
      visita++;
      risaT = 1.6;
    }
    if (llego && quiere === 0 && turno > 4.2 && turno < 5) gafasSi = visita % 2 === 1;
    risaT = Math.max(0, risaT - dt);
    portada.risa.on = risaT > 0;
    const g = portada.gafas;
    g.k = gafasSi ? Math.min(1, g.k + dt / 0.55) : Math.max(0, g.k - dt / 0.35);
  };
  /** La entrada: todo a oscuras, se prenden los faroles, la guirnalda bombilla a bombilla, el árbol, la lámpara, el computador y,
   *  al final, el monitor; con esa luz Buddy se da la vuelta. −1 cuando ya acabó (o no hay). */
  let entradaT = entrada ? 0 : -1;
  const parpadeo = (e: number, t0: number) => (e < t0 ? 0 : e < t0 + 0.07 ? 0.7 : e < t0 + 0.15 ? 0.1 : e < t0 + 0.2 ? 0.85 : e < t0 + 0.28 ? 0.35 : 1);
  const encender = (e: number) => {
    luces.faroles = smooth(0.15, 0.7, e);
    luces.guirnalda = clamp01((e - 0.55) / 1.75);
    luces.arbol = smooth(1.9, 2.8, e);
    luces.lampara = parpadeo(e, 2.55);
    luces.torre = smooth(2.95, 3.35, e);
    luces.tableta = smooth(3.3, 3.5, e);
    luces.monitor = parpadeo(e, 3.75) * (0.75 + 0.25 * smooth(4, 4.5, e));
    luces.ambiente = 0.1 + 0.25 * smooth(0.6, 2.6, e) + 0.65 * smooth(2.6, 4.9, e);
    if (e >= 5) {
      entradaT = -1;
      for (const k of Object.keys(luces) as (keyof Luces)[]) luces[k] = 1;
      mirar();
    }
  };
  // Cámara: al empezar a verse, la escena «se acerca» desde un poco más lejos (se salta con movimiento reducido).
  let introMul = still ? 1 : 1.3;
  /** Giro extra de la entrada: la cámara llega barriendo la escena. */
  let introSwing = still ? 0 : -0.42;
  /** Segundo (reloj de pared) en que empezó el acercamiento; −1 mientras no haya empezado. */
  let introAt = -1;
  let started = false;
  if (still) for (const p of parts) p.update?.(1.7, 0);

  /* --- cámara --- */
  const target = new THREE.Vector3(3, 7, 0);
  const view = { dist: 60, shiftY: 0, shiftX: 0, az: 0.42, el: 0.42, par: 1 };
  /* Órbita: el dedo o el ratón giran la escena; al soltar sigue con inercia y un muelle la trae a casa. */
  const orb = { az: 0, el: 0, vaz: 0, vel: 0, held: false, idle: 0 };
  let scrollK = 0;
  let scrollS = 0;
  let driftT = 0;
  const CLAWD_Y = mascot.group.position.y;
  let hopY = 0;
  let hopV = 0;
  let pxn = 0;
  let pyn = 0;
  let sx = 0;
  let sy = 0;
  /** Velocidades del paralaje: la cámara sigue al puntero con un muelle (arranca y frena suave, sin tirones). */
  let vx = 0;
  let vy = 0;
  let width = 1;
  let height = 1;

  /** Una pose de cámara: posición, orientación y plano cercano (que se aleja al encuadrar una pantalla, ver `screenPose`). */
  type Pose = { pos: THREE.Vector3; quat: THREE.Quaternion; near: number };
  const newPose = (): Pose => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), near: 1 });
  const UP = new THREE.Vector3(0, 1, 0);
  const lookM = new THREE.Matrix4();
  const lookAt = new THREE.Vector3();

  /** El encuadre del hero, con el paralaje del puntero y el acercamiento de entrada. */
  const homePose = (out: Pose): Pose => {
    const az = view.az + orb.az + introSwing + (movil && !still ? Math.sin(driftT * 0.32) * 0.05 : 0);
    const el = Math.max(0.1, view.el + orb.el + scrollS * 0.34);
    // «Derecha» de la pantalla en el plano del suelo: desplazar el punto de mira hacia la izquierda empuja la escena a la derecha.
    const tx = target.x - view.shiftX * Math.cos(az);
    const tz = target.z + view.shiftX * Math.sin(az);
    const dist = view.dist * introMul * (1 + scrollS * 0.22);
    out.pos.set(tx + Math.sin(az) * Math.cos(el) * dist + sx * 2.4 * view.par, target.y + Math.sin(el) * dist + sy * 1.6 * view.par, tz + Math.cos(az) * Math.cos(el) * dist);
    lookAt.set(tx, target.y + view.shiftY, tz);
    lookM.lookAt(out.pos, lookAt, UP);
    out.quat.setFromRotationMatrix(lookM);
    out.near = 1;
    return out;
  };

  /**
   * De frente a una pantalla: la cámara se pone sobre su normal, con su misma orientación (el rectángulo de la pantalla
   * se proyecta como un rectángulo, sin trapecio) y a la distancia en que ocupa la mayor parte del encuadre. El plano
   * cercano se lleva casi hasta la pantalla: lo que queda delante (el monitor vertical frente al principal, el vapor de
   * la taza) no la tapa. `inside`: más cerca todavía, la pantalla desborda el encuadre (el instante de «entrar»).
   */
  const MARGIN: Record<HotspotId, number> = { monitor: 1.4, tablet: 3 };
  const sp = new THREE.Vector3();
  const sq = new THREE.Quaternion();
  const ss = new THREE.Vector3();
  const sn = new THREE.Vector3();
  const screenPose = (id: HotspotId, inside: boolean, out: Pose): Pose => {
    const mesh = desk.screens[id];
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(sp, sq, ss);
    const params = (mesh.geometry as THREE.PlaneGeometry).parameters;
    const hw = (params.width * ss.x) / 2;
    const hh = (params.height * ss.y) / 2;
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const aspect = width / Math.max(1, height);
    // En vertical la pantalla (apaisada) manda por el ancho: casi de borde a borde.
    const fill = aspect < 1.05 ? 0.92 : 0.8;
    const d = Math.max(hh / (tanHalf * fill), hw / (tanHalf * aspect * fill));
    // Dentro: tan cerca que la pantalla desborda el encuadre por los cuatro lados (con un 12 % de holgura), que es cuando el
    // escritorio que crece con ella llena la ventana.
    const dist = inside ? 0.88 * Math.min(hh / tanHalf, hw / (tanHalf * aspect)) : d;
    sn.set(0, 0, 1).applyQuaternion(sq);
    out.pos.copy(sp).addScaledVector(sn, dist);
    out.quat.copy(sq);
    out.near = Math.max(0.3, dist - MARGIN[id]);
    return out;
  };

  const poseOf = (to: CamTarget, out: Pose): Pose => (to ? screenPose(to.id, Boolean(to.inside), out) : homePose(out));

  /** Rectángulo (px del canvas) que ocupa una pantalla vista desde `cam`; `null` si cae detrás. */
  const rectFrom = (cam: THREE.Camera, id: HotspotId): ViewRect | null => {
    const mesh = desk.screens[id];
    mesh.updateWorldMatrix(true, false);
    const params = (mesh.geometry as THREE.PlaneGeometry).parameters;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 4; i++) {
      const cx = i === 1 || i === 2 ? 1 : -1;
      const cy = i >= 2 ? 1 : -1;
      v3.set((cx * params.width) / 2, (cy * params.height) / 2, 0).applyMatrix4(mesh.matrixWorld).project(cam);
      if (v3.z >= 1) return null;
      const px = (v3.x * 0.5 + 0.5) * width;
      const py = (-v3.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    return Number.isFinite(minX) ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : null;
  };

  /* --- vuelos de cámara (reloj de pared) --- */
  type Flight = {
    from: Pose;
    to: CamTarget;
    id: HotspotId;
    fromHome: boolean;
    /** Marca de tiempo de su primer cuadro (-1 hasta entonces) y ms transcurridos desde ella (nunca retroceden). */
    t0: number;
    elapsed: number;
    ms: number;
    arc: number;
    resolve: () => void;
    timer: number;
    /** Cuadro a cuadro, dónde se ve la pantalla del vuelo (para que el escritorio la siga sin un cuadro de retraso). */
    onRect: ((r: ViewRect, elapsed: number) => void) | undefined;
  };
  let flight: Flight | null = null;
  /** Dónde descansa la cámara cuando no vuela. */
  let rest: CamTarget = null;
  let camK = 0;
  const poseB = newPose();
  const ctrl = new THREE.Vector3();
  /**
   * Perfil de velocidad de los vuelos: quíntico (smootherstep). Sale y llega con velocidad y aceleración cero, y la
   * aceleración cambia de signo poco a poco: con la cúbica de antes saltaba de golpe a mitad de camino, justo con la cámara
   * a su máxima velocidad (3 veces la media; aquí 1,875), y ese tramo era el que peor se veía si un cuadro llegaba tarde.
   * Mismo recorrido, mismas poses y misma duración: solo cambia cómo se reparte el avance en el tiempo.
   */
  const easeInOut = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

  const setNear = (near: number) => {
    if (Math.abs(camera.near - near) < 1e-4) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  };

  const setCamK = (k: number) => {
    if (k === camK || (Math.abs(k - camK) < 0.004 && k > 0 && k < 1)) return;
    camK = k;
    opts.onCam?.(k);
  };

  /** Termina el vuelo en curso donde debía acabar. */
  const land = (f: Flight) => {
    if (flight !== f) return;
    flight = null;
    window.clearTimeout(f.timer);
    rest = f.to;
    setCamK(f.to ? 1 : 0);
    f.resolve();
  };

  /** Distancia de la cámara al plano de una pantalla (por su normal). */
  const toScreen = (id: HotspotId) => {
    const mesh = desk.screens[id];
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(sp, sq, ss);
    sn.set(0, 0, 1).applyQuaternion(sq);
    return ctrl.copy(camera.position).sub(sp).dot(sn);
  };

  /** `now`: la marca de tiempo del cuadro (la de `requestAnimationFrame`), o la hora actual fuera del bucle. */
  const placeCamera = (now = performance.now()) => {
    const f = flight;
    if (!f) {
      poseOf(rest, poseB);
      camera.position.copy(poseB.pos);
      camera.quaternion.copy(poseB.quat);
      setNear(poseB.near);
      return;
    }
    // El reloj del vuelo arranca en su primer cuadro y avanza con la marca de tiempo de cada cuadro, alineada con el
    // refresco de la pantalla: pasos iguales de un cuadro al siguiente (con `performance.now()` cada paso dependía de lo que
    // tardaran los demás callbacks de ese cuadro) y, si el primer cuadro llega tarde (montar el escritorio, recalcular los
    // estilos del clic), el vuelo no empieza con un salto.
    if (f.t0 < 0) f.t0 = now;
    f.elapsed = Math.max(f.elapsed, now - f.t0);
    const u = Math.min(1, f.elapsed / f.ms);
    const e = easeInOut(u);
    poseOf(f.to, poseB);
    // Arco suave: el punto de control sube sobre la recta (despegar, planear, posarse) y la mirada se adelanta un poco.
    ctrl.copy(f.from.pos).lerp(poseB.pos, 0.5).addScaledVector(UP, f.arc * f.from.pos.distanceTo(poseB.pos));
    const a = (1 - e) * (1 - e);
    const b = 2 * (1 - e) * e;
    const c = e * e;
    camera.position.set(
      f.from.pos.x * a + ctrl.x * b + poseB.pos.x * c,
      f.from.pos.y * a + ctrl.y * b + poseB.pos.y * c,
      f.from.pos.z * a + ctrl.z * b + poseB.pos.z * c,
    );
    camera.quaternion.slerpQuaternions(f.from.quat, poseB.quat, easeInOut(Math.min(1, u * 1.12)));
    // El plano cercano sigue a la pantalla (nunca la corta) y solo se aleja al final del acercamiento, o vuelve a su sitio al
    // principio del regreso: lo que queda delante se aparta justo al llegar.
    const k = !f.to ? 1 - smooth(0, 0.45, e) : f.fromHome ? smooth(0.55, 1, e) : 1;
    const safe = Math.max(0.3, toScreen(f.id) - MARGIN[f.id]);
    setNear(Math.min(safe, THREE.MathUtils.lerp(1, safe, k)));
    setCamK(!f.to ? 1 - e : f.fromHome ? e : 1);
    if (f.onRect) {
      // Mismo cuadro que el pintado: el DOM y el canvas se componen juntos.
      camera.updateMatrixWorld();
      const r = rectFrom(camera, f.id);
      if (r) f.onRect(r, f.elapsed);
    }
    if (u >= 1) land(f);
  };

  const fit = () => {
    const aspect = width / Math.max(1, height);
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    // Mismo umbral que el CSS (`max-aspect-ratio: 105/100`): por debajo, la ventana va arriba y la escena al centro.
    const wide = aspect >= 1.05;
    if (wide) {
      view.az = CASA.az;
      view.el = CASA.el;
      view.par = 1;
      target.set(CASA.x, CASA.y, CASA.z);
      // La ventana de la izquierda ocupa una columna: la escena se encuadra en el espacio libre que queda a su derecha
      // (escritorio, silla y un trozo de copa) y se corre hasta el centro de ese hueco.
      const m = Math.min(36, Math.max(16, width * 0.026));
      // Misma anchura que el CSS: 26 rem, o 28 rem (máximo el 62 %) en pantallas muy bajas (móvil en horizontal).
      const cardRight = m + (height <= 520 ? Math.min(448, width * 0.62) : Math.min(416, width - 2 * m));
      const freeAspect = Math.max(0.4, (width - cardRight) / height);
      // 41 unidades de ancho: la mesa larga entera (de la planta a la torre) y Clawd en su silla, con aire a los lados.
      view.dist = Math.max(CASA.dist, CASA.ancho / (2 * tanHalf * freeAspect));
      const worldW = 2 * tanHalf * view.dist * aspect;
      // Clawd, más cerca de la cámara, ocupa más a la derecha de lo que dice la planta: la escena se corre un poco a la izquierda.
      view.shiftX = Math.min(11, (cardRight / 2 / width) * worldW) - 1.2;
      view.shiftY = CASA.up + (aspect < 1.5 ? 1 : 0);
    } else {
      // Vertical: encuadre propio. La cámara baja y mira la mesa en diagonal: Clawd queda grande en primer plano,
      // las pantallas detrás y el árbol arriba; el cielo deja sitio al texto. En el sitio actual cabía la mesa entera, pequeña.
      const tall = Math.min(1, Math.max(0, (0.9 - aspect) / 0.4));
      view.az = 0.42 + tall * CEL.az;
      view.el = 0.28 - tall * CEL.el;
      target.set(3 + tall * CEL.x, 7 + tall * CEL.y, 2 + tall * CEL.z);
      view.dist = Math.max(38, (34 - tall * CEL.w) / (2 * tanHalf * Math.max(aspect, 0.2)));
      // En una tableta el texto va a la izquierda, no arriba: la escena se corre a la derecha y baja.
      const tableta = width >= 760 ? 1 - tall : 0;
      view.shiftX = tableta * 9;
      view.shiftY = 2 + tall * CEL.up + tableta * 4;
      view.par = 1.2;
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // La bruma empieza detrás de la tarima (la escena queda nítida) y `far` es su escala: a esa distancia ya se lleva dos tercios.
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = view.dist * 1.25;
      scene.fog.far = 900;
    }
    // Tamaño en píxeles de las partículas suaves (vapor): px por unidad de mundo a distancia 1.
    kit.pointScale.value = (height * renderer.getPixelRatio()) / (2 * tanHalf);
  };

  /* --- proyección de zonas pulsables --- */
  const anchors: Record<HotspotId, THREE.Object3D> = desk.screens;
  const anchorIds = Object.keys(anchors) as HotspotId[];
  const v3 = new THREE.Vector3();
  const points: Record<HotspotId, ScreenPoint> = {
    monitor: { x: 0, y: 0, on: false },
    tablet: { x: 0, y: 0, on: false },
  };
  // Cada cuadro: los mismos objetos, actualizados en su sitio (el bucle no crea nada que el recolector tenga que limpiar).
  const project = () => {
    for (let i = 0; i < anchorIds.length; i++) {
      const id = anchorIds[i]!;
      anchors[id].getWorldPosition(v3);
      v3.project(camera);
      const p = points[id];
      p.x = (v3.x * 0.5 + 0.5) * width;
      p.y = (-v3.y * 0.5 + 0.5) * height;
      p.on = v3.z < 1;
    }
    opts.onProject?.(points);
  };

  /* --- bucle --- */
  let raf = 0;
  let active = false;
  /** Marca de tiempo (ms) del último cuadro dibujado; −1 al arrancar y tras cada pausa (ver `tick`). */
  let last = -1;

  /*
   * Ritmo de cuadros (`pace.ts`): unos 60 por segundo con un paso entero de refrescos de la pantalla, en vez de uno por
   * refresco (144 en una pantalla de 144 Hz). Los vuelos de cámara van sin tope: son el único movimiento rápido y ahí se
   * nota cada cuadro.
   */
  /** Los últimos tiempos entre llamadas de `requestAnimationFrame` (ms): el menor es el refresco de la pantalla. */
  const gaps = new Float64Array(32);
  let gapAt = 0;
  let gapCount = 0;
  /** Marca de tiempo de la última llamada del bucle (dibujara o no); −1 tras cada pausa. */
  let lastTick = -1;
  const refreshMs = () => {
    let min = Infinity;
    for (let i = 0; i < gapCount; i++) min = Math.min(min, gaps[i]!);
    return Number.isFinite(min) ? min : 1000 / 60;
  };
  /** ¿Toca dibujar en esta llamada? Sí si ya pasó un paso entero (con medio refresco de holgura) desde el último cuadro. */
  const due = (now: number) => {
    if (lastTick >= 0) {
      const gap = now - lastTick;
      // Fuera lo que no es un refresco: dos llamadas casi juntas o un hueco largo (pestaña oculta, depurador).
      if (gap > 3 && gap < 100) {
        gaps[gapAt] = gap;
        gapAt = (gapAt + 1) % gaps.length;
        gapCount = Math.min(gaps.length, gapCount + 1);
      }
    }
    lastTick = now;
    return Boolean(flight) || paceDue(now, last, refreshMs());
  };

  /*
   * Sombras del sol (y de la lámpara de noche): lo quieto se pinta una vez y se guarda (`sombras.ts`); lo que se mueve se repinta
   * en cada cuadro en computador y en uno de cada dos en celular.
   * `shadowsNow` fuerza el siguiente (al arrancar, al cambiar de tamaño o con movimiento reducido).
   */
  let shadowTurn = false;
  let shadowN = 0;
  let shadowsNow = true;
  let present = true;
  const frames = new Map<ClawdFrame, Cell[]>([["clawd-coding", coding]]);

  /**
   * Reloj de las piezas (s): el de pared menos el tiempo en pausa (pestaña oculta, escenario fuera de pantalla o tapado por
   * el escritorio). Al volver, cada animación sigue donde quedó en vez de saltar de fase por lo que no se vio. Los vuelos y
   * el acercamiento de entrada siguen con el reloj de pared, como siempre.
   */
  let pausedMs = 0;
  let pausedSince = -1;
  let partsT = 0;
  const partsClock = (nowMs: number) => {
    partsT = Math.max(partsT, ((pausedSince >= 0 ? pausedSince : nowMs) - pausedMs) / 1000);
    return partsT;
  };

  /** `now` en ms (reloj de pared, el de `requestAnimationFrame` y `performance.now()`). */
  let antesReal = -1;
  const update = (now: number, dt: number) => {
    // La entrada va con el reloj de pared, como la cámara: dura lo mismo vaya la escena a 60 o a 5 cuadros.
    const dtReal = antesReal < 0 ? 0 : Math.max(0, now - antesReal) / 1000;
    antesReal = now;
    const t = now / 1000;
    // Cámara con paralaje: un muelle crítico hacia el puntero. Con el ratón quieto la cámara se queda quieta: las pantallas
    // pulsables y lo que se abre desde ellas no deben moverse solas (una deriva en reposo las dejaba en marcha siempre).
    const mx = springStep({ x: sx, v: vx }, pxn, dt, 7);
    const my = springStep({ x: sy, v: vy }, pyn, dt, 7);
    sx = mx.x;
    vx = mx.v;
    sy = my.x;
    vy = my.v;
    // El acercamiento va con reloj de pared, como los vuelos: dura 1,8 s vaya la escena a 60 o a 5 cuadros por segundo (con
    // el paso de cada cuadro limitado, un equipo lento lo alargaba y las pantallas pulsables tardaban en quedarse quietas).
    if (!still && started && introMul > 1) {
      if (introAt < 0) introAt = t;
      const u = Math.min(1, (t - introAt) / (entrada ? 5.2 : 2.6));
      const e = entrada ? u * u * u * (u * (u * 6 - 15) + 10) : 1 - Math.pow(1 - u, 4);
      introMul = u >= 1 ? 1 : 1 + (1 - e) * 0.3;
      introSwing = u >= 1 ? 0 : -(1 - e) * 0.42;
    }
    if (!still) {
      // Órbita con inercia y regreso suave; desplazamiento con muelle (sin escalones de la rueda).
      driftT += dt;
      if (!orb.held) {
        orb.idle += dt;
        orb.az += orb.vaz * dt;
        orb.el += orb.vel * dt;
        const fr = Math.exp(-3.1 * dt);
        orb.vaz *= fr;
        orb.vel *= fr;
        if (orb.idle > 1.1) {
          const back = 1 - Math.exp(-Math.min(1, (orb.idle - 1.1) / 1.2) * 2.2 * dt);
          orb.az -= orb.az * back;
          orb.el -= orb.el * back;
        }
      }
      orb.az = Math.max(-1.05, Math.min(0.95, orb.az));
      orb.el = Math.max(-0.13, Math.min(0.5, orb.el));
      scrollS += (scrollK - scrollS) * (1 - Math.exp(-9 * dt));
      if (hopV || hopY) {
        hopV -= 62 * dt;
        hopY += hopV * dt;
        if (hopY <= 0) {
          hopY = 0;
          hopV = hopV < -9 ? -hopV * 0.36 : 0;
        }
        mascot.group.position.y = CLAWD_Y + hopY;
      }
    }
    placeCamera(now);
    if (!still) {
      if (nightK !== nightTarget) {
        nightK += (nightTarget - nightK) * (1 - Math.pow(0.04, dt));
        if (Math.abs(nightTarget - nightK) < 0.003) nightK = nightTarget;
        applyLook(nightK);
      }
      if (entradaT >= 0 && started) {
        entradaT += Math.min(0.2, dtReal);
        encender(entradaT);
        applyLook(nightK);
      } else if (entradaT < 0) {
        turno += dt;
        if (turno > (quiere ? TURNO.teclea : TURNO.mira)) {
          turno = 0;
          quiere = quiere ? 0 : 1;
        }
      }
      if (puesto !== quiere) {
        const paso = dt / TURNO.gira;
        puesto = quiere > puesto ? Math.min(quiere, puesto + paso) : Math.max(quiere, puesto - paso);
        colocar(puesto * puesto * (3 - 2 * puesto));
      }
      caras(dt);
      const pt = partsClock(now);
      for (const p of parts) p.update?.(pt, dt);
    }
  };

  const render = () => {
    renderer.info.reset();
    // Con lo quieto guardado (`sombras.ts`), repintar lo que se mueve cuesta poco: en computador, en cada cuadro.
    shadowTurn = movil ? ++shadowN % 2 === 0 : true;
    if (shadows) renderer.shadowMap.needsUpdate = shadowsNow || still || shadowTurn;
    shadowsNow = false;
    renderer.render(scene, camera);
    bloom?.render();
    project();
  };
  /** El halo se mide en píxeles CSS: tiene el mismo ancho en cualquier densidad de píxeles (es un difuminado, no necesita más). */
  const drawingBuffer = new THREE.Vector2();
  const sizeBloom = () => {
    renderer.getDrawingBufferSize(drawingBuffer);
    const css = 1 / renderer.getPixelRatio();
    bloom?.setSize(drawingBuffer.x * css, drawingBuffer.y * css);
  };

  /** Aplica una densidad de píxeles nueva sin esperar al siguiente cambio de tamaño. */
  const applyRatio = (r: number) => {
    renderer.setPixelRatio(r);
    if (released) return;
    renderer.setSize(width, height, false);
    sizeBloom();
    fit();
    shadowsNow = true;
  };

  const tick = (now: number) => {
    raf = active && !still ? requestAnimationFrame(tick) : 0;
    if (!due(now)) return;
    // Mide el ritmo real (fuera de los vuelos, que van sin tope) y ajusta la resolución si hace falta.
    if (governor) {
      if (flight || last < 0) governor.reset();
      else {
        const r = refreshMs();
        const next = governor.sample(now - last, paceStep(r) * r);
        if (next != null) applyRatio(next);
      }
    }
    // El primer cuadro (al arrancar o al volver de una pausa) avanza un paso normal: sin el salto de todo el tiempo que no
    // se vio (antes contaba desde 0 y el tope de 50 ms lo convertía en un paso de tres cuadros).
    const dt = last < 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    update(now, dt);
    render();
  };

  let currentFrame: ClawdFrame = "clawd-coding";
  let disposed = false;
  /** El lienzo soltó su memoria por estar lejos de la vista (`setNear`). */
  let released = false;

  // Los programas de shader se compilan ahora (pantalla de carga) y no en el primer cuadro visible.
  placeCamera();
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* sin compilación asíncrona: se compila al pintar */
  }
  if (opts.cancelled?.()) {
    kit.dispose();
    lighting.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw aborted();
  }
  report(0.9, "ready");

  const world: World = {
    resize() {
      const w = Math.max(1, canvas.clientWidth);
      const h = Math.max(1, canvas.clientHeight);
      width = w;
      height = h;
      if (released) return;
      renderer.setSize(w, h, false);
      sizeBloom();
      fit();
      governor?.reset();
      update(performance.now(), 0.016);
      shadowsNow = true;
      render();
    },
    setNear(near) {
      if (disposed || near === !released) return;
      released = !near;
      if (released) {
        renderer.setSize(1, 1, false);
        sizeBloom();
      } else world.resize();
    },
    setActive(on) {
      if (disposed || on === active) return;
      active = on;
      last = -1;
      lastTick = -1;
      shadowsNow = true;
      // El tiempo en pausa no cuenta para las piezas (ver `partsClock`).
      if (on && pausedSince >= 0) {
        pausedMs += performance.now() - pausedSince;
        pausedSince = -1;
      } else if (!on) pausedSince = performance.now();
      if (on) started = true;
      if (on) {
        if (!still && !raf) raf = requestAnimationFrame(tick);
        else if (still) render();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    pointer(nx, ny) {
      pxn = Math.max(-1, Math.min(1, nx));
      pyn = Math.max(-1, Math.min(1, ny));
      mascot.setPointer(pxn);
      if (still && active) {
        sx = pxn;
        sy = pyn;
        vx = 0;
        vy = 0;
        update(performance.now(), 0.016);
        render();
      }
    },
    hover(id) {
      desk.hover(id);
      if (still && active) render();
    },
    setClawdPresent(on) {
      present = on;
      mascot.group.visible = on;
      if (still && active) render();
    },
    setFrame(frame) {
      if (frame !== "clawd-coding") mirar();
      if (frame === currentFrame) return;
      currentFrame = frame;
      const cached = frames.get(frame);
      if (cached) {
        mascot.setFrame(frame, cached);
        if (still && active) render();
        return;
      }
      void loadCells(clawdUrl(frame)).then((cells) => {
        if (disposed || !cells.length) return;
        frames.set(frame, cells);
        if (currentFrame === frame) {
          mascot.setFrame(frame, cells);
          if (still && active) render();
        }
      });
    },
    setNight(on) {
      nightTarget = on ? 1 : 0;
      // Con el bucle parado (fuera de pantalla, o movimiento reducido) el cambio es inmediato.
      if (still || !active) {
        nightK = nightTarget;
        applyLook(nightK);
        if (still && active) render();
      }
    },
    clawdRect() {
      if (!present) return null;
      const b = mascot.bounds();
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const x of [b.min.x, b.max.x]) {
        for (const y of [b.min.y, b.max.y]) {
          for (const z of [b.min.z, b.max.z]) {
            v3.set(x, y, z).project(camera);
            const px = (v3.x * 0.5 + 0.5) * width;
            const py = (-v3.y * 0.5 + 0.5) * height;
            minX = Math.min(minX, px);
            maxX = Math.max(maxX, px);
            minY = Math.min(minY, py);
            maxY = Math.max(maxY, py);
          }
        }
      }
      return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
    },
    drag(dx, dy) {
      if (still) return;
      orb.held = true;
      orb.idle = 0;
      orb.az -= (dx / Math.max(320, width)) * 2.1;
      orb.el += (dy / Math.max(480, height)) * 1.1;
    },
    release(rx, ry) {
      orb.held = false;
      orb.idle = 0;
      orb.vaz = Math.max(-3, Math.min(3, (-rx / Math.max(320, width)) * 2.1));
      orb.vel = Math.max(-1, Math.min(1, (ry / Math.max(480, height)) * 1.1));
    },
    setScroll(k) {
      scrollK = Math.max(0, Math.min(1, k));
    },
    poke() {
      mirar();
      risaT = 1.3;
      if (still) {
        // Sin animaciones, cada toque le quita o le pone las gafas.
        portada.gafas.k = 1 - portada.gafas.k;
        mascot.update?.(0, 0);
        if (active) render();
      } else if (hopY === 0) hopV = 17;
    },
    ratio: () => renderer.getPixelRatio(),
    fly(to, ms, onRect) {
      if (disposed) return Promise.resolve();
      const running = flight;
      if (running) {
        // Un vuelo nuevo sale de donde está ahora la cámara: el anterior se da por terminado sin saltar.
        flight = null;
        window.clearTimeout(running.timer);
        running.resolve();
      }
      const id = to?.id ?? rest?.id;
      if (still || !id) {
        rest = to;
        setCamK(to ? 1 : 0);
        placeCamera();
        if (active) render();
        return Promise.resolve();
      }
      const from = newPose();
      from.pos.copy(camera.position);
      from.quat.copy(camera.quaternion);
      from.near = camera.near;
      // ¿Sale del encuadre del hero (o de un vuelo hacia él)? Entonces lo de delante se aparta solo al final del acercamiento.
      const fromHome = running ? running.to === null || running.fromHome : rest === null;
      // Desde casa (o de vuelta a ella) la cámara traza un arco; entre dos encuadres de la misma pantalla va en línea recta.
      const arc = (to === null) !== (rest === null) || running ? 0.1 : 0;
      const dur = ms ?? (to ? 1500 : 1300);
      return new Promise<void>((resolve) => {
        const f: Flight = { from, to, id, fromHome, t0: -1, elapsed: 0, ms: dur, arc, resolve, timer: 0, onRect };
        // Plan B: si no llegan cuadros (pestaña oculta), el vuelo se cierra igual en su sitio al pasar su tiempo.
        f.timer = window.setTimeout(() => {
          if (flight !== f) return;
          land(f);
          placeCamera();
          if (onRect) {
            camera.updateMatrixWorld();
            const r = rectFrom(camera, id);
            if (r) onRect(r, dur);
          }
          if (active) render();
        }, dur + 400);
        flight = f;
      });
    },
    screenRect(id, inside = false) {
      const p = screenPose(id, inside, newPose());
      const cam = camera.clone();
      cam.position.copy(p.pos);
      cam.quaternion.copy(p.quat);
      cam.near = p.near;
      cam.updateMatrixWorld(true);
      cam.updateProjectionMatrix();
      return rectFrom(cam, id);
    },
    stats() {
      const info = renderer.info;
      return { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0 };
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose();
      });
      bloom?.dispose();
      sombras?.dispose();
      sillaKit.dispose();
      kit.dispose();
      lighting.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };

  world.resize();
  // Compila ya los programas de la pasada del halo (de día su fuerza es baja pero no nula, y de noche sube).
  bloom?.render(true);
  report(1, "ready");
  return world;
}
