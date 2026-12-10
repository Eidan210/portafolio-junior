/**
 * Bloom selectivo (solo en calidad alta): un halo suave alrededor de lo que emite luz (la bombilla del flexo, los anillos RGB
 * de la torre, las microluces y la estrella del árbol, las bombillas de la guirnalda).
 *
 * El render principal no cambia: sigue yendo directo al lienzo (con su MSAA, su ACES por material, las pantallas sin tone
 * mapping y el cristal con su mezcla). Después, en un objetivo pequeño (la mitad del tamaño CSS del lienzo, así el halo mide
 * lo mismo en cualquier densidad de píxeles; 8 bits, fondo negro, sin niebla):
 *  1. la profundidad de lo que puede tapar a un emisor (la capa 0, sin color): una bombilla de la guirnalda detrás de la copa
 *     o el filamento dentro de la pantalla del flexo no dan halo a través de ellas;
 *  2. los emisores (los objetos con la capa `BLOOM_LAYER`) con su material de siempre.
 * `UnrealBloomPass` los difumina en varias escalas (radio 0,75: más peso a las anchas, halos suaves y difusos; umbral bajo,
 * 0,03, para que lo apenas encendido no brille) y ese halo se suma al lienzo con un cuad a pantalla completa en mezcla aditiva
 * pura, tal cual (sin pasarlo a sRGB): un velo tenue se queda tenue y no agrisa el cielo de la noche, y por debajo de 0,004 se
 * descarta; cerca de la bombilla, donde el halo vale 0,3 o más, sí se ve. Donde hay halo lleva un grano de ±½ nivel de 8 bits
 * para que su degradado largo no se vea en bandas. Las pantallas marcan el stencil al pintarse y la
 * suma no pasa por encima de ellas: el código del monitor queda nítido aunque la guirnalda brille justo al lado.
 * Ni la pasada de profundidad ni la de emisores recalculan los mapas de sombras (`autoUpdate` apagado mientras tanto). Lo
 * que no tapa nada que importe (cristal, puntos, partículas, las instancias, el suelo y la alfombra) no entra en la de
 * profundidad.
 *
 * Sin niebla y sin luces, como siempre, pero sin cambiar lo que three compara para decidir si un material necesita otro
 * programa: la niebla es el mismo objeto con un alcance que no llega a nada (su factor vale 0 exacto) y las luces siguen en
 * la lista (también en la capa del halo) con intensidad 0. Quitarlas y ponerlas en cada cuadro cambiaba la versión del
 * estado de luces dos veces por cuadro y obligaba a three a reevaluar el programa de todos los materiales de la escena
 * (parámetros y clave de caché nuevos en cada cuadro: memoria que el recolector tenía que limpiar).
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BLOOM_LAYER, lerp } from "@/scene/kit";

export type Bloom = {
  /** Pinta los emisores, los difumina y suma el halo al lienzo (después del render principal). */
  render(force?: boolean): void;
  /** Tamaño del lienzo en píxeles CSS (el objetivo del halo es la mitad). */
  setSize(width: number, height: number): void;
  /** 0 = día (halo leve), 1 = noche (halo pleno). */
  setNight(k: number): void;
  dispose(): void;
};

/** Fuerza del halo de día y de noche. */
const DAY = 0.7;
const NIGHT = 2.1;
/** Por debajo de este valor el halo no se suma (las colas más tenues dejarían un velo sobre el cielo). */
const FLOOR = 0.004;
/**
 * Alcance de la niebla mientras se pinta el halo: empieza mucho más allá del plano lejano de la cámara (400), así que su
 * factor es 0 en todo el cuadro. Inicio y fin distintos y separados (con `smoothstep` iguales no está definido).
 */
const FOG_OFF_NEAR = 1e6;
const FOG_OFF_FAR = 2e6;

