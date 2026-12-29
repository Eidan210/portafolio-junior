// La obra de la maqueta: el tablero con sus lotes, la grúa que abre las torres, su operador y lo que hay alrededor.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { vestido } from "./ropa.js";
import { muelle } from "./util.js";

const q = new THREE.Color();
/** Una pieza con su color en los vértices, para unirlas todas en una sola malla. */
const pieza = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.getAttribute("position").count, a = new Float32Array(n * 3); q.set(c); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
const caja = (w, h, d, x, y, z, c, r = 0) => pieza((r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z), c);
/** Una barra entre dos puntos. */
const barra = (a, b, g, c) => { const A = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(A), L = v.length(); return pieza(new THREE.BoxGeometry(g, L, g).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())).translate(...a), c); };
/** Buddy vestido, con los colores listos para un material con luz. */
export function buddy(ropa) { const g = vestido(ropa), c = g.getAttribute("aCol"); for (let i = 0; i < c.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace); c.setXYZ(i, q.r, q.g, q.b); } g.setAttribute("color", c); g.deleteAttribute("aCol"); g.deleteAttribute("aT"); return g; }

const AM = "#f0b23c", AM2 = "#d9962a", GRIS = "#8d8a86", OSC = "#2b2723", CREMA = "#f6ecda", MADERA = "#b98656";
export const TABLA = { x0: -5.25, x1: 7.15, z0: -5.45, z1: 5.45 }, MASTIL = [6.05, 0.1], PLUMA = 7.95, ESLINGA = 1.12, ACOPIO = [5.9, 4.1];

