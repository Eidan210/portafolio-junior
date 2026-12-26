// El plano de TalentoHub como datos: líneas y caras de cada edificio, sin WebGL. `plano3d.js` lo levanta en 3D; sin 3D se dibuja visto desde arriba.

/** Una pieza por servicio. `x`, `z` y `alto` dicen dónde va su rótulo. */
export const PIEZAS = [
  { id: "api-gateway", n: "Entrada", l: "Java", x: 0, z: 25, alto: 16.5 },
  { id: "auth-service", n: "Acceso", l: "Java", x: 25, z: 12, alto: 13 },
  { id: "employee-service", n: "Empleados", l: "Java", x: 25, z: -12, alto: 24 },
  { id: "leave-service", n: "Vacaciones", l: "Go", x: -25, z: 11, alto: 10 },
  { id: "payroll-service", n: "Nómina", l: "Go", x: -25, z: -13, alto: 14.5 },
  { id: "recruitment-service", n: "Selección", l: "Python", x: -8, z: -27, alto: 19 },
  { id: "reporting-service", n: "Reportes", l: "Python", x: 14.5, z: -28, alto: 23.6 },
];
export const ACCESO = 1, ENTORNO = 7, SUELO = 8; // índices de crecimiento: 0-6 las piezas, 7 árboles y tanques, 8 lo que nunca sube
export const CALLE = { ax: 14.5, az: 11.5, r: 6 };

