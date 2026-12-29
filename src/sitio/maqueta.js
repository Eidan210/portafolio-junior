// La maqueta 3D del stack: las torres se arman al llegar, la grúa de Buddy abre la elegida y cada cubo enseña su código.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { $, clamp, muelle, quieto, esCelular, respiro } from "./util.js";
import { COL, dibuja, foto } from "./laminas.js";
import { TAPA } from "./torres.js";
import { ACOPIO, ESLINGA, MASTIL, PLUMA, TABLA, buddy, grua, tablero } from "./grua.js";
import { TINTA, trozos } from "./codigo.js";

const DISP = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", MONO = "ui-monospace, 'Cascadia Code', Menlo, Consolas, monospace", CUBO = 0.62, LADO = 1.4, HT = 0.58, HUECO = 0.16, ALZA = 0.34, PB = 0.52;

export async function crearMaqueta({ d, E, orden, elige, prueba }) {
  const P = d.projects, uso = d.usos, cel = esCelular(), lienzo = $("#torres"), nota = $("#visorNota");
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: "high-performance" }); r.setPixelRatio(Math.min(devicePixelRatio || 1, cel ? 2 : 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.localClippingEnabled = true; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.92;
  const es = new THREE.Scene(), cam = new THREE.PerspectiveCamera(19, 1, 1, 200), suelo = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.001)];
  { const pm = new THREE.PMREMGenerator(r), sala = new RoomEnvironment(); es.environment = pm.fromScene(sala, 0.05).texture; es.environmentIntensity = 0.5; sala.dispose?.(); pm.dispose(); }
  es.add(new THREE.HemisphereLight(0xfffaf2, 0xcfb79f, 1.15)); const sol = new THREE.DirectionalLight(0xfff0dc, 2.6); sol.position.set(-8.5, 12.5, 6.5); sol.target.position.set(0.8, 0, 0); sol.castShadow = true; sol.shadow.mapSize.setScalar(cel ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -9.5, right: 9.5, top: 9, bottom: -8.5, near: 2, far: 36 }); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; sol.shadow.radius = 4; es.add(sol, sol.target);
  const lado = new THREE.DirectionalLight(0x9cc0ea, 0.75); lado.position.set(9, 5, 3); es.add(lado); const foco = new THREE.SpotLight(0xffd9a0, 0, 16, 0.42, 0.75, 1.1); es.add(foco, foco.target);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x5a3a22, opacity: 0.26 })); piso.rotation.x = -Math.PI / 2; piso.position.y = -0.45; piso.receiveShadow = true; es.add(piso);
  const lona = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f?.(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, mate = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const lineas = (g, s, max, f, x, y) => { const W = s.split(" "); let L; for (; ; f -= 2) { g.font = `800 ${f}px ${DISP}`; L = [""]; for (const w of W) { const n = (L.at(-1) + " " + w).trim(); if (g.measureText(n).width > max && L.at(-1)) L.push(w); else L[L.length - 1] = n; } if (f < 18 || (L.length < 3 && L.every((l) => g.measureText(l).width <= max))) break; } L.forEach((l, i) => g.fillText(l, x, y + (i - (L.length - 1) / 2) * f * 1.04 + f * 0.34)); };

  /* Los cubos: una sola malla. Cada uno lleva grabadas, muy suaves, sus propias líneas de código. */
  const rayas = lona(256, 1024, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 1024); let s = 11; const az = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let v = 0; v < 8; v++) for (let i = 0; i < 4; i++) { let x = 26 + Math.floor(az() * 3) * 22; const y = v * 128 + 30 + i * 20; for (let k = 0; k < 4 && x < 200; k++) { const w = 14 + az() * 52; g.fillStyle = `rgb(60 30 10/${(0.09 + az() * 0.07).toFixed(3)})`; g.beginPath(); g.roundRect(x, y, Math.min(w, 226 - x), 8, 4); g.fill(); x += w + 9; } } }); rayas.wrapT = THREE.RepeatWrapping;
  const conTorres = orden.map((t, i) => ({ t, i, u: uso[t.id] ?? [] })), nC = conTorres.reduce((a, x) => a + x.u.length, 0), blanco = new THREE.Color(1, 1, 1);
  const gC = new RoundedBoxGeometry(LADO, CUBO - 0.025, LADO, 3, 0.085), aFila = new THREE.InstancedBufferAttribute(new Float32Array(nC), 1), aLuz = new THREE.InstancedBufferAttribute(new Float32Array(nC), 1); aLuz.setUsage(THREE.DynamicDrawUsage); gC.setAttribute("aFila", aFila); gC.setAttribute("aLuz", aLuz);
  const mC = mate("#ffffff", { roughness: 0.4, map: rayas, clippingPlanes: suelo, clipShadows: true }); mC.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aFila, aLuz; varying float vLuz, vAlto;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2(uv.x, (uv.y + aFila) * .125); vLuz = aLuz;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlto = (instanceMatrix * vec4(position, 1.)).y;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLuz, vAlto;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= mix(.74, 1., smoothstep(-.05, .75, vAlto));").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLuz * .55;"); };
  const cubosM = new THREE.InstancedMesh(gC, mC, nC); cubosM.castShadow = cubosM.receiveShadow = true; cubosM.frustumCulled = false; es.add(cubosM);
  const gT = new RoundedBoxGeometry(LADO + 0.1, HT, LADO + 0.1, 4, 0.13), listas = conTorres.filter((x) => x.t.status !== "next"), proximas = conTorres.filter((x) => x.t.status === "next"), tapasM = new THREE.InstancedMesh(gT, mate("#ffffff", { roughness: 0.32, clippingPlanes: suelo, clipShadows: true }), listas.length), proxM = new THREE.InstancedMesh(gT, mate("#fffaf0", { transparent: true, opacity: 0.5, clippingPlanes: suelo }), Math.max(1, proximas.length));
  for (const m of [tapasM, proxM]) { m.receiveShadow = true; m.frustumCulled = false; es.add(m); } tapasM.castShadow = true;

  /* Los letreros de las tapas: icono arriba y nombre al frente, todos en una misma lámina. */
  const nT = conTorres.length, AW = 2048, AH = 1280, uvI = (i) => [((i % 10) * 200 + 4) / AW, 1 - (Math.floor(i / 10) * 200 + 196) / AH, 192 / AW, 192 / AH], uvN = (i) => [((i % 5) * 400) / AW, 1 - (600 + Math.floor(i / 5) * 136 + 136) / AH, 400 / AW, 136 / AH];
  const letreros = lona(AW, AH, (g) => conTorres.forEach(({ t }, i) => { const ic = d.iconos[t.id], [, , a] = ic.v.split(" ").map(Number), c = TAPA[t.category][1], x = (i % 10) * 200 + 28, y = Math.floor(i / 10) * 200 + 28; g.save(); g.translate(x, y); g.scale(144 / a, 144 / a); if (ic.d) { g.fillStyle = c; g.fill(new Path2D(ic.d), ic.e ? "evenodd" : "nonzero"); } else { g.strokeStyle = c; g.lineWidth = 2; g.lineCap = g.lineJoin = "round"; for (const m of ic.h.matchAll(/<(\w+)([^>]*)>/g)) { const at = Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((q) => [q[1], q[2]])); const p = new Path2D(); if (m[1] === "path") p.addPath(new Path2D(at.d)); else if (m[1] === "ellipse") p.ellipse(+at.cx, +at.cy, +at.rx, +at.ry, 0, 0, 7); else if (m[1] === "circle") p.arc(+at.cx, +at.cy, +at.r, 0, 7); else if (m[1] === "rect") p.roundRect(+at.x, +at.y, +at.width, +at.height, +(at.rx ?? 0)); g.stroke(p); } } g.restore(); g.fillStyle = c; lineas(g, t.name, 372, t.name.includes(" ") && t.name.length > 9 ? 54 : 66, (i % 5) * 400 + 14, 600 + Math.floor(i / 5) * 136 + 68); }));
  const plano = (t, o = {}) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, clippingPlanes: suelo, toneMapped: false, ...o });
  const gL = new THREE.PlaneGeometry(1, 1), aUv = new THREE.InstancedBufferAttribute(new Float32Array(nT * 8), 4); conTorres.forEach((_, i) => { aUv.setXYZW(i * 2, ...uvI(i)); aUv.setXYZW(i * 2 + 1, ...uvN(i)); }); gL.setAttribute("aUv", aUv);
  const mL = plano(letreros); mL.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aUv;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = aUv.xy + uv * aUv.zw;"); }; const letrM = new THREE.InstancedMesh(gL, mL, nT * 2); letrM.frustumCulled = false; letrM.renderOrder = 2; es.add(letrM);
  await respiro();

  /* Las torres: cinco por fila, las más altas al fondo. */
  const C = 5, F = Math.ceil(nT / C), DX = 2.0, DZ = 2.12; let k0 = 0; const tono = new THREE.Color();
  const torres = conTorres.map(({ t, i, u }) => {
    const f = Math.floor(i / C), g = new THREE.Group(); g.position.set(((i % C) - (C - 1) / 2) * DX, 0, (f - (F - 1) / 2) * DZ); es.add(g);
    const cubos = u.map((id, j0) => { /* el primero de la lista queda arriba */ const j = u.length - 1 - j0, k = P.findIndex((p) => p.id === id), n = k0++; aFila.setX(n, (n * 5 + j) % 8); cubosM.setColorAt(n, tono.set(COL[k % COL.length])); return { n, k, id, j, cae: 0, y: 0, s: { x: 0, v: 0 }, caja: new THREE.Box3() }; });
    const a = (t.status === "next" ? proximas : listas).findIndex((x) => x.t === t); if (t.status === "next") proxM.setColorAt(a, blanco); else tapasM.setColorAt(a, tono.set(TAPA[t.category][0]));
    const zona = new THREE.Mesh(new THREE.BoxGeometry(LADO + 0.3, 1, LADO + 0.3), new THREE.MeshBasicMaterial({ visible: false })); g.add(zona);
    return { t, g, i, a, cubos, zona, f, c: i % C, n: u.length, st: { x: u.length * CUBO, v: 0 }, en: { x: 0, v: 0 }, gi: { x: 0, v: 0 }, tapa: new THREE.Vector3(), lx: 0, lz: 0 };
  });
  const tab = tablero({ torres, tinte: (t) => TAPA[t.category][0], lado: LADO, mate }); es.add(tab); await respiro();
  const G = grua({ mate, quieto, lado: LADO + 0.1 }); es.add(G.g); await respiro();
  /* Buddy, de torre en torre; en la elegida se queda sobre la tapa mientras la grúa la levanta. */
  const B = new THREE.Mesh(buddy([["casco", "#efb43f"], ["mochila", "#4f86c6"]]), mate("#ffffff", { vertexColors: true })); B.castShadow = true; es.add(B); const bud = { de: null, a: torres[0], k: 1 };
  /* El cubo que espera: la grúa lo pasea hasta los lotes de lo próximo. */
  const pend = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.5, 1.1, 3, 0.08), mate("#d97757", { roughness: 0.4 })); pend.castShadow = true; es.add(pend);

  /* Los letreros de los cubos: el nombre del proyecto y, en el que se mira, una pantalla con su código. */
  let nombres = null; const mNombre = (k) => { nombres ??= P.map(() => null); return (nombres[k] ??= plano(lona(512, 192, (g) => { g.fillStyle = "#1c0f09"; lineas(g, P[k].title, 468, 62, 22, 96); }))); };
  const gN = new THREE.PlaneGeometry(LADO - 0.14, CUBO - 0.14), rot = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(gN); m.visible = false; m.renderOrder = 2; es.add(m); return m; });
  /* La proyección: al lado de la torre, el proyecto funcionando (su captura o su consola) o, si no hay, el código en grande. */
  const PW = 1024, PH = 636, AP = cel ? 3.0 : 3.7, HP = (AP * PH) / PW, pant = lona(PW, PH), marco = mate("#1d1a17", { roughness: 0.35 }), pantalla = new THREE.Mesh(new RoundedBoxGeometry(AP + 0.14, HP + 0.14, 0.12, 4, 0.06), marco), vidrio = new THREE.Mesh(new THREE.PlaneGeometry(AP, HP), new THREE.MeshBasicMaterial({ map: pant, toneMapped: false })), braz = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 10), mate("#f0b23c", { roughness: 0.4 })); vidrio.position.z = 0.0625; pantalla.add(vidrio); pantalla.castShadow = braz.castShadow = true; pantalla.visible = braz.visible = false; es.add(pantalla, braz); const pv = { x: 0, v: 0 }; let pinta = "", activa = null;
  function escribePantalla(e, k, clave) {
    const p = P[k], color = COL[k % COL.length], g = pant.image.getContext("2d"), que = p.image ? "imagen" : d.term[p.id] ? "terminal" : null;
    const cab = () => { g.fillStyle = color; g.fillRect(0, 0, PW, 60); g.fillStyle = "#1c0f09"; g.font = `800 34px ${DISP}`; let t = p.title; while (g.measureText(t).width > PW - 56) t = t.slice(0, -2) + "…"; g.fillText(t, 28, 42); pant.needsUpdate = true; sucia = true; pide(); };
    if (que) { const va = () => { if (pinta !== clave) return; g.save(); g.beginPath(); g.rect(0, 60, PW, PH - 60); g.clip(); g.translate(0, 60); g.scale(0.8, 0.8); dibuja(g, p, k, { k: que }, 1, d.term, null); const f = que === "imagen" && foto(`proyectos/${p.image}`); if (f?.ok) { const h = (1280 * f.im.height) / f.im.width; if (h < 700) { g.fillStyle = "rgb(16 14 12/.8)"; g.fillRect(0, 0, 1280, 720); g.drawImage(f.im, 0, (720 - h) / 2, 1280, h); } } g.restore(); cab(); }; /* la captura entera, sin recortarle los lados */ if (que === "imagen") foto(`proyectos/${p.image}`).lista.then(va); else va(); return; }
    g.fillStyle = "#141210"; g.fillRect(0, 0, PW, PH); const mx = Math.max(...e.c.map((l) => l.length)), f = clamp((PW - 70) / (Math.min(mx, 74) * 0.605), 20, 34), al = f * 1.5, caben = Math.floor((PH - 100) / al), ini = clamp((e.k[0] ?? e.n) - e.n - Math.floor(caben / 2), 0, Math.max(0, e.c.length - caben)); g.font = `500 ${f}px ${MONO}`; const w = g.measureText("m").width;
    e.c.slice(ini, ini + caben).forEach((l, i) => { const y = 60 + f * 1.5 + i * al; if (e.k.includes(e.n + ini + i)) { g.globalAlpha = 0.24; g.fillStyle = color; g.fillRect(0, y - f * 1.06, PW, al); g.globalAlpha = 1; } let x = 32; for (const [c, t] of trozos(l, e.l)) { g.fillStyle = TINTA[c]; g.fillText(t, x, y); x += t.length * w; if (x > PW) break; } }); cab();
  }

  let W = 1, H = 1, yaw = -0.36, yawM = -0.36, viva = false, visto = false, raf = 0, ant = 0, t0 = 0, enc = null, dist = 46, distM = 46, ult = 0, impar = 0, sucia = true; const mira = new THREE.Vector3(0.6, 3.1, 0), miraM = mira.clone(), ELE = 0.6; let suelta = 0, chico = false;
  function mide() { if (chico) return; const c = $("#maqueta"); W = c.clientWidth; H = c.clientHeight; if (!W || !H) return; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); encuadra(); if (quieto || !visto) { dist = distM; mira.copy(miraM); } sucia = true; pide(); }
  const cima = (x) => x.n * (CUBO + HUECO) + ALZA + HT;
  /** Acerca o aleja la cámara hasta que estos puntos llenen el lienzo, con aire alrededor. */
  const vc = new THREE.PerspectiveCamera(), pt = new THREE.Vector3(), der = new THREE.Vector3(), arr = new THREE.Vector3();
  function encaja(puntos, aire) {
    vc.fov = cam.fov; vc.aspect = cam.aspect; vc.updateProjectionMatrix(); const tg = Math.tan((cam.fov * Math.PI) / 360); let D = 40; miraM.set(0, 0, 0); for (const p of puntos) miraM.addScaledVector(pt.fromArray(p), 1 / puntos.length);
    for (let i = 0; i < 7; i++) { vc.position.set(miraM.x + Math.sin(yawM) * Math.cos(ELE) * D, miraM.y + Math.sin(ELE) * D, miraM.z + Math.cos(yawM) * Math.cos(ELE) * D); vc.lookAt(miraM); vc.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of puntos) { pt.fromArray(p).project(vc); x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); y0 = Math.min(y0, pt.y); y1 = Math.max(y1, pt.y); } der.setFromMatrixColumn(vc.matrixWorld, 0); arr.setFromMatrixColumn(vc.matrixWorld, 1); miraM.addScaledVector(der, ((x0 + x1) / 2) * tg * vc.aspect * D).addScaledVector(arr, ((y0 + y1) / 2) * tg * D); D *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) * aire; }
    distM = D;
  }
  const eje = new THREE.Vector3(0, 1, 0), ladoDe = (x) => (x.c < 3 ? 1 : -1), sitio = (x, l) => { const s = l * (LADO / 2 + 0.42 + AP / 2); return [x.g.position.x + Math.cos(yaw) * s + Math.sin(yaw) * 0.6, 0, x.g.position.z - Math.sin(yaw) * s + Math.cos(yaw) * 0.6]; };
  function encuadra() {
    const T = torres.find((x) => x.t === E.elegida), x0 = TABLA.x0 - 0.15, x1 = TABLA.x1 + 0.15, z0 = TABLA.z0, z1 = TABLA.z1 + 0.15, alta = orden.length ? torres[0].n * CUBO + HT + 0.9 : 5;
    if (T) { const { x, z } = T.g.position, h = T.n ? cima(T) + ESLINGA + 0.3 : 1.9, l = ladoDe(T), w = AP + 1.5, m = Math.cos(yawM), n = -Math.sin(yawM); encaja([[x - l * m, 0, z + 0.8 - l * n], [x - l * m, h, z - l * n], [x, h, z], ...(T.n ? [[x + l * m * w, HP * 0.5, z + l * n * w + 0.6], [x + l * m * w, HP + 0.9, z + l * n * w + 0.6]] : [[x + 1.2, 0, z + 0.8]])], T.n ? 1.04 : 2.5); }
    else encaja([[x0, -0.4, z1], [x1 - (cel ? 1.1 : 0), -0.4, z1], [x0, 0, z0], [x1 - (cel ? 0.9 : 0), 0, z0 + 1.5], [torres[0].g.position.x, alta, torres[0].g.position.z], [MASTIL[0], PLUMA + 1.35, MASTIL[1]]], cel ? 0.98 : 0.99);
  }
  /** Qué se ve en cada cubo: su nombre si la torre está abierta o si es del proyecto buscado. */
  function rotula() { let j = 0; const T = torres.find((x) => x.t === E.elegida); for (const x of torres) for (const c of x.cubos) { c.r = null; if ((x === T || (!E.elegida && E.lente === c.id)) && j < rot.length) { c.r = rot[j++]; c.r.material = mNombre(c.k); } } for (let i = 0; i < rot.length; i++) rot[i].visible = i < j; }
  function pon() {
    nota.classList.toggle("ya", !!E.elegida); encuadra(); const T = torres.find((x) => x.t === E.elegida), posa = T ?? (E.lente && torres.find((x) => x.cubos.some((c) => c.id === E.lente)));
    if (posa && posa !== bud.a) { bud.de = bud.a; bud.a = posa; bud.k = quieto ? 1 : 0; } if (E.elegida || E.lente) rotula(); else for (const m of rot) m.visible = false;
    const c = T?.cubos.find((q) => q.id === E.proyecto) ?? null, e = c && prueba(T.t.id, c.id); activa = e ? c : null; if (e) { const s = T.t.id + c.id; if (s !== pinta) { pinta = s; escribePantalla(e, c.k, s); pv.x = quieto ? 1 : Math.min(pv.x, 0.12); } } sucia = true; pide();
  }
  /** Cuánto sube cada torre: la elegida se abre; las demás bajan al suelo y dejan solo la tapa. */
  const altura = (x) => { const n = x.n * CUBO; if (E.elegida) { const T = torres.find((q) => q.t === E.elegida); return x === T ? n : x.c === T.c && x.f === T.f + 1 ? -HT - 0.2 : -0.08; } if (E.grupo) return x.t.category === E.grupo ? n : -0.08; if (E.lente) return x.cubos.some((c) => c.id === E.lente) ? n : -0.08; return n; };
  const o3 = new THREE.Object3D(), frente = new THREE.Vector3(), poneI = (m, i) => { o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); };

  /* La jornada de la grúa cuando nadie ha elegido nada: del acopio a los lotes de lo próximo, y de vuelta. */
  const lotes = torres.filter((x) => x.t.status === "next"), rondas = [[ACOPIO[0], 3.1, ACOPIO[1]], ...lotes.map((x) => [x.g.position.x, 2.7, x.g.position.z]), [-1, 5.9, 1.2]]; let ronda = 0, espera = 4.5, abierta = null;
  function cuadro(ms) {
    raf = 0; const quietud = !sucia && !abierta && ms - ult < (cel ? 30 : 11); if (quietud && viva && !quieto) { raf = requestAnimationFrame(cuadro); return; }
    const dt = Math.min(0.04, ant ? (ms - ant) / 1000 : 0.016); ant = ult = ms; t0 += dt; let mueve = false, forma = sucia; sucia = false;
    const va = (s, m, k, c) => { if (quieto) { if (s.x !== m) forma = true; s.x = m; s.v = 0; return; } if (Math.abs(s.x - m) < 0.0006 && Math.abs(s.v) < 0.004) { s.x = m; s.v = 0; return; } muelle(s, m, dt, k, c); mueve = forma = true; };
    const S = torres.find((x) => x.t === E.elegida), T = S?.n ? S : null, lote = S?.t.status === "next" ? S : null; if (abierta && abierta !== T) abierta = null;
    /* la grúa */
    if (T) { if (!abierta) { G.va(T.g.position.x, T.st.x + HT + ESLINGA, T.g.position.z); if (visto && (quieto || (G.falta() < 0.42 && Math.abs(T.st.v) < 0.4))) { abierta = T; mueve = true; } } espera = 1.4; }
    else if (lote) G.va(lote.g.position.x, 3.9, lote.g.position.z);
    else if (!quieto && visto) { espera -= dt; if (espera <= 0) { ronda = (ronda + 1) % rondas.length; espera = 4.2 + (ronda % 3) * 0.7; } G.va(...rondas[ronda]); } else G.va(...rondas[1 % rondas.length]);
    if (abierta) { const [ox, oz] = G.vaiven(); abierta.lx = clamp(ox, -0.5, 0.5) * 0.35 * abierta.gi.x; abierta.lz = clamp(oz, -0.5, 0.5) * 0.35 * abierta.gi.x; G.dest.y = abierta.tapa.y + HT / 2 + ESLINGA; }
    for (const x of torres) {
      const ab = x === abierta, listo = visto && t0 > 0.15 + x.f * 0.12 + x.c * 0.07; va(x.en, quieto || listo ? 1 : 0, 15, 7.8); va(x.st, altura(x) + (enc === x && x.t !== E.elegida ? 0.14 : 0), 120, 13); va(x.gi, ab ? 1 : 0, ab ? 30 : 90, ab ? 6.6 : 17); if (!ab) { x.lx *= 0.8; x.lz *= 0.8; }
      if (!forma) continue; const p = x.g.position, n = x.n, sube = Math.max(0, x.gi.x);
      x.cubos.forEach((c) => { const j = c.j, act = activa === c && ab; va(c.s, act ? 1 : !E.elegida && E.lente === c.id ? 0.62 : 0, 100, 12); const cae = Math.pow(Math.max(0, 1 - x.en.x), 1.35) * (5.5 + j * 1.5); c.y = x.st.x - (n - j) * CUBO + CUBO / 2 + sube * HUECO * (j + 0.5) + cae; c.z = p.z + Math.max(0, c.s.x) * 0.3; o3.position.set(p.x, c.y, c.z); o3.rotation.set(0, Math.sin(clamp(x.gi.x) * Math.PI) * (j % 2 ? 0.55 : -0.55) + cae * 0.05 * (j % 2 ? 1 : -1), 0); o3.scale.setScalar(x.en.x < 0.02 ? 0.0001 : 1); poneI(cubosM, c.n); aLuz.setX(c.n, Math.max(0, c.s.x) * 0.6); c.caja.min.set(p.x - LADO / 2, c.y - CUBO / 2, c.z - LADO / 2); c.caja.max.set(p.x + LADO / 2, c.y + CUBO / 2, c.z + LADO / 2); if (c.r?.visible) { c.r.position.set(p.x, c.y, c.z + LADO / 2 + 0.006); c.r.rotation.y = o3.rotation.y; if (Math.abs(o3.rotation.y) > 0.02) { c.r.position.x = p.x + Math.sin(o3.rotation.y) * (LADO / 2 + 0.006); c.r.position.z = c.z + Math.cos(o3.rotation.y) * (LADO / 2 + 0.006); } } });
      const ty = x.st.x + HT / 2 + sube * (HUECO * n + ALZA) + Math.pow(Math.max(0, 1 - x.en.x), 1.35) * (6.5 + n * 1.5); x.tapa.set(p.x + x.lx, ty, p.z + x.lz); o3.position.copy(x.tapa); o3.rotation.set(x.lz * 0.5, 0, -x.lx * 0.5); o3.scale.setScalar(x.en.x < 0.02 ? 0.0001 : 1); poneI(x.t.status === "next" ? proxM : tapasM, x.a);
      const q = o3.quaternion.clone(), pos = x.tapa, esc = x.en.x < 0.02 ? 0.0001 : 1; o3.rotateX(-Math.PI / 2); o3.position.copy(pos).add(frente.set(0, HT / 2 + 0.005, 0).applyQuaternion(q)); o3.scale.set(1.04 * esc, 1.04 * esc, 1); poneI(letrM, x.i * 2); o3.quaternion.copy(q); o3.position.copy(pos).add(frente.set(0, 0, (LADO + 0.1) / 2 + 0.005).applyQuaternion(q)); o3.scale.set(1.4 * esc, 0.476 * esc, 1); poneI(letrM, x.i * 2 + 1);
      x.zona.scale.y = Math.max(0.05, x.tapa.y + HT / 2); x.zona.position.y = x.zona.scale.y / 2;
    }
    if (forma) { for (const m of [cubosM, tapasM, proxM, letrM]) m.instanceMatrix.needsUpdate = true; aLuz.needsUpdate = true; }
    const cuelga = abierta && (abierta.gi.x > 0.02 || quieto) ? frente.set(abierta.tapa.x, abierta.tapa.y + HT / 2 + ESLINGA, abierta.tapa.z) : null; if (G.paso(dt, cuelga)) mueve = true;
    G.esl.visible = !!abierta || !T; pend.visible = !T; if (pend.visible) { pend.position.copy(G.pos); pend.position.y -= ESLINGA + 0.25; const [ox, oz] = G.vaiven(); pend.rotation.set(-oz * 0.3, 0, ox * 0.3); }
    /* Buddy */
    { if (bud.k < 1) { bud.k = Math.min(1, bud.k + dt * 1.5); mueve = true; } const e = bud.k * bud.k * (3 - 2 * bud.k), sit = (x) => [x.tapa.x, x.tapa.y + HT / 2, x.tapa.z], a = sit(bud.a), b = bud.de && bud.k < 1 ? sit(bud.de) : a, sal = Math.sin(Math.PI * bud.k) * (bud.k < 1 ? 2.4 : 0); B.position.set(b[0] + (a[0] - b[0]) * e, b[1] + (a[1] - b[1]) * e + sal, b[2] + (a[2] - b[2]) * e); const ap = bud.k < 1 ? 1 + 0.12 * Math.sin(Math.PI * bud.k) : 1 + (quieto ? 0 : 0.018 * Math.sin(t0 * 2.4)); B.rotation.set(0, yaw * 0.9 + (bud.k < 1 ? e * Math.PI * 2 : quieto ? 0 : Math.sin(t0 * 0.55) * 0.22), 0); const tam = PB * (abierta ? 1 : 1.18); B.scale.set(tam / Math.sqrt(ap), tam * ap, tam / Math.sqrt(ap)); }
    /* la proyección, con su brazo al cubo */
    { va(pv, activa && abierta && abierta.gi.x > 0.5 ? 1 : 0, 80, 11); const T2 = activa && torres.find((x) => x.cubos.includes(activa)), k = Math.max(0.001, pv.x); pantalla.visible = braz.visible = pv.x > 0.02 && !!T2; if (pantalla.visible) { const l = ladoDe(T2), [x, y, z] = sitio(T2, l), yy = clamp(activa.y, HP / 2 + 0.72, Math.max(HP / 2 + 0.72, cima(T2) - HP * 0.42)); arr.set(T2.g.position.x + Math.cos(yaw) * l * 0.74, activa.y, activa.z - Math.sin(yaw) * l * 0.74); pantalla.position.set(x, yy, z).lerp(arr, 1 - Math.min(1, k)); pantalla.scale.setScalar(k); pantalla.rotation.set(-0.1, yaw - l * 0.16, 0); der.copy(pantalla.position); braz.position.copy(arr).add(der).multiplyScalar(0.5); der.sub(arr); braz.scale.y = Math.max(0.001, der.length()); braz.quaternion.setFromUnitVectors(eje, der.normalize()); } }
    const luz = abierta ? 1 : 0; foco.intensity += (luz * 90 - foco.intensity) * (quieto ? 1 : 1 - Math.exp(-5 * dt)); sol.intensity += ((T ? 1.95 : 2.6) - sol.intensity) * (quieto ? 1 : 1 - Math.exp(-4 * dt)); if (T) { foco.position.set(T.g.position.x - 3.4, cima(T) + 4.2, T.g.position.z + 6.2); foco.target.position.set(T.g.position.x, cima(T) * 0.48, T.g.position.z); }
    const s = quieto ? 1 : 1 - Math.exp(-5.5 * dt); mira.lerp(miraM, s); dist += (distM - dist) * s; yaw += (yawM - yaw) * (quieto ? 1 : 1 - Math.exp(-9 * dt)); if (mira.distanceTo(miraM) > 0.004 || Math.abs(dist - distM) > 0.02 || Math.abs(yaw - yawM) > 0.001) mueve = true;
    cam.position.set(mira.x + Math.sin(yaw) * Math.cos(ELE) * dist, mira.y + Math.sin(ELE) * dist, mira.z + Math.cos(yaw) * Math.cos(ELE) * dist); cam.lookAt(mira);
    impar ^= 1; if (forma || impar) r.shadowMap.needsUpdate = true; r.render(es, cam); if (mueve) ult = 0; if (viva && (!quieto || mueve)) raf = requestAnimationFrame(cuadro); else ant = 0;
  }
  function pide() { if (!raf && viva) raf = requestAnimationFrame(cuadro); }

  /* tocar: una torre la abre; un cubo de la abierta enseña su prueba */
  const rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(), corte = new THREE.Vector3();
  const bajo = (e) => { const c = lienzo.getBoundingClientRect(); v2.set(((e.clientX - c.left) / c.width) * 2 - 1, 1 - ((e.clientY - c.top) / c.height) * 2); rayo.setFromCamera(v2, cam); const h = rayo.intersectObjects(torres.map((x) => x.zona), false)[0], x = h ? torres.find((q) => q.zona === h.object) : null; if (abierta) { if (pantalla.visible && rayo.intersectObject(pantalla, false)[0]) return { x: abierta, c: activa }; let m = null, dm = 1e9; for (const q of abierta.cubos) if (rayo.ray.intersectBox(q.caja, corte)) { const l = corte.distanceTo(rayo.ray.origin); if (l < dm) { dm = l; m = q; } } if (m) return { x: abierta, c: m }; } return { x, c: null }; };
  let a = null; lienzo.addEventListener("pointerdown", (e) => { a = { x: e.clientX, y: e.clientY, w: yawM, m: false }; if (e.pointerType === "mouse") lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener("pointermove", (e) => { if (a) { const dx = e.clientX - a.x; if (Math.abs(dx) > 7) a.m = true; if (a.m) { yawM = clamp(a.w - dx * 0.006, -0.95, 0.95); pide(); } } else if (e.pointerType === "mouse") { const q = bajo(e); lienzo.style.cursor = q.x ? "pointer" : "grab"; if (q.x !== enc) { enc = q.x; sucia = true; pide(); } } });
  lienzo.addEventListener("pointerup", (e) => { if (a && !a.m) { const q = bajo(e); if (q.c) elige(q.x.t.id, q.c.id); else if (q.x && q.x !== abierta) elige(q.x.t.id); else if (E.elegida && !q.x) elige(E.elegida.id); } a = null; }); lienzo.addEventListener("pointercancel", () => { a = null; }); lienzo.addEventListener("pointerleave", () => { if (enc) { enc = null; sucia = true; pide(); } });
  await r.compileAsync(es, cam).catch(() => {});
  new ResizeObserver(mide).observe($("#maqueta")); document.fonts?.ready.then(pide);
  new IntersectionObserver((q) => { const e = q.at(-1); viva = e.isIntersecting; if (e.intersectionRatio > 0.3 && !visto) { visto = true; t0 = 0; } clearTimeout(suelta); if (viva) { if (chico) { chico = false; mide(); } ant = 0; sucia = true; pide(); } else suelta = setTimeout(() => { chico = true; r.setSize(2, 2, false); }, 4000); }, { threshold: [0, 0.31] }).observe($("#maqueta"));
  if (E.elegida || E.lente || E.grupo) pon();
  return { pon, prueba: { torres, r, G, es, cam, get abierta() { return abierta; }, gira(y) { yaw = yawM = y; pide(); }, paso(ms) { visto = true; const v = viva; viva = false; cancelAnimationFrame(raf); raf = 0; for (let i = 0; i < ms / 16; i++) { ant = 1; ult = 0; sucia ||= i % 60 === 0; cuadro(17); } viva = v; pide(); } } };
}