/** El tablero: una base de madera y, encima, el plano con un lote por torre. */
export function tablero({ torres, tinte, lado, mate }) {
  const { x0, x1, z0, z1 } = TABLA, w = x1 - x0, h = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = new THREE.Group(), K = 150, c = document.createElement("canvas"); c.width = Math.round(w * K); c.height = Math.round(h * K);
  const d = c.getContext("2d"), X = (x) => (x - x0) * K, Z = (z) => (z - z0) * K, rr = (x, z, a, b, r) => { d.beginPath(); d.roundRect(X(x - a / 2), Z(z - b / 2), a * K, b * K, r * K); };
  const f = d.createLinearGradient(0, 0, c.width, c.height); f.addColorStop(0, "#fbf4e6"); f.addColorStop(1, "#f1e4cd"); d.fillStyle = f; d.fillRect(0, 0, c.width, c.height);
  d.lineWidth = 1.5; for (let i = 0; i <= w * 2; i++) { d.strokeStyle = i % 4 ? "rgb(140 96 60/.08)" : "rgb(140 96 60/.17)"; d.beginPath(); d.moveTo(i * K / 2, 0); d.lineTo(i * K / 2, c.height); d.stroke(); } for (let i = 0; i <= h * 2; i++) { d.strokeStyle = i % 4 ? "rgb(140 96 60/.08)" : "rgb(140 96 60/.17)"; d.beginPath(); d.moveTo(0, i * K / 2); d.lineTo(c.width, i * K / 2); d.stroke(); }
  for (const t of torres) { const { x, z } = t.g.position, L = lado + 0.34, prox = t.t.status === "next"; d.save(); if (!prox) { d.shadowColor = "rgb(74 40 18/.55)"; d.shadowBlur = 0.42 * K; d.fillStyle = "#caa583"; rr(x, z, lado, lado, 0.1); d.fill(); d.fill(); d.shadowBlur = 0; } d.globalAlpha = prox ? 0.5 : 0.34; d.fillStyle = tinte(t.t); rr(x, z, L, L, 0.16); d.fill(); d.globalAlpha = 1; d.lineWidth = 0.035 * K; d.strokeStyle = prox ? "rgb(160 92 52/.75)" : "rgb(120 78 46/.42)"; if (prox) d.setLineDash([0.16 * K, 0.11 * K]); rr(x, z, L, L, 0.16); d.stroke(); d.restore(); }
  /* la losa de la grúa, con su franja de obra */
  { const [mx, mz] = MASTIL, s = 1.86; d.save(); rr(mx, mz, s, s, 0.14); d.clip(); d.fillStyle = "#e7c35b"; d.fillRect(X(mx - 1), Z(mz - 1), 2 * K, 2 * K); d.strokeStyle = "#2b2723"; d.lineWidth = 0.13 * K; for (let i = -14; i < 14; i++) { d.beginPath(); d.moveTo(X(mx + i * 0.31 - 1), Z(mz - 1)); d.lineTo(X(mx + i * 0.31 + 1), Z(mz + 1)); d.stroke(); } d.restore(); d.fillStyle = "#d6c9b4"; rr(mx, mz, s - 0.34, s - 0.34, 0.08); d.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const base = new THREE.Mesh(new RoundedBoxGeometry(w + 0.3, 0.42, h + 0.3, 4, 0.13), mate(MADERA, { roughness: 0.55 })); base.position.set(cx, -0.235, cz); base.castShadow = base.receiveShadow = true;
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, envMapIntensity: 0.5 })); cara.rotation.x = -Math.PI / 2; cara.position.set(cx, 0, cz); cara.receiveShadow = true; g.add(base, cara);
  /* lo de alrededor: árboles, conos y el acopio de cubos */
  const P = []; const arbol = (x, z, s, v) => P.push(pieza(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.34 * s, 7).translate(x, 0.17 * s, z), "#8a5a38"), ...[[0.34, 0.52], [0.27, 0.8], [0.18, 1.05]].map(([r, y], i) => pieza(new THREE.IcosahedronGeometry(r * s, 2).scale(1, 0.86, 1).translate(x, y * s, z), ["#7f9a5b", "#8faa68", "#a3bb78"][(i + v) % 3])));
  [[-4.95, -5.1, 1, 0], [3.05, 4.75, 1.05, 1], [2.2, 5.02, 0.75, 2], [6.75, -5.02, 1.15, 1], [5.85, -4.7, 0.85, 0], [6.72, -3.7, 0.9, 2], [5.7, -3.2, 0.7, 1], [6.8, -2.35, 0.75, 0], [6.85, 2.3, 0.75, 2]].forEach((a) => arbol(...a));
  const cono = (x, z) => P.push(caja(0.24, 0.035, 0.24, x, 0.02, z, OSC), pieza(new THREE.CylinderGeometry(0.028, 0.095, 0.3, 12).translate(x, 0.18, z), "#e0693c"), pieza(new THREE.CylinderGeometry(0.052, 0.07, 0.075, 12).translate(x, 0.2, z), CREMA)); [[4.95, 1.3], [5.0, -1.15], [6.95, 1.35], [4.98, 5.1], [6.9, 3.2]].forEach((a) => cono(...a));
  const [ax, az] = ACOPIO; for (const k of [-0.5, 0, 0.5]) P.push(caja(1.5, 0.09, 0.16, ax, 0.05, az + k, "#a9784c", 0.02)); for (let k = -3; k <= 3; k++) P.push(caja(0.17, 0.05, 1.3, ax + k * 0.21, 0.12, az, "#c1905f", 0.015));
  for (const [x, y, z, a, k] of [[-0.36, 0.33, -0.3, 0.05, "#6a9bcc"], [0.36, 0.33, -0.28, -0.1, "#a9bd8b"], [-0.33, 0.33, 0.34, -0.04, "#e0b05f"], [0.05, 0.71, -0.24, 0.3, "#d97757"]]) P.push(pieza(new RoundedBoxGeometry(0.58, 0.37, 0.52, 2, 0.05).rotateY(a).translate(ax + x, y, az + z), k));
  const m = new THREE.Mesh(mergeGeometries(P), mate("#ffffff", { vertexColors: true, roughness: 0.75 })); m.castShadow = m.receiveShadow = true; g.add(m);
  return g;
}