/** Puntos de un rectángulo de esquinas redondas, en orden. */
export function aro(ax, az, r, n = 9) {
  const p = []; for (const [cx, cz, a0] of [[ax - r, az - r, 0], [-ax + r, az - r, 1], [-ax + r, -az + r, 2], [ax - r, -az + r, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return p;
}

export function trazar(simple = false) {
  const lin = [], car = []; // 11 números por línea: a, b, índice, arranque, grosor, opacidad, tipo
  let s = 41; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  /* tipo 1: solo en planta (se apaga cuando el edificio sube). */
  const L = (i, a, b, w = 1.5, o = 0.9, tipo = 0) => lin.push(a[0], a[1], a[2], b[0], b[1], b[2], i, Math.min(1, Math.hypot((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) / 48) * 0.72 + az() * 0.08, w, o, tipo);
  /* tono: 0 techo, 1 frente, 2 costado, 3 fondo. */
  const Q = (i, tono, a, b, c, d) => car.push([i, tono, a, b, c, d]);
  const poli = (i, pts, y, cierra, w, o, tipo) => { for (let k = 0; k < pts.length - (cierra ? 0 : 1); k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; L(i, [a[0], y, a[1]], [b[0], y, b[1]], w, o, tipo); } };
  const circulo = (i, x, z, r, y, n = 28, w = 1.4, o = 0.85, tipo = 0) => poli(i, Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * 6.2832) * r, z + Math.sin(k / n * 6.2832) * r]), y, true, w, o, tipo);
  const guiones = (i, a, b, paso, w, o) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / paso)); for (let k = 0; k < n; k++) { const u = k / n, v = (k + 0.55) / n; L(i, [a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u], [a[0] + (b[0] - a[0]) * v, 0, a[1] + (b[1] - a[1]) * v], w, o); } };

  /** Un volumen con sus aristas; los trazos se pasan un poco de la esquina, como a regla. */
  function bloque(i, x0, y0, z0, x1, y1, z1, { w = 1.7, o = 0.95, ex = 0.35, caras = true } = {}) {
    if (caras) { Q(i, 0, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); Q(i, 1, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); Q(i, 3, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); Q(i, 2, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); Q(i, 2, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); }
    for (const y of [y0, y1]) { const e = y === y1 || y0 === 0 ? ex : 0; for (const z of [z0, z1]) L(i, [x0 - e, y, z], [x1 + e, y, z], w, o); for (const x of [x0, x1]) L(i, [x, y, z0 - e], [x, y, z1 + e], w, o); }
    for (const x of [x0, x1]) for (const z of [z0, z1]) L(i, [x, y0, z], [x, y1 + ex, z], w, o);
  }
  /** Retícula de fachada sobre el plano z = f (o x = f). */
  function reja(i, eje, f, a0, a1, y0, y1, nx, ny, o = 0.5, w = 1) {
    const p = (a, y) => (eje === "z" ? [a, y, f] : [f, y, a]);
    for (let k = 0; k <= nx; k++) { const a = a0 + (a1 - a0) * k / nx; L(i, p(a, y0), p(a, y1), w, o); }
    for (let k = 0; k <= ny; k++) { const y = y0 + (y1 - y0) * k / ny; L(i, p(a0, y), p(a1, y), w, o); }
  }
  function ventanas(i, eje, f, a0, a1, y0, y1, nx, ny, o = 0.62) {
    const p = (a, y) => (eje === "z" ? [a, y, f] : [f, y, a]), da = (a1 - a0) / nx, dy = (y1 - y0) / ny;
    for (let k = 0; k < nx; k++) for (let j = 0; j < ny; j++) { const a = a0 + da * (k + 0.2), b = a0 + da * (k + 0.8), c = y0 + dy * (j + 0.22), d = y0 + dy * (j + 0.8); L(i, p(a, c), p(b, c), 1, o); L(i, p(b, c), p(b, d), 1, o); L(i, p(b, d), p(a, d), 1, o); L(i, p(a, d), p(a, c), 1, o); if (!simple) L(i, p((a + b) / 2, c), p((a + b) / 2, d), 1, o * 0.55); }
  }
  function cilindro(i, x, z, r, y0, y1, { n = 30, w = 1.6, o = 0.9, aros = 0 } = {}) {
    const p = (k, y, q = r) => [x + Math.cos(k / n * 6.2832) * q, y, z + Math.sin(k / n * 6.2832) * q];
    for (let k = 0; k < n; k++) { Q(i, Math.sin((k + 0.5) / n * 6.2832) > 0 ? (Math.cos((k + 0.5) / n * 6.2832) > 0.1 ? 1.35 : 1) : 2, p(k + 1, y0), p(k, y0), p(k, y1), p(k + 1, y1)); Q(i, 0, [x, y1, z], p(k + 1, y1), p(k, y1), p(k, y1)); }
    circulo(i, x, z, r, y0, n, w, o); circulo(i, x, z, r, y1, n, w, o); for (let a = 1; a <= aros; a++) circulo(i, x, z, r * 1.002, y0 + (y1 - y0) * a / (aros + 1), n, 1, o * 0.6);
  }

  /* ---- 0 · la entrada: dos torres, un puente y la avenida que pasa por debajo ---- */
  for (const m of [-1, 1]) { const x = m * 7; bloque(0, x - 2.2, 0, 22.8, x + 2.2, 15, 27.2); reja(0, "z", 27.22, x - 1.5, x + 1.5, 1.2, 10, 2, 9); reja(0, "x", x + 2.22, 23.5, 26.5, 1.2, 10, 2, 9); bloque(0, x - 2.7, 15, 22.3, x + 2.7, 15.7, 27.7, { ex: 0.2 }); }
  bloque(0, -4.8, 10.6, 23.6, 4.8, 14, 26.4, { ex: 0 }); reja(0, "z", 26.42, -4.4, 4.4, 11, 13.6, 11, 1, 0.55);
  for (const m of [-1, 1]) { L(0, [m * 4.4, 1.3, 27.6], [m * 0.3, 1.3 + 2.6, 27.6], 2.4, 1); bloque(0, m * 4.4 - 0.4, 0, 27.2, m * 4.4 + 0.4, 1.7, 28, { ex: 0 }); }

  /* ---- 1 · el acceso: lo dibuja `acceso()` con las mismas medidas del edificio de verdad ---- */
  const A = PIEZAS[ACCESO], ax = A.x, zz = A.z;
  { const b = (x0, y0, z0, x1, y1, z1, op) => bloque(1, ax + x0, y0, zz + z0, ax + x1, y1, zz + z1, op);
    b(-8, 0, -5, 8, 0.3, 5.2); b(-7.7, 3.9, -4.6, 7.7, 4.2, 4.7, { ex: 0 }); b(-7.7, 7.8, -4.6, 7.7, 8.1, 4.7, { ex: 0 });
    b(-7.6, 0.3, -4.5, 7.6, 7.8, -4.2, { ex: 0 }); b(-7.6, 0.3, -4.2, -7.3, 7.8, 4.5, { ex: 0 });
    for (const x of [-7.4, -2.5, 2.5, 7.4]) for (const z of [-4.4, 4.4]) L(1, [ax + x, 8.1, zz + z], [ax + x, 12.4, zz + z], 1.5, 0.9);
    for (const y of [12, 12.4]) { for (const z of [-4.6, 4.7]) L(1, [ax - 8.2, y, zz + z], [ax + 8.2, y, zz + z], 1.6, 0.95); for (const x of [-7.7, 7.7]) L(1, [ax + x, y, zz - 5], [ax + x, y, zz + 5.1], 1.6, 0.95); }
    for (let k = 0; k < 15; k++) L(1, [ax - 7.2 + k, 12.4, zz - 4.6], [ax - 7.2 + k, 12.4, zz + 4.7], 1, 0.4);
    reja(1, "z", zz - 4.4, ax - 7.3, ax + 7.3, 8.4, 11.8, 9, 2, 0.45); }

  /* ---- 2 · empleados: la torre de oficinas ---- */
  bloque(2, 17, 0, -19, 33, 3.4, -5); reja(2, "z", -4.98, 17.6, 32.4, 0.5, 3, 10, 1, 0.55);
  bloque(2, 19, 3.4, -17.5, 31, 20, -6.8, { ex: 0.25 }); ventanas(2, "z", -6.78, 19.4, 30.6, 4, 19.6, 7, 9); ventanas(2, "x", 18.98, -17.1, -7.2, 4, 19.6, 6, 9, 0.5); ventanas(2, "x", 31.02, -17.1, -7.2, 4, 19.6, 6, 9, 0.5);
  bloque(2, 21.5, 20, -15.5, 28.5, 23, -9); reja(2, "z", -8.98, 22, 28, 20.4, 22.6, 8, 1, 0.5); L(2, [25, 23, -12], [25, 27, -12], 1.6, 0.9);

  /* ---- 3 · vacaciones: terrazas, piscina, sombrillas y palmeras ---- */
  bloque(3, -33, 0, 5, -23, 3.4, 13); reja(3, "x", -22.98, 5.5, 12.5, 0.5, 3, 6, 1, 0.55); reja(3, "z", 13.02, -32.5, -23.5, 0.5, 3, 7, 1, 0.55); bloque(3, -33, 3.4, 5, -26, 6.6, 11, { ex: 0.25 }); reja(3, "x", -25.98, 5.5, 10.5, 3.9, 6.2, 5, 1, 0.55); reja(3, "z", 11.02, -32.5, -26.5, 3.9, 6.2, 5, 1, 0.55);
  poli(3, aro(4.3, 2.6, 2, 7).map(([x, z]) => [x - 17.8 - 0.2, z + 14.6]), 0.02, true, 1.6, 0.9); poli(3, aro(3.8, 2.1, 1.6, 7).map(([x, z]) => [x - 18, z + 14.6]), 0.02, true, 1, 0.5);
  for (const z of [13.6, 14.6, 15.6]) for (let k = 0; k < 5; k++) { const x = -20.6 + k * 1.1 + (z % 2) * 0.3; L(3, [x, 0.02, z], [x + 0.35, 0.02, z + 0.22], 1, 0.55); L(3, [x + 0.35, 0.02, z + 0.22], [x + 0.75, 0.02, z], 1, 0.55); }
  for (const [x, z] of [[-29, 16], [-25.4, 17], [-20, 9.4]]) { circulo(3, x, z, 1.3, 2.2, 10, 1.3, 0.85); for (let k = 0; k < 5; k++) L(3, [x, 2.9, z], [x + Math.cos(k * 1.2566) * 1.3, 2.2, z + Math.sin(k * 1.2566) * 1.3], 1.2, 0.8); L(3, [x, 0, z], [x, 2.9, z], 1.3, 0.9); }
  for (const [x, z, h] of [[-32, 15.5, 6.5], [-22, 18.5, 5.6], [-14.5, 10.6, 6]]) { L(3, [x, 0, z], [x + 0.5, h, z], 1.8, 0.95); for (let k = 0; k < 7; k++) { const a = k * 0.8976, c = Math.cos(a), d = Math.sin(a); L(3, [x + 0.5, h, z], [x + 0.5 + c * 1.2, h + 0.5, z + d * 1.2], 1.4, 0.85); L(3, [x + 0.5 + c * 1.2, h + 0.5, z + d * 1.2], [x + 0.5 + c * 2.2, h - 0.35, z + d * 2.2], 1.4, 0.85); } }

  /* ---- 4 · nómina: el banco de columnas ---- */
  for (let k = 0; k < 3; k++) bloque(4, -33.4 + k * 0.5, k * 0.45, -20, -16.6 - k * 0.5, (k + 1) * 0.45, -5 - k * 0.6, { ex: k ? 0 : 0.35, w: 1.4 });
  bloque(4, -31.4, 1.35, -19.4, -18.6, 9, -9.6, { ex: 0 }); reja(4, "x", -18.58, -18.8, -10.4, 2, 8.4, 5, 1, 0.5);
  for (let k = 0; k < 6; k++) cilindro(4, -31 + k * 2.4, -7.6, 0.62, 1.35, 8.6, { n: 12, w: 1.3 });
  bloque(4, -32.4, 8.6, -19.8, -17.6, 9.8, -6.4, { ex: 0.25 });
  { const y = 9.8, h = 13.4, x0 = -32.4, x1 = -17.6, xm = -25, z1 = -6.4, z0 = -19.8; Q(4, 1, [x0, y, z1], [x1, y, z1], [xm, h, z1], [xm, h, z1]); Q(4, 2, [x1, y, z1], [x1, y, z0], [xm, h, z0], [xm, h, z1]); Q(4, 0, [x0, y, z0], [x0, y, z1], [xm, h, z1], [xm, h, z0]);
    for (const z of [z0, z1]) { L(4, [x0 - 0.3, y - 0.07, z], [xm, h, z], 1.7, 0.95); L(4, [x1 + 0.3, y - 0.07, z], [xm, h, z], 1.7, 0.95); } L(4, [xm, h, z0 - 0.3], [xm, h, z1 + 0.3], 1.7, 0.95);
    const m = 11.15, n = 20; for (let k = 0; k < n; k++) L(4, [xm + Math.cos(k / n * 6.2832) * 0.95, m + Math.sin(k / n * 6.2832) * 0.95, z1 + 0.03], [xm + Math.cos((k + 1) / n * 6.2832) * 0.95, m + Math.sin((k + 1) / n * 6.2832) * 0.95, z1 + 0.03], 1.4, 0.9);
    const S = [[0.38, 0.42], [-0.05, 0.55], [-0.4, 0.32], [-0.3, 0.05], [0.3, -0.08], [0.4, -0.34], [0.05, -0.56], [-0.38, -0.42]]; for (let k = 0; k < S.length - 1; k++) L(4, [xm + S[k][0], m + S[k][1], z1 + 0.03], [xm + S[k + 1][0], m + S[k + 1][1], z1 + 0.03], 1.4, 0.9); L(4, [xm, m + 0.75, z1 + 0.03], [xm, m - 0.75, z1 + 0.03], 1.4, 0.9); }

  /* ---- 5 · selección: un embudo al revés, tres tambores cada vez más chicos ---- */
  cilindro(5, -8, -27, 6.6, 0, 6, { n: 40, aros: 2 }); cilindro(5, -8, -27, 4.8, 6, 11.5, { n: 34, aros: 2 }); cilindro(5, -8, -27, 3, 11.5, 16.5, { n: 26, aros: 2 });
  for (let k = 0; k < 40; k += 2) { const a = k / 40 * 6.2832; for (const [r, y0, y1] of [[6.62, 0, 4], [4.82, 6, 9.7], [3.02, 11.5, 14.9]]) L(5, [-8 + Math.cos(a) * r, y0, -27 + Math.sin(a) * r], [-8 + Math.cos(a) * r, y1, -27 + Math.sin(a) * r], 1, 0.5); }
  L(5, [-8, 16.5, -27], [-8, 20, -27], 1.6, 0.9); L(5, [-8, 20, -27], [-6.2, 19.4, -27], 1.5, 0.9); L(5, [-6.2, 19.4, -27], [-8, 18.8, -27], 1.5, 0.9);

  /* ---- 6 · reportes: un gráfico de barras que se habita ---- */
  [7, 11.5, 9.5, 16, 21.5].forEach((h, k) => { const x = 3.4 + k * 2.9; bloque(6, x, 0, -33, x + 2.5, h, -23, { ex: 0.2 }); reja(6, "z", -22.98, x + 0.3, x + 2.2, 0.8, h - 0.6, 2, Math.round(h / 1.5), 0.5); if (k === 4) reja(6, "x", x + 2.52, -32.5, -23.5, 0.8, h - 0.6, 6, 14, 0.45); });
  { const t = [7, 11.5, 9.5, 16, 21.5].map((h, k) => [4.65 + k * 2.9, h + 1.3, -23]); for (let k = 0; k < 4; k++) L(6, t[k], t[k + 1], 2.2, 1); for (const q of t) for (let k = 0; k < 8; k++) L(6, [q[0] + Math.cos(k * 0.7854) * 0.3, q[1] + Math.sin(k * 0.7854) * 0.3, q[2]], [q[0] + Math.cos((k + 1) * 0.7854) * 0.3, q[1] + Math.sin((k + 1) * 0.7854) * 0.3, q[2]], 1.6, 1); }

  /* ---- la base de datos de cada servicio, un tanque a su lado ---- */
  for (const [x, z] of [[14.6, -17.5], [-13.8, 18.6], [-14, -18.5], [-17.4, -30], [20.6, -30]]) cilindro(ENTORNO, x, z, 1.7, 0, 3.6, { n: 20, w: 1.4, aros: 2 });

  /* ---- el suelo: calles, lotes, cotas, norte y árboles ---- */
  const S = SUELO, { ax: ex, az: ez, r: er } = CALLE;
  poli(S, aro(ex + 1.5, ez + 1.5, er + 1.5), 0, true, 1.5, 0.85); poli(S, aro(ex - 1.5, ez - 1.5, er - 1.5), 0, true, 1.5, 0.85);
  { const c = aro(ex, ez, er, 7); for (let k = 0; k < c.length; k++) guiones(S, c[k], c[(k + 1) % c.length], 1.7, 1, 0.55); }
  for (const x of [-2.6, 2.6]) L(S, [x, 0, ez + 1.5], [x, 0, 62], 1.5, 0.85); guiones(S, [0, ez + 2], [0, 62], 1.9, 1, 0.55);
  for (const [a, b] of [[[ex + 1.5, 9], [17, 9]], [[ex + 1.5, -9], [17, -9]], [[-ex - 1.5, 8], [-23, 8]], [[-ex - 1.5, -9], [-17, -9]], [[-7, -ez - 1.5], [-7.4, -20.6]], [[7, -ez - 1.5], [7, -23]]]) for (const d of [-0.9, 0.9]) { const h = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]); L(S, [a[0] + (h ? 0 : d), 0, a[1] + (h ? d : 0)], [b[0] + (h ? 0 : d), 0, b[1] + (h ? d : 0)], 1.2, 0.65); }
  const lotes = [[15.5, 5, 35, 19.5], [13, -21.5, 35, -3.4], [-35.5, 3.4, -13, 20.6], [-35.5, -21.8, -12.2, -3.6], [-19.6, -35, -1, -19.6], [1.6, -35, 23, -21.4]];
  for (const [a, b, c, d] of lotes) for (const [p, q] of [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]]) { const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.4); for (let k = 0; k < n; k++) { const u = k / n, v = (k + 0.62) / n, m = (k + 0.8) / n, P = (t) => [p[0] + (q[0] - p[0]) * t, 0, p[1] + (q[1] - p[1]) * t]; L(S, P(u), P(v), 1, 0.45); L(S, P(m), P(m + 0.05 / n), 1, 0.45); } }
  /* Planta: tabiques y puertas que solo se leen desde arriba. */
  const tab = (i, l) => { for (const [a, b, c, d] of l) { L(i, [a, 0.01, b], [c, 0.01, d], 1.3, 0.8, 1); } }, puerta = (i, x, z, r, a0) => { let a = null; for (let k = 0; k <= 6; k++) { const t = a0 + k / 6 * Math.PI / 2, b = [x + Math.cos(t) * r, 0.01, z + Math.sin(t) * r]; if (a) L(i, a, b, 1, 0.6, 1); a = b; } L(i, [x, 0.01, z], a, 1.2, 0.8, 1); };
  tab(2, [[17, -12, 24, -12], [26, -12, 33, -12], [22, -19, 22, -12], [28, -19, 28, -12], [22, -5, 22, -10], [28, -5, 28, -9]]); puerta(2, 24, -12, 2, 0); puerta(2, 22, -10, 1.8, 0);
  tab(3, [[-28, 5, -28, 10], [-33, 9, -29.6, 9]]); puerta(3, -28, 10, 1.6, 0); tab(4, [[-25, -19.4, -25, -13], [-31.4, -13, -27, -13], [-23, -13, -18.6, -13]]); puerta(4, -27, -13, 1.9, 0); tab(6, []);
  for (let k = 0; k < 8; k++) L(1, [ax - 6.9 + k * 0.45, 0.01, zz - 4.2], [ax - 6.9 + k * 0.45, 0.01, zz - 2.2], 1, 0.6, 1); tab(1, [[ax + 2, zz - 4.2, ax + 2, zz - 0.6], [ax + 2, zz + 1.4, ax + 2, zz + 4.5]]); puerta(1, ax + 2, zz - 0.6, 1.9, 0);
  /* Cotas y marcas de corte. */
  const cota = (x0, z0, x1, z1) => { L(S, [x0, 0, z0], [x1, 0, z1], 1.2, 0.8); for (const [x, z] of [[x0, z0], [x1, z1]]) { L(S, [x - 0.6, 0, z + 0.6], [x + 0.6, 0, z - 0.6], 2, 1); L(S, [x, 0, z - (z0 === z1 ? 1 : 0)], [x + (z0 === z1 ? 0 : 1), 0, z + (z0 === z1 ? 1 : 0)], 1, 0.6); L(S, [x - (z0 === z1 ? 0 : 1), 0, z], [x, 0, z], 1, 0.6); } };
  cota(-35.5, -38.5, 35, -38.5); cota(39, -35, 39, 19.5); cota(17, 22.4, 33, 22.4);
  circulo(S, -26, 30, 3, 0, 32, 1.4, 0.85); circulo(S, -26, 30, 2.5, 0, 32, 1, 0.5); L(S, [-26, 0, 34.4], [-26, 0, 25], 1.4, 0.9); L(S, [-26, 0, 25], [-27.2, 0, 30], 1.6, 1); L(S, [-26, 0, 25], [-24.8, 0, 30], 1.6, 1); L(S, [-27.2, 0, 30], [-24.8, 0, 30], 1.6, 1);
  circulo(S, 0, 0, 4.4, 0, 40, 1.4, 0.8); circulo(S, 0, 0, 3.6, 0, 36, 1, 0.5); for (let k = 0; k < 12; k++) { const a = k * 0.5236; L(S, [Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6], [Math.cos(a) * 4.4, 0, Math.sin(a) * 4.4], 1, 0.6); }
  /* Árboles: su símbolo en planta y, al subir, una copa de tres aros. */
  const libre = (x, z) => !lotes.some(([a, b, c, d]) => x > a - 1.6 && x < c + 1.6 && z > b - 1.6 && z < d + 1.6) && !(Math.abs(x) < ex + 3 && Math.abs(z) < ez + 3 && !(Math.abs(x) < ex - 3.4 && Math.abs(z) < ez - 3.4 && Math.hypot(x, z) > 6)) && !(Math.abs(x) < 11 && z > ez) && Math.hypot(x + 26, z - 30) > 6 && !(x > 15 && z > 19 && z < 25) && z > -36.5 && x < 37.5 && ![[4, 31, 21, 35], [16, 19, 34, 24], [15, -4, 33, 0], [-36, 20, -18, 24.4], [-36, -4.4, -18, -0.6]].some(([a, b, c, d]) => x > a - 1.4 && x < c + 1.4 && z > b - 1.4 && z < d + 1.4) && !(Math.abs(x) < 9 && z > 5.4 && z < 9.6);
  const arboles = []; for (let k = 0; k < 900 && arboles.length < (simple ? 34 : 60); k++) { const x = -44 + az() * 88, z = -36 + az() * 78; if (libre(x, z) && !arboles.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3)) arboles.push([x, z, 0.9 + az() * 0.6]); }
  for (const [x, z, r] of arboles) { circulo(S, x, z, r, 0, 12, 1.1, 0.6); for (let k = 0; k < 6; k++) L(S, [x, 0, z], [x + Math.cos(k * 1.0472) * r * 0.75, 0, z + Math.sin(k * 1.0472) * r * 0.75], 0.9, 0.4); const h = r * 1.7; L(ENTORNO, [x, 0, z], [x, h + r * 1.3, z], 1.2, 0.75); for (const [q, y] of [[0.72, 0.35], [1, 0.95], [0.6, 1.75]]) circulo(ENTORNO, x, z, r * q, h * 0.55 + r * y, 10, 1.1, 0.7); }
  return { lin: new Float32Array(lin), car, arboles };
}