export function createBloom(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Bloom {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: true });
  const pass = new UnrealBloomPass(new THREE.Vector2(1, 1), DAY, 0.75, 0.03);
  (pass.highPassUniforms as Record<string, THREE.IUniform<number>>)["smoothWidth"]!.value = 0.12;
  pass.renderToScreen = false;
  const glowTexture = pass.renderTargetsHorizontal[0]?.texture ?? null;
  // Suma pura (1·halo + 1·lienzo), sin tone mapping ni conversión a sRGB: el alfa del halo no pinta nada.
  const material = new THREE.ShaderMaterial({
    uniforms: { tGlow: { value: glowTexture }, uFloor: { value: FLOOR } },
    vertexShader: "varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}",
    fragmentShader: [
      "uniform sampler2D tGlow;",
      "uniform float uFloor;",
      "varying vec2 vUv;",
      "void main() {",
      "  vec3 g = max(texture2D(tGlow, vUv).rgb - uFloor, 0.0) / (1.0 - uFloor);",
      "  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;",
      "  gl_FragColor = vec4(g + n * step(0.0005, max(g.r, max(g.g, g.b))) / 255.0, 1.0);",
      "}",
    ].join("\n"),
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
  });
  // Sin halo encima de las pantallas: ellas dejan un 1 en el stencil al pintarse; aquí solo se lee (no se escribe nada).
  material.stencilWrite = true;
  material.stencilWriteMask = 0;
  material.stencilRef = 1;
  material.stencilFunc = THREE.NotEqualStencilFunc;
  material.stencilFail = THREE.KeepStencilOp;
  material.stencilZFail = THREE.KeepStencilOp;
  material.stencilZPass = THREE.KeepStencilOp;
  const quad = new FullScreenQuad(material);
  const clear = new THREE.Color();
  // Solo profundidad (para la pasada de oclusores), por las dos caras: las hojas y los cojines vistos por detrás también tapan.
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  /** Lo que la pasada de profundidad no pinta: los propios emisores y lo que no tapa nada que importe (se mira una vez). */
  let skip: THREE.Object3D[] | null = null;
  const skipList = () => {
    const out: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o === scene) return;
      const glows = o.layers.isEnabled(BLOOM_LAYER);
      // Las instancias (hierba, flores, hojas, tornillos, capas de pelo, adornos…) son muchas y pequeñas: no tapan un emisor.
      const crowd = o instanceof THREE.InstancedMesh;
      const loose = o instanceof THREE.Points || o instanceof THREE.Sprite || o instanceof THREE.Line;
      // El suelo y la alfombra quedan por debajo de todos los emisores.
      const flat = o.name === "terrain" || o.name === "rug";
      const material = (o as THREE.Mesh).material;
      const seeThrough = o instanceof THREE.Mesh && (Array.isArray(material) ? material.some((m) => m.transparent) : material.transparent);
      if (glows || crowd || loose || flat || seeThrough) out.push(o);
    });
    return out;
  };
  /** Las luces de la escena (se miran una vez), también en la capa del halo: ver la cabecera. */
  let lights: THREE.Light[] | null = null;
  const lightList = () => {
    const out: THREE.Light[] = [];
    scene.traverse((o) => {
      if (!(o instanceof THREE.Light)) return;
      o.layers.enable(BLOOM_LAYER);
      out.push(o);
    });
    return out;
  };
  // Estado guardado de cada cuadro, en listas que se reutilizan (el bucle no crea objetos).
  const shown: boolean[] = [];
  const intensity: number[] = [];
  let dimmed = false;
  const showSkipped = (list: THREE.Object3D[]) => {
    for (let i = 0; i < list.length; i++) list[i]!.visible = shown[i] ?? true;
  };
  const relight = (list: THREE.Light[]) => {
    if (!dimmed) return;
    dimmed = false;
    for (let i = 0; i < list.length; i++) list[i]!.intensity = intensity[i] ?? list[i]!.intensity;
  };

  return {
    render(force = false) {
      if (!force && pass.strength < 0.01) return;
      skip ??= skipList();
      lights ??= lightList();
      for (let i = 0; i < skip.length; i++) shown[i] = skip[i]!.visible;
      const mask = camera.layers.mask;
      const background = scene.background;
      const fog = scene.fog instanceof THREE.Fog ? scene.fog : null;
      const fogNear = fog?.near ?? 0;
      const fogFar = fog?.far ?? 0;
      const previous = renderer.getRenderTarget();
      const autoClear = renderer.autoClear;
      const autoShadows = renderer.shadowMap.autoUpdate;
      renderer.getClearColor(clear);
      const clearAlpha = renderer.getClearAlpha();
      try {
        scene.background = null;
        if (fog) {
          fog.near = FOG_OFF_NEAR;
          fog.far = FOG_OFF_FAR;
        }
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.setClearColor(0x000000, 1);
        renderer.clear();
        renderer.autoClear = false;
        // 1. Profundidad de lo que tapa (capa 0, sin color).
        for (const o of skip) o.visible = false;
        camera.layers.set(0);
        scene.overrideMaterial = depthOnly;
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        showSkipped(skip);
        // 2. Los emisores, con su material y las luces apagadas.
        for (let i = 0; i < lights.length; i++) {
          intensity[i] = lights[i]!.intensity;
          lights[i]!.intensity = 0;
        }
        dimmed = true;
        camera.layers.set(BLOOM_LAYER);
        renderer.render(scene, camera);
        relight(lights);
        // 3. Difuminado y suma al lienzo.
        pass.render(renderer, target, target, 0, false);
        renderer.setRenderTarget(null);
        quad.render(renderer);
      } finally {
        scene.overrideMaterial = null;
        showSkipped(skip);
        relight(lights);
        camera.layers.mask = mask;
        scene.background = background;
        if (fog) {
          fog.near = fogNear;
          fog.far = fogFar;
        }
        renderer.shadowMap.autoUpdate = autoShadows;
        renderer.setRenderTarget(previous);
        renderer.autoClear = autoClear;
        renderer.setClearColor(clear, clearAlpha);
      }
    },
    setSize(width, height) {
      const w = Math.max(1, Math.round(width / 2));
      const h = Math.max(1, Math.round(height / 2));
      target.setSize(w, h);
      pass.setSize(w, h);
    },
    setNight(k) {
      pass.strength = lerp(DAY, NIGHT, k);
    },
    dispose() {
      target.dispose();
      pass.dispose();
      quad.dispose();
      material.dispose();
      depthOnly.dispose();
    },
  };
}
