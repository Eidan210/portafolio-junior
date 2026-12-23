// La maqueta 3D del stack: las torres suben al llegar, la elegida se abre y Buddy salta hasta ella.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { vestido } from "./ropa.js";
import { $, clamp, muelle, quieto, esCelular } from "./util.js";
import { COL } from "./laminas.js";
import { TAPA } from "./torres.js";

const DISP = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", CUBO = 0.74, LADO = 1.4, HT = 0.66;

export function crearMaqueta({ d, E, orden, elige }) {
  const P = d.projects, uso = d.usos, cel = esCelular(), lienzo = $("#torres"), nota = $("#visorNota");
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, cel ? 2 : 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true; r.toneMapping = THREE.NoToneMapping;
  const es = new THREE.Scene(), cam = new THREE.PerspectiveCamera(19, 1, 1, 200), suelo = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.001)];
  es.add(new THREE.HemisphereLight(0xffffff, 0xd9b99a, 2.1)); const sol = new THREE.DirectionalLight(0xfff1dc, 2.5); sol.position.set(-7, 13, 7); sol.castShadow = true; sol.shadow.mapSize.set(cel ? 1024 : 2048, cel ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.03; sol.shadow.radius = 5; es.add(sol);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x5a3a22, opacity: 0.3 })); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; es.add(piso);
  const mapa = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mate = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, clippingPlanes: suelo, clipShadows: true, ...o }), gC = new RoundedBoxGeometry(LADO, CUBO - 0.03, LADO, 3, 0.09), gT = new RoundedBoxGeometry(LADO + 0.1, HT, LADO + 0.1, 3, 0.12);
  const mCubo = COL.map((c) => mate(c)), mTapa = Object.fromEntries(Object.entries(TAPA).map(([k, [c]]) => [k, mate(c, { roughness: 0.45 })])), mProx = mate("#fffaf0", { transparent: true, opacity: 0.45 });
  const lineas = (g, s, max, f, x, y, al) => { const W = s.split(" "); let L; for (; ; f -= 2) { g.font = `800 ${f}px ${DISP}`; L = [""]; for (const w of W) { const n = (L.at(-1) + " " + w).trim(); if (g.measureText(n).width > max && L.at(-1)) L.push(w); else L[L.length - 1] = n; } if (f < 18 || (L.length < 3 && L.every((l) => g.measureText(l).width <= max))) break; } L.forEach((l, i) => g.fillText(l, x, y + (i - (L.length - 1) / 2) * f * 1.04 + f * 0.34)); };
  const gN = new THREE.PlaneGeometry(LADO - 0.16, CUBO - 0.16), gF = new THREE.PlaneGeometry(LADO - 0.04, HT - 0.12), gL = new THREE.PlaneGeometry(1.05, 1.05), plano = (t, o = {}) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, clippingPlanes: suelo, toneMapped: false, ...o });
  let nombres = null; const mNombre = () => (nombres ??= P.map((p) => plano(mapa(512, 240, (g) => { g.fillStyle = "#1c0f09"; lineas(g, p.title, 470, 70, 20, 120); }))));
  const dibIcono = (g, t, x, y, s, c) => { const i = d.iconos[t.id], [, , a] = i.v.split(" ").map(Number); g.save(); g.translate(x, y); g.scale(s / a, s / a); if (i.d) { g.fillStyle = c; g.fill(new Path2D(i.d), i.e ? "evenodd" : "nonzero"); } else { g.strokeStyle = c; g.lineWidth = 1.8; g.lineCap = g.lineJoin = "round"; const caja = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${i.h}</svg>`, "image/svg+xml"); for (const e of caja.querySelectorAll("*")) { const n = (k) => +(e.getAttribute(k) ?? 0); let q = null; if (e.localName === "path") q = new Path2D(e.getAttribute("d")); else if (e.localName === "ellipse") { q = new Path2D(); q.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, 7); } else if (e.localName === "circle") { q = new Path2D(); q.arc(n("cx"), n("cy"), n("r"), 0, 7); } else if (e.localName === "rect") { q = new Path2D(); q.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx")); } else if (e.localName === "line") { q = new Path2D(); q.moveTo(n("x1"), n("y1")); q.lineTo(n("x2"), n("y2")); } if (q) g.stroke(q); } } g.restore(); };

  /* Las torres: cinco por fila, las más altas al fondo. */
  const C = 5, F = Math.ceil(orden.length / C), DX = 2.0, DZ = 2.15, torres = orden.map((t, i) => {
    const f = Math.floor(i / C), g = new THREE.Group(), u = uso[t.id] ?? [], tinta = TAPA[t.category][1]; g.position.set(((i % C) - (C - 1) / 2) * DX, 0, (f - (F - 1) / 2) * DZ); es.add(g);
    const cubos = u.map((id) => { const k = P.findIndex((p) => p.id === id), m = new THREE.Mesh(gC, mCubo[k % COL.length]); m.castShadow = m.receiveShadow = true; const n = new THREE.Mesh(gN); n.position.z = LADO / 2 + 0.004; n.visible = false; m.add(n); g.add(m); return { m, n, k, id, s: { x: -1, v: 0 } }; });
    const tapa = new THREE.Mesh(gT, t.status === "next" ? mProx : mTapa[t.category]); tapa.castShadow = t.status !== "next"; tapa.receiveShadow = true; g.add(tapa);
    const L = new THREE.Mesh(gL, plano(mapa(256, 256, (q) => dibIcono(q, t, 28, 28, 200, tinta)))); L.rotation.x = -Math.PI / 2; L.position.y = HT / 2 + 0.004; tapa.add(L); const N = new THREE.Mesh(gF, plano(mapa(512, 206, (q) => { q.fillStyle = tinta; lineas(q, t.name, 470, 92, 21, 103); }))); N.position.z = (LADO + 0.1) / 2 + 0.004; tapa.add(N);
    const zona = new THREE.Mesh(new THREE.BoxGeometry(LADO + 0.3, 1, LADO + 0.3), new THREE.MeshBasicMaterial({ visible: false })); zona.userData.t = t; g.add(zona);
    return { t, g, cubos, tapa, zona, f, c: i % C, st: { x: -1.2, v: 0 }, gi: { x: 0, v: 0 }, enc: 0 };
  });
  /* Buddy, de torre en torre. */
  const B = new THREE.Group(), gB = vestido([["casco", "#efb43f"], ["corbatin", "#4f86c6"]]); { const c = gB.getAttribute("aCol"), q = new THREE.Color(); for (let i = 0; i < c.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace); c.setXYZ(i, q.r, q.g, q.b); } gB.setAttribute("color", c); } const cuerpo = new THREE.Mesh(gB, mate("#ffffff", { vertexColors: true })); cuerpo.castShadow = true; B.add(cuerpo); B.scale.setScalar(0.72); es.add(B); const bud = { de: null, a: torres[0], k: 1, y0: 0 };

  let W = 1, H = 1, yaw = -0.36, yawM = -0.36, viva = false, visto = false, raf = 0, ant = 0, t0 = 0, enc = null, dist = 40; const mira = new THREE.Vector3(0, 1.4, 0), miraM = new THREE.Vector3(0, 1.4, 0); let distM = 40;
  const ELE = 0.6;
  let suelta = 0, chico = false;
  function mide() { if (chico) return; const c = $("#maqueta"); W = c.clientWidth; H = c.clientHeight; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); encuadra(); if (quieto || !visto) { dist = distM; mira.copy(miraM); } pide(); }
  function encuadra() {
    const tg = Math.tan((cam.fov * Math.PI) / 360), cabe = (w, h) => Math.max(h / 2 / tg, w / 2 / tg / cam.aspect), T = torres.find((x) => x.t === E.elegida);
    if (T) { const n = T.cubos.length, h = n * (CUBO + 0.2) + HT; miraM.set(T.g.position.x, h / 2 + 0.55, T.g.position.z); distM = cabe(cel ? 5 : 6.4, Math.max(4.6, h + 3.2)); }
    else { miraM.set(-0.2, 1.75, 0.1); distM = cabe(cel ? 13.5 : 13, cel ? 11 : 12.4); }
  }
  function pon() { nota.classList.toggle("ya", !!E.elegida); encuadra(); const T = torres.find((x) => x.t === E.elegida), posa = T ?? (E.lente && torres.find((x) => x.cubos.some((c) => c.id === E.lente))); if (posa && posa !== bud.a) { bud.de = bud.a; bud.a = posa; bud.k = quieto ? 1 : 0; } if (E.elegida || E.lente) mNombre(); for (const x of torres) for (const c of x.cubos) { if (nombres) c.n.material = nombres[c.k]; c.n.visible = !!nombres && (x === T || (E.lente === c.id)); } pide(); }
  /** Cuánto sube cada torre: E.elegida se abre; las demás bajan al suelo y dejan solo la tapa. */
  const altura = (x) => { const n = x.cubos.length * CUBO; if (E.elegida) return x.t === E.elegida ? n : -0.1; if (E.grupo) return x.t.category === E.grupo ? n : -0.1; if (E.lente) return x.cubos.some((c) => c.id === E.lente) ? n : -0.1; return n; };
  function cuadro(ms) {
    raf = 0; const dt = Math.min(0.04, ant ? (ms - ant) / 1000 : 0.016); ant = ms; t0 += dt; let mueve = false; const va = (s, m, k, c) => { if (quieto) { s.x = m; s.v = 0; return; } muelle(s, m, dt, k, c); if (Math.abs(s.x - m) > 0.002 || Math.abs(s.v) > 0.01) mueve = true; };
    for (const x of torres) {
      const abierta = x.t === E.elegida, listo = visto && t0 > (x.f * 0.09 + x.c * 0.06), m = listo ? altura(x) + (enc === x && !abierta ? 0.16 : 0) : -1.2 - x.cubos.length * 0.1; if (!listo && !quieto) mueve = true; va(x.st, quieto ? altura(x) : m, 120, 13); va(x.gi, abierta ? 1 : 0, 70, 12);
      x.cubos.forEach((c, i) => { const n = x.cubos.length, y = x.st.x - (n - i) * CUBO + CUBO / 2 + x.gi.x * 0.2 * (i + 0.5); c.m.position.y = y; const foco = E.lente === c.id; va(c.s, foco ? 1 : 0, 110, 11); c.m.position.z = Math.max(0, c.s.x) * 0.5; c.m.rotation.y = x.gi.x < 0.995 || x.gi.x > 1.005 ? Math.sin(clamp(x.gi.x, 0, 1) * Math.PI) * (i % 2 ? 0.7 : -0.7) : 0; });
      x.tapa.position.y = x.st.x + HT / 2 + x.gi.x * 0.2 * x.cubos.length; x.tapa.rotation.y = abierta ? (1 - x.gi.x) * -1.2 : 0; x.tapa.visible = x.tapa.position.y > -HT / 2; x.zona.scale.y = Math.max(0.05, x.tapa.position.y + HT / 2); x.zona.position.y = x.zona.scale.y / 2;
    }
    // Buddy
    { if (bud.k < 1) { bud.k = Math.min(1, bud.k + dt * 1.5); mueve = true; } const e = bud.k * bud.k * (3 - 2 * bud.k), sit = (x) => [x.g.position.x, x.tapa.position.y + HT / 2, x.g.position.z], a = sit(bud.a), b = bud.de && bud.k < 1 ? sit(bud.de) : a, sal = Math.sin(Math.PI * bud.k) * (bud.k < 1 ? 2.6 : 0); B.position.set(b[0] + (a[0] - b[0]) * e, b[1] + (a[1] - b[1]) * e + sal, b[2] + (a[2] - b[2]) * e); B.rotation.y = yaw * 0.9 + (bud.k < 1 ? e * Math.PI * 2 : 0); const ap = bud.k < 1 ? 1 + 0.12 * Math.sin(Math.PI * bud.k) : 1; B.scale.set(0.72 / Math.sqrt(ap), 0.72 * ap, 0.72 / Math.sqrt(ap)); B.visible = visto; }
    const s = quieto ? 1 : 1 - Math.exp(-5.5 * dt); mira.lerp(miraM, s); dist += (distM - dist) * s; yaw += (yawM - yaw) * (quieto ? 1 : 1 - Math.exp(-9 * dt)); if (mira.distanceTo(miraM) > 0.004 || Math.abs(dist - distM) > 0.02 || Math.abs(yaw - yawM) > 0.001) mueve = true;
    cam.position.set(mira.x + Math.sin(-yaw) * Math.cos(ELE) * dist * -1, mira.y + Math.sin(ELE) * dist, mira.z + Math.cos(yaw) * Math.cos(ELE) * dist); cam.lookAt(mira); r.render(es, cam); if (mueve && viva) raf = requestAnimationFrame(cuadro); else ant = 0;
  }
  function pide() { if (!raf && viva) raf = requestAnimationFrame(cuadro); }
  const rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(), bajo = (e) => { const c = lienzo.getBoundingClientRect(); v2.set(((e.clientX - c.left) / c.width) * 2 - 1, 1 - ((e.clientY - c.top) / c.height) * 2); rayo.setFromCamera(v2, cam); const h = rayo.intersectObjects(torres.map((x) => x.zona), false)[0]; return h ? torres.find((x) => x.zona === h.object) : null; };
  let a = null; lienzo.addEventListener("pointerdown", (e) => { a = { x: e.clientX, y: e.clientY, w: yawM, m: false }; if (e.pointerType === "mouse") lienzo.setPointerCapture(e.pointerId); }); lienzo.addEventListener("pointermove", (e) => { if (a) { const dx = e.clientX - a.x; if (Math.abs(dx) > 7) a.m = true; if (a.m) { yawM = clamp(a.w + dx * 0.006, -0.95, 0.95); pide(); } } else if (e.pointerType === "mouse") { const x = bajo(e); if (x !== enc) { enc = x; lienzo.style.cursor = x ? "pointer" : "grab"; pide(); } } });
  lienzo.addEventListener("pointerup", (e) => { if (a && !a.m) { const x = bajo(e); if (x) elige(x.t.id); else if (E.elegida) elige(E.elegida.id); } a = null; }); lienzo.addEventListener("pointercancel", () => { a = null; }); lienzo.addEventListener("pointerleave", () => { if (enc) { enc = null; pide(); } });
  new ResizeObserver(mide).observe($("#maqueta")); document.fonts?.ready.then(pide);
  new IntersectionObserver((q) => { const e = q.at(-1); viva = e.isIntersecting; if (e.intersectionRatio > 0.3 && !visto) { visto = true; t0 = 0; } clearTimeout(suelta); if (viva) { if (chico) { chico = false; mide(); } ant = 0; pide(); } else suelta = setTimeout(() => { chico = true; r.setSize(2, 2, false); }, 4000); }, { threshold: [0, 0.31] }).observe($("#maqueta"));
  return { pon, prueba: { torres, r, paso(ms) { visto = true; const v = viva; viva = false; for (let i = 0; i < ms / 16; i++) { ant = 1; cuadro(17); } viva = v; } } };
}
