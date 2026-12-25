/**
 * Sombras sin repetir trabajo. Casi todo lo que proyecta sombra (las hojas del árbol, la mesa, la tarima, la torre…) no se
 * mueve nunca, pero three vuelve a pintar todo eso en cada mapa cada vez. Aquí el mapa de lo quieto se pinta una vez y se
 * guarda; en cada cuadro se copia tal cual y encima solo se pinta lo que se mueve (Buddy, su silla, el gato, el columpio…).
 * El mapa que resulta es el mismo, profundidad por profundidad.
 *
 * Qué está quieto no se declara: se mira. Todo empieza como quieto y, si cambia su matriz o su geometría, pasa a la lista de
 * lo que se mueve y el mapa guardado se rehace. Si se mueve la luz (el paso de día a noche), también se rehace.
 */
import * as THREE from "three";

type Pieza = { o: THREE.Mesh; m: Float32Array; v: number; ve: boolean };
type Luz = { l: THREE.Light; sombra: THREE.LightShadow; guarda: THREE.WebGLRenderTarget | null; vale: boolean; probada: boolean; m: Float32Array };
type Mapa = THREE.WebGLShadowMap & { render: (luces: THREE.Light[], escena: THREE.Scene, camara: THREE.Camera) => void };

/** ¿Se ve? (él y todo lo que lo contiene) */
const visto = (o: THREE.Object3D) => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
const version = (o: THREE.Mesh) => {
  const p = o.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  return (p?.version ?? 0) + (o instanceof THREE.InstancedMesh ? o.instanceMatrix.version * 4096 + o.count : 0) + o.geometry.id * 1e7;
};

export function guardarSombras(renderer: THREE.WebGLRenderer, scene: THREE.Scene): { dispose: () => void } {
  const mapa = renderer.shadowMap as Mapa;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const pinta = mapa.render.bind(mapa);
  const limpia = renderer.clear.bind(renderer);
  const piezas: Pieza[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.castShadow) piezas.push({ o, m: new Float32Array(16), v: -1, ve: true });
  });
  let quietas = piezas.slice();
  let mueven: Pieza[] = [];
  const luces: Luz[] = [];
  let primera = true;
  let copiando = false;
  /** Si un equipo no sabe copiar mapas, se pinta todo como siempre. */
  let sirve = true;

  const igual = (a: Float32Array, b: readonly number[]) => {
    for (let i = 0; i < 16; i++) if (a[i]! !== Math.fround(b[i]!)) return false;
    return true;
  };
  const marco = (t: THREE.WebGLRenderTarget) => (renderer.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
  /** Copia la profundidad entera de un mapa a otro igual. */
  const copia = (de: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget) => {
    const w = de.width;
    const h = de.height;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, marco(de));
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, marco(a));
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // Se deja como three cree que está: su destino actual, para leer y para pintar.
    const t = renderer.getRenderTarget();
    const f = t ? marco(t as THREE.WebGLRenderTarget) : null;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f);
  };
  const proyecta = (lista: Pieza[], si: boolean) => {
    for (const p of lista) p.o.castShadow = si;
  };

  renderer.clear = (...a: Parameters<typeof limpia>) => {
    if (copiando) {
      const t = renderer.getRenderTarget();
      for (const x of luces) {
        if (x.vale && x.guarda && x.sombra.map === t) {
          copia(x.guarda, t as THREE.WebGLRenderTarget);
          return;
        }
      }
    }
    limpia(...a);
  };

  mapa.render = (lista, escena, camara) => {
    if (!sirve || escena !== scene || !mapa.enabled || (!mapa.autoUpdate && !mapa.needsUpdate) || !lista.length) {
      pinta(lista, escena, camara);
      return;
    }
    // ¿Se movió algo de lo que estaba quieto?
    let rehacer = false;
    const siguen: Pieza[] = [];
    for (const p of quietas) {
      const v = version(p.o);
      const cambia = !primera && (v !== p.v || visto(p.o) !== p.ve || !igual(p.m, p.o.matrixWorld.elements));
      p.v = v;
      p.ve = visto(p.o);
      p.m.set(p.o.matrixWorld.elements);
      if (cambia) {
        mueven.push(p);
        rehacer = true;
      } else siguen.push(p);
    }
    quietas = siguen;
    primera = false;
    let girando = false;
    const tocan: Luz[] = [];
    for (const l of lista) {
      const sombra = (l as THREE.DirectionalLight).shadow as THREE.LightShadow;
      let x = luces.find((y) => y.l === l);
      if (!x) {
        x = { l, sombra, guarda: null, vale: false, probada: false, m: new Float32Array(16) };
        luces.push(x);
      }
      const obj = (l as THREE.DirectionalLight).target?.matrixWorld.elements;
      const e = l.matrixWorld.elements.slice();
      // La luz mira de su sitio a su objetivo: las dos posiciones van en la misma marca.
      if (obj) [e[0], e[1], e[2]] = [obj[12]!, obj[13]!, obj[14]!];
      const gira = !igual(x.m, e);
      if (gira) girando = true;
      if (rehacer || gira) {
        x.vale = false;
        x.m.set(e);
      }
      if (sombra.autoUpdate || sombra.needsUpdate) tocan.push(x);
    }
    if (girando) {
      // Mientras la luz se mueve no hay nada que guardar: se pinta todo, como siempre.
      proyecta(piezas, true);
      pinta(lista, escena, camara);
      return;
    }
    if (tocan.some((x) => !x.vale)) {
      proyecta(quietas, true);
      proyecta(mueven, false);
      pinta(tocan.filter((x) => !x.vale).map((x) => x.l), escena, camara);
      for (const x of tocan) {
        if (x.vale || !x.sombra.map) continue;
        const s = x.sombra.map as THREE.WebGLRenderTarget;
        if (!x.guarda || x.guarda.width !== s.width) {
          x.guarda?.dispose();
          x.guarda = s.clone();
          renderer.initRenderTarget(x.guarda);
        }
        if (!x.probada) while (gl.getError() !== gl.NO_ERROR);
        copia(s, x.guarda);
        if (!x.probada && gl.getError() !== gl.NO_ERROR) {
          sirve = false;
          proyecta(piezas, true);
          mapa.needsUpdate = true;
          for (const y of tocan) y.sombra.needsUpdate = true;
          pinta(lista, escena, camara);
          return;
        }
        x.probada = true;
        x.vale = true;
      }
    }
    proyecta(quietas, false);
    proyecta(mueven, true);
    for (const x of tocan) x.sombra.needsUpdate = true;
    mapa.needsUpdate = true;
    copiando = true;
    try {
      pinta(lista, escena, camara);
    } finally {
      copiando = false;
    }
  };

  return {
    dispose() {
      mapa.render = pinta;
      renderer.clear = limpia;
      for (const x of luces) x.guarda?.dispose();
      proyecta(piezas, true);
      mueven = [];
    },
  };
}