/** La grúa. `va(x, y, z)` le da un destino al gancho; `paso(dt)` la mueve con peso y deja el gancho donde el cable lo lleve. */
export function grua({ mate, quieto, lado }) {
  const g = new THREE.Group(), giro = new THREE.Group(), carro = new THREE.Group(), [mx, mz] = MASTIL, a = 0.3, M = [];
  M.push(caja(1.05, 0.2, 1.05, 0, 0.1, 0, "#b9b0a3", 0.05)); for (const [x, z] of [[-a, -a], [a, -a], [a, a], [-a, a]]) M.push(caja(0.085, PLUMA - 0.5, 0.085, x, (PLUMA - 0.5) / 2 + 0.2, z, AM));
  const s = 0.72, N = Math.round((PLUMA - 0.55) / s); for (let i = 0; i < N; i++) { const y = 0.25 + i * s; for (const [p, r] of [[[-a, -a], [a, -a]], [[a, -a], [a, a]], [[a, a], [-a, a]], [[-a, a], [-a, -a]]]) { M.push(barra([p[0], y, p[1]], [r[0], y + s, r[1]], 0.042, AM2), barra([p[0], y + s, p[1]], [r[0], y + s, r[1]], 0.042, AM)); } }
  const mastil = new THREE.Mesh(mergeGeometries(M), mate("#ffffff", { vertexColors: true, roughness: 0.42 })); mastil.castShadow = mastil.receiveShadow = true;
  /* lo que gira: pluma, contrapluma, torreta y cabina. La pluma mira a +x */
  const J = [], L = 11.9, y = 0.1, b = 0.22, H = 0.5, T = Math.round(L / 0.62);
  J.push(pieza(new THREE.CylinderGeometry(0.46, 0.5, 0.24, 28).translate(0, -0.22, 0), GRIS), caja(0.7, 0.16, 0.7, 0, -0.06, 0, AM, 0.03)); for (const z of [-b, b]) J.push(barra([-3.1, y, z], [L, y, z], 0.07, AM)); J.push(barra([0.4, y + H, 0], [L - 0.5, y + H, 0], 0.062, AM)); for (let i = 0; i < T; i++) { const x = 0.4 + i * 0.6, x2 = x + 0.3; if (x2 > L - 0.3) break; for (const z of [-b, b]) J.push(barra([x, y, z], [x2, y + H, 0], 0.034, AM2), barra([x2, y + H, 0], [x + 0.6, y, z], 0.034, AM2)); J.push(barra([x, y, -b], [x, y, b], 0.034, AM2)); }
  J.push(barra([-0.24, 0, -0.22], [0, 1.25, 0], 0.075, AM), barra([-0.24, 0, 0.22], [0, 1.25, 0], 0.075, AM), barra([0.3, 0, -0.22], [0, 1.25, 0], 0.075, AM), barra([0.3, 0, 0.22], [0, 1.25, 0], 0.075, AM), barra([0, 1.22, 0], [7.4, y + H, 0], 0.026, OSC), barra([0, 1.22, 0], [3.6, y + H, 0], 0.026, OSC), barra([0, 1.22, 0], [-2.8, y, 0], 0.026, OSC));
  for (let i = 0; i < 4; i++) J.push(caja(0.3, 0.78, 0.6, -2.95 + i * 0.33, -0.2, 0, i % 2 ? "#a49a8c" : "#b5ab9c", 0.04)); J.push(caja(3, 0.04, 0.5, -1.6, 0.13, 0, "#c79a4a"), pieza(new THREE.SphereGeometry(0.075, 12, 9).translate(0, 1.33, 0), "#e8504a"));
  /* la cabina, abierta por delante para ver a quien la maneja */
  const cz = 0.98, cy = -0.52; J.push(caja(1.12, 0.09, 1.0, 0.42, cy - 0.06, cz, OSC, 0.03), caja(1.12, 0.09, 1.0, 0.42, cy + 1.13, cz, AM, 0.03), caja(0.08, 1.14, 1.0, -0.1, cy + 0.53, cz, AM, 0.02), caja(1.12, 0.36, 0.06, 0.42, cy + 0.14, cz - 0.48, AM, 0.02), caja(1.12, 0.36, 0.06, 0.42, cy + 0.14, cz + 0.48, AM, 0.02), caja(0.06, 0.3, 1.0, 0.95, cy + 0.11, cz, AM, 0.02)); for (const z of [cz - 0.47, cz + 0.47]) J.push(caja(0.06, 1.14, 0.06, 0.95, cy + 0.53, z, AM));
  const pluma = new THREE.Mesh(mergeGeometries(J), mastil.material); pluma.castShadow = true; giro.position.y = PLUMA; giro.add(pluma);
  const mB = mate("#ffffff", { vertexColors: true }), op = new THREE.Mesh(buddy([["casco", "#efe6d6"], ["audifonos", "#4f86c6"]]), mB); op.scale.setScalar(0.5); op.position.set(0.45, cy, cz); op.rotation.y = Math.PI / 2 - 0.25; op.castShadow = true; giro.add(op);
  carro.add(new THREE.Mesh(mergeGeometries([caja(0.5, 0.12, 0.6, 0, -0.02, 0, OSC, 0.03), ...[-0.16, 0.16].flatMap((x) => [-0.25, 0.25].map((z) => pieza(new THREE.CylinderGeometry(0.065, 0.065, 0.07, 12).rotateX(Math.PI / 2).translate(x, 0.07, z), GRIS)))]), mastil.material)); giro.add(carro);
  /* cable, gancho y las cuatro eslingas que bajan a las esquinas de la tapa */
  const mC = mate(OSC, { roughness: 0.5 }), cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6).translate(0, -0.5, 0), mC, 2), gancho = new THREE.Mesh(mergeGeometries([caja(0.2, 0.26, 0.15, 0, 0.13, 0, "#d64c3f", 0.03), pieza(new THREE.CylinderGeometry(0.07, 0.07, 0.17, 14).rotateX(Math.PI / 2).translate(0, 0.2, 0), OSC), pieza(new THREE.TorusGeometry(0.075, 0.024, 8, 18, 4.6).rotateZ(-2.2).translate(0, -0.06, 0), GRIS)]), mastil.material), k = lado / 2 - 0.14, esl = new THREE.Mesh(mergeGeometries([[-k, -k], [k, -k], [k, k], [-k, k]].flatMap(([x, z]) => [barra([0, -0.12, 0], [x, -ESLINGA, z], 0.024, OSC), pieza(new THREE.TorusGeometry(0.05, 0.017, 6, 12).translate(x, -ESLINGA + 0.03, z), GRIS)])), mastil.material);
  cable.frustumCulled = false; for (const m of [gancho, esl, cable]) m.castShadow = true; g.add(mastil, giro); g.position.set(mx, 0, mz); const suelto = new THREE.Group(); suelto.add(cable, gancho, esl); g.add(suelto);
  const A = { x: 2.7, v: 0 }, R = { x: 6, v: 0 }, Y = { x: 5.2, v: 0 }, hx = { x: 0, v: 0 }, hz = { x: 0, v: 0 }, dest = { a: 2.7, r: 6, y: 5.2 }, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), arr = new THREE.Vector3(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, -1, 0), S = new THREE.Vector3(1, 1, 1); let nace = true;
  const api = {
    g, gancho, esl, op, dest, pos: new THREE.Vector3(),
    va(x, yy, z) { const dx = x - mx, dz = z - mz; let an = Math.atan2(-dz, dx); if (an < 0) an += Math.PI * 2; dest.a = an; dest.r = Math.max(1.4, Math.hypot(dx, dz)); dest.y = yy; },
    /** Cuánto le falta al gancho para estar sobre su destino. */
    falta: () => Math.abs(A.x - dest.a) * dest.r + Math.abs(R.x - dest.r) + Math.abs(Y.x - dest.y) * 0.6,
    /** `fijo` es un punto que manda sobre el gancho: la tapa que ya lleva colgada. */
    paso(dt, fijo) {
      if (quieto) { A.x = dest.a; R.x = dest.r; Y.x = dest.y; } else { muelle(A, dest.a, dt, 17, 7.2); muelle(R, dest.r, dt, 22, 9); muelle(Y, dest.y, dt, 40, 11.5); }
      const cx = Math.cos(A.x) * R.x, czz = -Math.sin(A.x) * R.x; if (nace || quieto) { hx.x = cx; hz.x = czz; nace = false; } else { muelle(hx, cx, dt, 34, 4.2); muelle(hz, czz, dt, 34, 4.2); }
      giro.rotation.y = A.x; carro.position.x = R.x; if (fijo) { gancho.position.set(fijo.x - mx, fijo.y, fijo.z - mz); Y.x = fijo.y; Y.v = 0; } else gancho.position.set(hx.x, Y.x, hz.x);
      esl.position.copy(gancho.position); api.pos.set(gancho.position.x + mx, gancho.position.y, gancho.position.z + mz);
      for (let i = 0; i < 2; i++) { const o = i ? 0.055 : -0.055; arr.set(cx + o, PLUMA - 0.06, czz); v.set(gancho.position.x + o, gancho.position.y + 0.24, gancho.position.z).sub(arr); const L = v.length(); Q.setFromUnitVectors(up, v.normalize()); S.set(1, L, 1); m4.compose(arr, Q, S); cable.setMatrixAt(i, m4); } cable.instanceMatrix.needsUpdate = true;
      op.rotation.z = -A.v * 0.09; op.position.y = cy + Math.abs(A.v) * 0.025; return Math.abs(A.v) + Math.abs(R.v) + Math.abs(Y.v) + Math.abs(hx.v) + Math.abs(hz.v) > 0.02;
    },
    /** Hacia dónde se ha corrido el gancho respecto al carro: de ahí sale la inclinación de lo que cuelga. */
    vaiven: () => [hx.x - Math.cos(A.x) * R.x, hz.x + Math.sin(A.x) * R.x],
  };
  return api;
}
