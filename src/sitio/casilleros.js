// La pared de casilleros de Contacto, en 3D: un píxel de la página es una unidad de la escena, así cada casillero cae justo donde está su texto.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { vestido } from "./ropa.js";
import { clamp, smooth, muelle, quieto, respiro } from "./util.js";

const DISP = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", LEJOS = 2600, V3 = THREE.Vector3;
const ESMALTE = "#4a5a3b", ESMALTE2 = "#3c4a30", LATON = "#d9ab55", CREMA = "#f8f1e2", TINTA = "#20231b", ARCILLA = "#d97757";
const TRAJES = [[["gorra", "#4f86c6"], ["mochila", "#efb43f"]], [["audifonos", "#a56cc1"]], [["corbata", "#4f86c6"]], [["birrete", "#efb43f"]], [["lana", "#d64c3f"], ["bufanda", "#d64c3f"]], [["corona", "#d64c3f"]], [["helice", "#3fae9f"]], [["gorra", "#7fae5c"]], [["boina", "#d64c3f"]], [["brote", "#7fae5c"]]];

/** `lee()` da, en píxeles de la sección: su tamaño, el origen y lado de la retícula, lo reservado y los cuatro casilleros abiertos. */
export async function crearCasilleros(lienzo, lee) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" }), cel = innerWidth < 760;
  r.setPixelRatio(Math.min(devicePixelRatio || 1, cel ? 1.8 : 1.5)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor("#1b2216"); r.toneMapping = THREE.NoToneMapping;
  const es = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 400, 4200), pm = new THREE.PMREMGenerator(r); es.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; es.environmentIntensity = 0.34; pm.dispose();
  await respiro();
  const pinta = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); const q = new THREE.Color(c), n = g.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
  const caja = (c, w, h, d, x, y, z, ra = 2, seg = 2) => pinta(new RoundedBoxGeometry(w, h, d, seg, Math.min(ra, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z), c);
  const cil = (c, ra, h, x, y, z, n = 20) => pinta(new THREE.CylinderGeometry(ra, ra, h, n).rotateX(Math.PI / 2).translate(x, y, z), c);
  const esm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 }), lat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.9, envMapIntensity: 2.4 }), mate = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), brilla = new THREE.MeshBasicMaterial({ vertexColors: true });
  /* La luz de cada casillero abierto va escrita en el material: sale del techo del hueco y se apaga con la distancia. Cuatro focos de verdad costaban el doble por cuadro. */
  const uC = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uK = { value: new Float32Array(4) };
  for (const m of [esm, mate]) m.onBeforeCompile = (s) => {
    s.uniforms.uC = uC; s.uniforms.uK = uK; s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w=instanceMatrix*w;\n#endif\n vW=(modelMatrix*w).xyz; }");
    s.fragmentShader = "varying vec3 vW; uniform vec4 uC[4]; uniform float uK[4];\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz); float l=0.; for(int i=0;i<4;i++){ vec3 a=vec3(uC[i].x+clamp(vW.x-uC[i].x,-uC[i].z,uC[i].z),uC[i].y,-18.)-vW; float d=length(a); l+=uK[i]*(.18+.82*max(0.,dot(nW,a/d)))/(1.+pow(d/(uC[i].w*1.1),2.)); } totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.48)*l; }`);
  };

  /* ---------- lo que no cambia con el tamaño ---------- */
  es.add(new THREE.HemisphereLight("#fff3dc", "#3b4a35", 0.85)); const sol = new THREE.DirectionalLight("#fff0d2", 2.1); sol.castShadow = true; sol.shadow.bias = -0.0008; sol.shadow.normalBias = 1.2; es.add(sol, sol.target);
  const lampara = new THREE.PointLight("#ffd79a", 0, 700, 1.1); es.add(lampara);
  const U = { uT: { value: 0 } };
  /* El hueco: por dentro es madera oscura que se alumbra según lo abierta que esté la puerta. */
  const matHueco = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, vertexShader: "attribute float aL;varying vec3 vP,vN;varying float vL;void main(){vP=position;vN=normal;vL=aL;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}", fragmentShader: /* glsl */ `varying vec3 vP,vN;varying float vL;
    void main(){ float hondo=-vP.z, arriba=vP.y+.5; float luz=mix(.55,1.,arriba)*mix(1.,.62,hondo)*(abs(vN.y)>.5?(vN.y>0.?1.1:.8):abs(vN.x)>.5?.72:1.); vec3 os=vec3(.012,.015,.009), cal=vec3(.86,.44,.16); float foco=exp(-dot(vP.xy-vec2(0.,.42),vP.xy-vec2(0.,.42))*3.2); vec3 c=mix(os,cal*luz*(.3+.95*foco),vL); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });

  let S = null, puertas = [], canales = [], gente = [], cartas = [], grupo = null, muros = null, eD = null, eB = null, eN = null, eH = null, listo = false;
  const trajes = TRAJES.map((t) => { const g = vestido(t), c = g.getAttribute("aCol"), q = new THREE.Color(); for (let i = 0; i < c.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace); c.setXYZ(i, q.r, q.g, q.b); } g.setAttribute("color", c); g.deleteAttribute("aCol"); g.deleteAttribute("aT"); g.translate(0, -0.58, 0); return g; });
  await respiro();

  /* Los números de los casilleros, en una sola lámina. */
  const NC = 16, NF = 32, hojaN = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1024; const g = c.getContext("2d"); g.clearRect(0, 0, 1024, 1024); g.fillStyle = "#2a2413"; g.font = `800 25px ${DISP}`; g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 0; i < NC * NF; i++) g.fillText(String(i + 1), (i % NC) * 64 + 32, ((i / NC) | 0) * 32 + 17); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const matN = new THREE.MeshBasicMaterial({ map: hojaN, transparent: true, depthWrite: false }); matN.onBeforeCompile = (s) => { s.vertexShader = "attribute vec2 aN;\n" + s.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv=vMapUv/vec2(16.,32.)+aN;"); };

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new V3(), K = new V3(1, 1, 1);
  const suelta = (o) => o?.traverse?.((x) => { if (x.geometry && !trajes.includes(x.geometry)) x.geometry.dispose(); if (x.isInstancedMesh) x.dispose(); });

  function arma() {
    const d = lee(); S = d; const { W, H, c } = d; if (grupo) { es.remove(grupo); suelta(grupo); }
    r.setSize(W, H, false); cam.fov = 2 * Math.atan(H / 2 / LEJOS) * 180 / Math.PI; cam.aspect = W / H; cam.position.z = LEJOS; cam.updateProjectionMatrix();
    sol.position.set(-W * 0.22, H / 2 + 620, 1500); sol.target.position.set(0, 0, 0); const k = Math.hypot(W, H) / 2 + 60; Object.assign(sol.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 200, far: 3400 }); sol.shadow.camera.updateProjectionMatrix(); const ms = cel ? 1536 : 2048; if (sol.shadow.mapSize.x !== ms) sol.shadow.mapSize.set(ms, ms);
    grupo = new THREE.Group(); es.add(grupo); const X = (x) => x - W / 2, Y = (y) => H / 2 - y, esmG = [], latG = [], matG = [];
    /* Retícula: todo lo que no pisa el letrero ni los canales es un casillero pequeño. */
    puertas = []; const pisa = (x, y) => d.reserva.some((q) => x + c > q.x + 3 && x < q.x + q.w - 3 && y + c > q.y + 3 && y < q.y + q.h - 3), i0 = -Math.ceil(d.x0 / c), i1 = Math.ceil((W - d.x0) / c), j0 = -Math.ceil(d.y0 / c), j1 = Math.ceil((H - d.y0) / c); let n = 0;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = d.x0 + i * c, y = d.y0 + j * c; if (pisa(x, y)) continue; n++; puertas.push({ x: X(x + c / 2), y: Y(y + c / 2), px: x + c / 2, py: y + c / 2, n, s: { x: 0, v: 0 }, meta: 0, tapada: d.tapa.some((q) => x + c / 2 > q.x - 4 && x + c / 2 < q.x + q.w + 4 && y + c / 2 > q.y - 4 && y + c / 2 < q.y + q.h + 4) || x < -c * 0.3 || x + c > W + c * 0.3 || y < 4 || y + c > H + 6, g: 0 }); }
    /* El 210 es el de Eidan210: cae en un casillero a la vista y al abrirlo sale Buddy con corona. */
    { const v = puertas.filter((p) => !p.tapada), e = v.reduce((a, b) => (Math.abs(b.px - W * 0.94) + Math.abs(b.py - H * 0.3) < Math.abs(a.px - W * 0.94) + Math.abs(a.py - H * 0.3) ? b : a), v[0]); if (e) { const baja = 210 - e.n; for (const p of puertas) { p.n += baja; if (p.n < 1) p.n += NC * NF; p.n = ((p.n - 1) % (NC * NF)) + 1; } e.oro = true; } }
    /* El muro, con un hueco por casillero: se corta en franjas por los bordes de los huecos y se quedan los tramos macizos. */
    const huecos = [], a = c - 7, hoyo = (x, y, w, h) => huecos.push([x - w / 2, x + w / 2, y - h / 2, y + h / 2]);
    for (const p of puertas) hoyo(p.x, p.y, a, a); canales = d.canales.map((q, i) => ({ i, x: X(q.x + q.w / 2), y: Y(q.y + q.h / 2), w: q.w, h: q.h, s: { x: 0, v: 0 }, meta: 0, luz: { x: 0, v: 0 }, brinco: 0, mira: 0 })); for (const q of canales) hoyo(q.x, q.y, q.w, q.h);
    { const X0 = -W / 2 - 40, X1 = W / 2 + 40, Y0 = -H / 2 - 40, Y1 = H / 2 + 40, ys = [...new Set([Y0, Y1, ...huecos.flatMap((q) => [q[2], q[3]]).filter((y) => y > Y0 && y < Y1).map((y) => Math.round(y * 10) / 10)])].sort((m, k) => m - k), v = [];
      for (let i = 0; i + 1 < ys.length; i++) { const u = ys[i], o = ys[i + 1], m = (u + o) / 2; let x = X0; for (const q of huecos.filter((k) => k[2] < m && k[3] > m).sort((m1, k) => m1[0] - k[0]).concat([[X1, X1]])) { const f = Math.min(q[0], X1); if (f > x + 0.05) v.push(x, u, 0, f, u, 0, f, o, 0, x, u, 0, f, o, 0, x, o, 0); x = Math.max(x, q[1]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2)); muros = new THREE.Mesh(pinta(g, ESMALTE2), esm); }
    muros.receiveShadow = true; grupo.add(muros);
    /* El letrero, una placa esmaltada con su marco y cuatro tornillos. */
    { const q = d.letrero, x = X(q.x + q.w / 2), y = Y(q.y + q.h / 2), w = q.w - 8, h = q.h - 8; latG.push(caja(LATON, w, h, 8, x, y, 2, 10)); esmG.push(caja("#242e1b", w - 8, h - 8, 12, x, y, 2, 8)); for (const sx of [-1, 1]) for (const sy of [-1, 1]) latG.push(cil(LATON, 4.6, 3, x + sx * (w / 2 - 17), y + sy * (h / 2 - 17), 9.4)); }
    /* Marcos de latón y repisas de los canales. */
    for (const q of canales) { const g = 5; for (const s of [-1, 1]) { latG.push(caja(LATON, q.w + g * 2, g, 11, q.x, q.y + s * (q.h / 2 + g / 2), 1, 2)); latG.push(caja(LATON, g, q.h, 11, q.x + s * (q.w / 2 + g / 2), q.y, 1, 2)); } }
    for (const [l, m] of [[esmG, esm], [latG, lat]]) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; grupo.add(o); }
    /* Puertas pequeñas: bisagra a la izquierda. */
    const b = a - 3, base = mergeGeometries([caja(ESMALTE, b, b, 9, b / 2, 0, 0, 3, 1), caja("#56684a", b - 17, b - 17, 5, b / 2, 0, 4.2, 3, 1)]), br = mergeGeometries([caja(LATON, b * 0.44, b * 0.23, 3, b / 2, b * 0.2, 7, 1.4, 1), cil(LATON, b * 0.085, 5, b * 0.77, -b * 0.16, 7.2, 14), pinta(new THREE.CylinderGeometry(1.7, 1.7, b * 0.2, 6).translate(1, b * 0.27, 5.4), LATON), pinta(new THREE.CylinderGeometry(1.7, 1.7, b * 0.2, 6).translate(1, -b * 0.27, 5.4), LATON), pinta(new THREE.BoxGeometry(b * 0.028, b * 0.09, 1).translate(b * 0.77, -b * 0.165, 9.6), "#241d0e")]);
    const N = puertas.length, inst = (g, m, k = N) => { const o = new THREE.InstancedMesh(g, m, k); o.frustumCulled = false; grupo.add(o); return o; };
    eD = inst(base, esm); eD.castShadow = eD.receiveShadow = true; eB = inst(br, lat); eB.receiveShadow = true; const gN = new THREE.PlaneGeometry(b * 0.42, b * 0.21).translate(b / 2, b * 0.2, 8.7), aN = new Float32Array(N * 2); puertas.forEach((p, i) => { const k = p.n - 1; aN[i * 2] = (k % NC) / NC; aN[i * 2 + 1] = 1 - (((k / NC) | 0) + 1) / NF; }); gN.setAttribute("aN", new THREE.InstancedBufferAttribute(aN, 2)); eN = inst(gN, matN); eN.renderOrder = 2;
    const oro = new THREE.Color("#ffd774"), uno = new THREE.Color("#ffffff"), tono = new THREE.Color(); puertas.forEach((p, i) => { p.tono = 0.93 + ((i * 7919) % 100) / 700; eD.setColorAt(i, p.oro ? oro.clone().multiplyScalar(2.2) : tono.copy(uno).multiplyScalar(p.tono)); });
    const gH = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5); gH.setAttribute("aL", new THREE.InstancedBufferAttribute(new Float32Array(N + 4), 1)); eH = inst(gH, matHueco, N + 4); const hondo = Math.min(120, c * 1.15); puertas.forEach((p, i) => { eH.setMatrixAt(i, M.compose(P.set(p.x, p.y, 0), Q.identity(), K.set(a, a, hondo))); }); canales.forEach((q, i) => { eH.setMatrixAt(N + i, M.compose(P.set(q.x, q.y, 0), Q.identity(), K.set(q.w, q.h, 150))); }); K.set(1, 1, 1);
    /* Puertas de los canales: dos hojas en el correo; en los demás una que sube como toldo y no tapa al vecino. */
    for (const q of canales) { const n = q.i ? 1 : 2, w = q.i ? q.w - 3 : q.w / 2 - 2; q.hojas = Array.from({ length: n }, (_, k) => { const g = new THREE.Group(), s = k ? -1 : 1, cx = q.i ? 0 : s * w / 2, cy = q.i ? -(q.h - 3) / 2 : 0, px = q.i ? 0 : s * (w - 19), py = q.i ? -(q.h - 20) : 0; const dd = mergeGeometries([caja(ESMALTE, w, q.h - 3, 9, cx, cy, 0, 4), caja("#56684a", w - 22, q.h - 25, 5, cx, cy, 4.2, 6), caja("#56684a", w - 22, q.h - 25, 5, cx, cy, -4.2, 6)]), l = mergeGeometries([cil(LATON, 8, 8, px, py, 8), cil(LATON, 8, 8, px, py, -8)]); for (const [gg, m] of [[dd, esm], [l, lat]]) { const o = new THREE.Mesh(gg, m); o.castShadow = o.receiveShadow = true; g.add(o); } g.position.set(q.i ? q.x : q.x - s * q.w / 2, q.i ? q.y + q.h / 2 - 2 : q.y, 1); g.userData.s = s; grupo.add(g); return g; }); }
    /* Quién vive en cada canal, y con qué. */
    gente = []; const buddy = (t, e) => { const o = new THREE.Mesh(trajes[t], mate); o.castShadow = o.receiveShadow = true; o.scale.setScalar(e); grupo.add(o); return o; };
    canales.forEach((q, i) => { const e = Math.min(q.h * 0.58, q.w * (i ? 0.44 : 0.2)), piso = -q.h / 2, cosas = [], luces = [], o = buddy(i, e), bx = i ? (i === 3 ? 0.2 : i === 1 ? -0.17 : 0) * q.w : -q.w * 0.2; q.b = { o, x: q.x + bx, y: q.y + piso + e * 0.59, z: -62, e, fr: 0 };
      const B = (cc, w, h, dd, x, y, z, ra = 2) => cosas.push(caja(cc, w, h, dd, x, piso + y + h / 2, z, ra)), u = q.h / 100;
      if (i === 0) { // cartas apiladas y dos paquetes
        for (let k = 0; k < 6; k++) { const cc = [CREMA, "#f0dfc4", "#e8a88c", CREMA, "#cfdcea", CREMA][k]; cosas.push(caja(cc, 78 * u, 6 * u, 50 * u, 0, 0, 0, 1.4).rotateY((k * 0.37) % 0.5 - 0.22).translate(q.w * 0.09 + (k % 3) * 3, piso + (k + 0.55) * 6.6 * u, -52)); }
        B("#c08a52", 62 * u, 46 * u, 50 * u, q.w * 0.31, 0, -66, 3); B("#8f5d33", 62.6 * u, 5 * u, 50.6 * u, q.w * 0.31, 21 * u, -66, 1); B("#8f5d33", 5 * u, 46.6 * u, 50.6 * u, q.w * 0.31, 0, -66, 1); B("#d9a066", 40 * u, 28 * u, 36 * u, q.w * 0.29, 46 * u, -66, 3); B("#d64c3f", 40.6 * u, 4 * u, 36.6 * u, q.w * 0.29, 58 * u, -66, 1);
        for (let k = 0; k < 4; k++) cosas.push(caja([CREMA, "#f0dfc4", "#cfdcea", CREMA][k], 70 * u, 44 * u, 3, 0, 0, 0, 1.6).rotateZ(0.08 - k * 0.07).rotateX(-0.2).translate(-q.w * 0.4 + k * 9 * u, piso + 24 * u, -88 + k * 9));
      } else if (i === 1) { // portátil con código
        B("#2b2f3a", 50 * u, 4 * u, 34 * u, q.w * 0.22, 0, -44, 2); cosas.push(caja("#2b2f3a", 50 * u, 34 * u, 3, 0, 17 * u, 0, 2).rotateX(-0.22).translate(q.w * 0.22, piso + 4 * u, -62)); luces.push(caja("#17202e", 44 * u, 28 * u, 1, 0, 17 * u, 2.2, 1).rotateX(-0.22).translate(q.w * 0.22, piso + 4 * u, -62)); [[0.7, "#8fd16a"], [0.45, "#6ab0ff"], [0.6, "#ffc35c"], [0.35, "#8fd16a"]].forEach(([l, cc], k) => luces.push(caja(cc, 34 * u * l, 2.6 * u, 1, -17 * u + 17 * u * l, 26 * u - k * 6 * u, 3.4, 0.4).rotateX(-0.22).translate(q.w * 0.22, piso + 4 * u, -62)));
      } else if (i === 2) { // maletín
        B("#7a4a2c", 36 * u, 25 * u, 13 * u, q.w * 0.33, 0, -34, 4); B(LATON, 6 * u, 4 * u, 14 * u, q.w * 0.33, 14 * u, -34, 1); cosas.push(pinta(new THREE.TorusGeometry(6 * u, 1.5 * u, 6, 14, Math.PI).translate(q.w * 0.33, piso + 25 * u, -34), "#5b3520"));
      } else { // la hoja de vida
        const g = [caja("#ffffff", 46 * u, 62 * u, 2, 0, 31 * u, 0, 1), caja("#1d2f55", 15 * u, 62 * u, 1, -15.5 * u, 31 * u, 1.2, 0.5), pinta(new THREE.CylinderGeometry(4.6 * u, 4.6 * u, 1, 18).rotateX(Math.PI / 2).translate(-15.5 * u, 52 * u, 2), "#f0dfc4")]; [22, 18, 20, 14, 21, 17].forEach((l, k) => g.push(caja(k % 3 ? "#b9b4a8" : "#1d2f55", l * u, 2.6 * u, 1, -4 * u + l * u / 2, 54 * u - k * 8 * u, 1.4, 0.4))); for (const x of g) cosas.push(x.rotateX(-0.12).rotateY(0.22).translate(-q.w * 0.2, piso, -52)); }
      const g = new THREE.Group(); for (const [l, m] of [[cosas, mate], [luces, brilla]]) if (l.length) { const x = new THREE.Mesh(mergeGeometries(l), m); x.castShadow = x.receiveShadow = m === mate; g.add(x); } g.position.set(q.x, q.y, 0); grupo.add(g); q.cosas = g;
      uC.value[i].set(q.x, q.y + q.h * 0.46, q.w * 0.3, q.h); });
    /* Los que se asoman por turnos. */
    const libres = puertas.filter((p) => !p.tapada && !p.oro), nG = Math.min(cel ? 3 : 6, libres.length); for (let k = 0; k < nG; k++) gente.push({ o: buddy(4 + (k % 6 === 1 ? 2 : k % 6), a * 0.45), p: null, t: -k * 0.7 - 0.4, fase: k * 1.7 });
    const rey = puertas.find((p) => p.oro); if (rey) { rey.rey = buddy(5, a * 0.42); rey.rey.visible = false; }
    /* Las cartas que saltan al copiar el correo. */
    cartas = Array.from({ length: 9 }, (_, k) => { const o = new THREE.Mesh(mergeGeometries([caja([CREMA, "#f0dfc4", "#cfdcea"][k % 3], 58, 38, 3, 0, 0, 0, 1.6), caja(ARCILLA, 12, 14, 1, 19, 8, 1.8, 1), caja("#9a917f", 24, 2.6, 1, -12, -3, 1.6, 0.5), caja("#9a917f", 17, 2.6, 1, -15.5, -9, 1.6, 0.5)]), mate); o.castShadow = true; o.visible = false; grupo.add(o); return { o, t: 9, v: new V3(), g: new V3(), p: new V3() }; });
    listo = true;
  }

  /* ---------- vida ---------- */
  let t = 0, ola = quieto ? 9 : -1, vivo = false, raf = 0, ant = 0, chico = false, encima = null, sobreC = -1, foco = 0; const rat = { x: 0, y: 0, on: 0, sx: 0, sy: 0 };
  const azarLibre = () => { const l = puertas.filter((p) => !p.tapada && !p.oro && !p.ocupa && p.meta < 0.1); return l[(Math.random() * l.length) | 0]; };
  function paso(dt) {
    t += dt; if (ola >= 0) ola += dt; const c0 = canales[0], cx = c0 ? c0.x : 0, cy = c0 ? c0.y : 0;
    for (const p of puertas) {
      let m = p.meta; if (ola >= 0 && ola < 4) { const u = ola * 1150 - Math.hypot(p.x - cx, p.y - cy); m = Math.max(m, u > 0 && u < 520 ? Math.sin((u / 520) * Math.PI) * 0.85 : 0); }
      if (rat.on && !p.tapada) { const q = Math.hypot(p.px - rat.x, p.py - rat.y); m = Math.max(m, 0.2 * (1 - clamp(q / (S.c * 1.7)))); } if (p === encima) m = Math.max(m, 0.34);
      if (quieto) p.s.x = m; else if (Math.abs(m - p.s.x) > 1e-4 || Math.abs(p.s.v) > 1e-4) muelle(p.s, m, dt, 120, 13); p.g = Math.max(0, p.s.x);
      if (p.rey) { p.rey.visible = p.g > 0.05; const k = smooth(0.25, 0.9, p.g); p.rey.position.set(p.x, p.y - S.c * 0.06 + Math.abs(Math.sin(t * 5)) * 5 * k, -S.c * 0.62 + k * S.c * 0.5); p.rey.rotation.set(0, Math.sin(t * 1.4) * 0.25, 0); }
    }
    for (const g of gente) {
      g.t += dt; if (!g.p && g.t > 0 && (ola > 1.4 || quieto)) { g.p = azarLibre(); if (!g.p) continue; g.p.ocupa = g; g.t = 0; g.dura = 2.6 + Math.random() * 2.6; g.lado = Math.random() * 6; }
      if (g.p) { const a = g.t, sale = quieto ? 1 : smooth(0.25, 0.75, a) * (1 - smooth(g.dura - 0.6, g.dura, a)); if (!quieto || g.p.meta === 0) g.p.meta = a < g.dura - 0.2 || quieto ? 1 : 0; const e = g.p.x > 0 ? 1 : -1, mx = rat.on ? clamp((rat.x - g.p.px) / 500, -1, 1) : Math.sin(a * 1.6 + g.lado) * 0.55; g.o.visible = g.p.g > 0.04; g.o.position.set(g.p.x + 2, g.p.y - S.c * 0.1 + Math.sin(a * 9) * 1.6 * sale, -S.c * 0.95 + sale * S.c * 0.62); g.o.rotation.set(0, mx * 0.7 - e * 0.04, Math.sin(a * 2.2) * 0.05); if (!quieto && a > g.dura + 0.5) { g.p.ocupa = null; g.p = null; g.t = -0.3 - Math.random() * 1.6; g.o.visible = false; } } else g.o.visible = false;
    }
    for (const q of canales) {
      const abre = quieto ? 1 : ola < 0 ? 0 : smooth(0, 1, (ola - 0.25 - q.i * 0.16) * 3); if (quieto) q.s.x = 1; else muelle(q.s, abre, dt, 70, 9.5); const act = q.i === sobreC ? 1 : 0; muelle(q.luz, act, dt, 160, 20); q.brinco = Math.max(0, q.brinco - dt);
      for (const h of q.hojas) if (q.i) h.rotation.x = -q.s.x * 1.72; else h.rotation.y = -h.userData.s * q.s.x * 1.9; const b = q.b, k = smooth(0.4, 1, q.s.x), salto = q.brinco > 0 ? Math.abs(Math.sin(q.brinco * 11)) * 16 : act ? Math.abs(Math.sin(t * 6.5)) * 6 * q.luz.x : Math.abs(Math.sin(t * 1.7 + q.i * 2)) * 1.6; b.o.position.set(b.x, b.y + (quieto ? 0 : salto), b.z + q.luz.x * 26 - (1 - k) * 50); b.o.rotation.y = quieto ? 0.12 : clamp((rat.on ? (rat.sx - (b.x + S.W / 2)) / 700 : Math.sin(t * 0.6 + q.i * 1.9) * 0.4), -0.7, 0.7); uK.value[q.i] = (0.85 + 0.45 * q.luz.x) * k;
    }
    for (const a of cartas) { if (a.t > 1.7) { a.o.visible = false; continue; } a.t += dt; a.v.y -= 1500 * dt; a.p.addScaledVector(a.v, dt); a.o.position.copy(a.p); a.o.rotation.x += a.g.x * dt; a.o.rotation.y += a.g.y * dt; a.o.rotation.z += a.g.z * dt; a.o.scale.setScalar(1 - smooth(1.25, 1.7, a.t)); a.o.visible = true; }
    rat.sx += (rat.x - rat.sx) * (1 - Math.exp(-9 * dt)); rat.sy += (rat.y - rat.sy) * (1 - Math.exp(-9 * dt)); foco += ((rat.on ? 1 : 0) - foco) * (1 - Math.exp(-5 * dt)); lampara.position.set(rat.sx - S.W / 2, S.H / 2 - rat.sy, 190); lampara.intensity = 620 * foco;
  }
  let par = 0; r.shadowMap.autoUpdate = false;
  function dibuja() {
    if (chico || !listo) return; const N = puertas.length, l = eH.geometry.getAttribute("aL"), a = (S.c - 7 - 3) / 2;
    puertas.forEach((p, i) => { M.compose(P.set(p.x - a, p.y, 1.5), Q.setFromEuler(E.set(0, -p.g * 1.72, 0)), K); eD.setMatrixAt(i, M); eB.setMatrixAt(i, M); eN.setMatrixAt(i, M); l.array[i] = smooth(0.02, 0.8, p.g) * 0.95; }); canales.forEach((q, i) => { l.array[N + i] = smooth(0.1, 0.9, q.s.x) * (0.82 + 0.4 * q.luz.x); });
    eD.instanceMatrix.needsUpdate = eB.instanceMatrix.needsUpdate = eN.instanceMatrix.needsUpdate = l.needsUpdate = true; if (!(par++ % 2) || !vivo) r.shadowMap.needsUpdate = true; r.render(es, cam);
  }
  function bucle(now) { raf = vivo ? requestAnimationFrame(bucle) : 0; const dt = ant ? Math.min(0.04, (now - ant) / 1000) : 1 / 60; ant = now; paso(dt); dibuja(); }
  const rearma = () => { if (chico) return; arma(); if (ola > 4 || quieto) { for (const q of canales) q.s.x = 1; } paso(quieto ? 0.001 : 0); if (quieto) paso(0.001); dibuja(); };
  arma(); await respiro(); await r.compileAsync(es, cam); await respiro(); paso(quieto ? 0.001 : 0); if (quieto) paso(0.001); dibuja();
  const bajo = (x, y) => puertas.find((p) => !p.tapada && Math.abs(p.px - x) < S.c / 2 && Math.abs(p.py - y) < S.c / 2) ?? null;
  return {
    rearma, empieza: () => { if (ola < 0) ola = 0; }, ola: () => { ola = 0; for (const q of canales) q.s.x = 1; }, mira: (i) => { sobreC = i; }, vive: (v) => { vivo = v && !quieto; if (vivo && !raf) { ant = 0; raf = requestAnimationFrame(bucle); } },
    raton: (x, y, on) => { rat.x = x; rat.y = y; if (on && !rat.on) { rat.sx = x; rat.sy = y; } rat.on = on ? 1 : 0; encima = on ? bajo(x, y) : null; return !!encima; },
    toca: (x, y) => { const p = bajo(x, y); if (!p) return false; if (p.ocupa) { p.ocupa.t = Math.min(p.ocupa.t, 0.9); p.ocupa.dura = 3; return true; } if (p.oro) { p.meta = p.meta ? 0 : 1; } else { const g = gente.find((q) => !q.p) ?? gente.reduce((a, b) => (a.t > b.t ? a : b)); if (g.p) { g.p.meta = 0; g.p.ocupa = null; } g.p = p; p.ocupa = g; p.meta = 1; g.t = 0; g.dura = 3.2; g.lado = 0; } if (quieto) { paso(0.001); dibuja(); } return true; },
    salta: (i) => { const q = canales[i]; q.brinco = 0.86; if (i || quieto) return; for (const a of cartas) { a.t = 0; a.p.set(q.x - q.w * (0.3 + Math.random() * 0.16), q.y, -10); a.v.set(-420 - Math.random() * 780, 330 + Math.random() * 330, 240 + Math.random() * 300); a.g.set(Math.random() * 7 - 3.5, Math.random() * 7 - 3.5, Math.random() * 6 - 3); a.o.rotation.set(0, 0, Math.random()); } },
    cerca: (v) => { if (v === !chico) return; chico = !v; if (v) rearma(); else r.setSize(2, 2, false); },
    prueba: { r, es, cam, puertas: () => puertas, canales: () => canales, get ola() { return ola; } },
  };
}