/** Sin 3D: el plano visto desde arriba, en un lienzo normal, con el edificio que ya funciona relleno. */
export function plantaPlana(cv) {
  const { lin } = trazar(true), g = cv.getContext("2d"), pinta = () => {
    const d = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight, cel = W < 760; cv.width = W * d; cv.height = H * d; g.scale(d, d); g.fillStyle = "#1546bd"; g.fillRect(0, 0, W, H);
    const e = cel ? Math.min(W / 82, H * 0.5 / 80) : Math.min(W * 0.56 / 82, H / 88), cx = cel ? W / 2 : W * 0.69, cy = cel ? H * 0.68 : H / 2;
    g.strokeStyle = "rgba(255,255,255,.09)"; g.beginPath(); for (let x = cx % (e * 4); x < W; x += e * 4) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = cy % (e * 4); y < H; y += e * 4) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    const A = PIEZAS[ACCESO]; g.fillStyle = "#e58562"; g.fillRect(cx + (A.x - 8) * e, cy + (A.z - 5) * e, 16 * e, 10.2 * e);
    for (let k = 0; k < lin.length; k += 11) { if (lin[k + 6] === ENTORNO && lin[k + 1]) continue; g.strokeStyle = `rgba(255,255,255,${lin[k + 9] * 0.8})`; g.lineWidth = lin[k + 8] * 0.7; g.beginPath(); g.moveTo(cx + lin[k] * e, cy + lin[k + 2] * e); g.lineTo(cx + lin[k + 3] * e, cy + lin[k + 5] * e); g.stroke(); }
  }; pinta(); new ResizeObserver(pinta).observe(cv);
}
