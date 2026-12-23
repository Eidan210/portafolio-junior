// Cómo camina, por dónde y cómo entra cada Buddy. Ninguno se mueve igual: el andar cuenta algo de su proyecto.
// vel: unidades por segundo · x: dónde se para en cada lámina · entra: cómo llega · mira: cuánto gira hacia donde va
// pose(q, fase, m, t): rellena la postura. `fase` crece con lo caminado y `m` va de 0 (quieto) a 1 (en marcha).
const { sin, abs, floor, PI, max } = Math;
const pico = (v) => max(0, v), onda = (v) => (sin(v) > 0 ? 1 : -1);
const base = { vel: 2.6, mira: 0.75, entra: "lado", desde: -1, x: [0, -2.2, 2.4, -1.6, 0.4, 2.6], pose() {} };
const A = (o) => ({ ...base, ...o });

export const ANDAR = {
  // El estreno: despacio, sin prisa, dueño del escenario.
  campuscontrol: A({ nombre: "sereno", vel: 2.3, pose(q, f, m) { q.p = sin(f * 3) * 0.42 * m; q.y = abs(sin(f * 3)) * 0.035 * m; q.rz = sin(f * 3) * 0.025 * m; q.bx = sin(f * 3) * 0.25 * m; } }),
  // Trote ligero, mochila al hombro.
  "campustech-hub": A({ nombre: "trote", vel: 4.4, desde: 1, x: [-1.4, 2.4, -2.4, 1.8, -0.6, 2.6], pose(q, f, m) { q.p = sin(f * 3.4) * 0.95 * m; q.y = abs(sin(f * 3.4)) * 0.2 * m; q.rx = 0.14 * m; q.bx = sin(f * 3.4) * 0.9 * m; } }),
  // Automático: avanza a golpes y se queda clavado entre paso y paso.
  preseleccion: A({ nombre: "robot", vel: 2.9, mira: 1.2, entra: "foso", x: [1.2, -2.4, 2.4, -2, -0.6, 2.6], ritmo: (f, t) => (sin(t * 11) > -0.1 ? 1.7 : 0.02), pose(q, f, m, t) { const s = onda(t * 5.5); q.p = s * 0.55 * m; q.rz = s * 0.11 * m; q.y = (sin(t * 11) > -0.1 ? 0.07 : 0) * m; q.bx = s * 0.8 * m; q.seco = m; } }),
  // De puntillas: está en una biblioteca.
  "campus-libreria": A({ nombre: "puntillas", vel: 1.9, mira: 0.5, x: [-2.6, -1.5, 2.2, 1.1, -0.4, 2.6], ritmo: (f, t) => 0.35 + 1.3 * pico(sin(t * 4.6)), pose(q, f, m, t) { const s = sin(t * 4.6); q.sy = 1 + 0.09 * m; q.y = (0.1 + 0.05 * pico(s)) * m; q.p = sin(t * 2.3) * 0.34 * m; q.rz = sin(t * 2.3) * 0.05 * m; q.br = [0.75, 0.75]; } }),
  // Pasarela: cadera a cada lado y media vuelta al llegar.
  mym: A({ nombre: "pasarela", vel: 2.7, mira: 0.35, vuelta: 1, x: [0, -2.6, 2.6, -2.2, 1.2, 2.6], pose(q, f, m) { const s = sin(f * 2.7); q.rz = s * 0.19 * m; q.ry = s * 0.42 * m; q.p = s * 0.5 * m; q.y = abs(s) * 0.05 * m; q.br = [0.55, 0.15]; } }),
  // Pasitos rápidos con la bandeja en alto, a punto de volcarla.
  cafeteria: A({ nombre: "equilibrista", vel: 3.6, desde: 1, x: [2.4, 0.8, -2.4, -1, 1.6, 2.6], pose(q, f, m, t) { q.p = sin(f * 8) * 0.42 * m; q.y = abs(sin(f * 8)) * 0.04 * m; q.rz = (sin(t * 3.1) * 0.13 + sin(t * 7.3) * 0.05) * m; q.br = [1.25, 1.25]; } }),
  // Botas de bodega: cada pisada tiembla.
  "frescura-total-proyecto-java": A({ nombre: "pisotón", vel: 2, mira: 0.9, entra: "techo", x: [-1, 1.7, -2.4, 2.2, 0.8, 2.6], golpe: 0.1, pose(q, f, m) { const s = sin(f * 2.2), a = Math.pow(abs(s), 0.6); q.y = a * 0.24 * m; q.p = s * 0.7 * m; q.rz = s * 0.12 * m; q.sy = 1 - 0.1 * (1 - a) * m; q.sx = 1 + 0.06 * (1 - a) * m; q.bx = s * 0.5 * m; } }),
  // Marcha de examen: rodilla arriba, a compás.
  examenes: A({ nombre: "marcha", vel: 3, mira: 1.25, x: [-2.4, 2.4, -2.4, 2.4, 0, 2.6], pose(q, f, m) { const s = sin(f * 3.1); q.p = onda(f * 3.1) * Math.pow(abs(s), 0.5) * 1.15 * m; q.y = Math.pow(abs(s), 2) * 0.12 * m; q.bx = onda(f * 3.1) * Math.pow(abs(s), 0.5) * 1.1 * m; } }),
  // Sale disparado, se pasa y derrapa: es una condición de carrera.
  carrera: A({ nombre: "carrera", vel: 8, mira: 1.2, desde: 1, resorte: [15, 4.2], x: [2.4, -2.5, 2.5, -2.5, 0, 2.6], pose(q, f, m) { q.p = sin(f * 5) * 1.35 * m; q.rx = 0.36 * m; q.y = abs(sin(f * 5)) * 0.14 * m; q.bx = -1.5 * m; q.par = m; } }),
  // Salta de plataforma en plataforma.
  videojuegos: A({ nombre: "plataformas", vel: 3.8, mira: 0.95, entra: "salto", x: [-2.4, -0.8, 2.2, -2.4, 0.4, 2.6], ritmo: (f) => 0.55 + 1.1 * abs(sin(f * 2.1)), pose(q, f, m) { const a = abs(sin(f * 2.1)), s = floor((f * 2.1) / PI) % 2; q.y = a * 0.85 * m; q.sy = 1 + (a - 0.55) * 0.2 * m; q.sx = 1 - (a - 0.55) * 0.12 * m; q.p = (s ? 0.7 : -0.7) * a * m; q.br = [1.1 * a, 1.1 * a]; } }),
  // Un resorte: rebota sin despegar las patas.
  "taller-java": A({ nombre: "resorte", vel: 2.8, mira: 0.4, entra: "rebote", x: [0, 1.5, -2, 2.4, -2.2, 2.6], pose(q, f, m, t) { const s = sin(t * 11); q.y = pico(s) * 0.32 * m; q.sy = 1 + s * 0.17 * m; q.sx = 1 - s * 0.1 * m; q.rz = sin(t * 5.5) * 0.09 * m; } }),
  // Camina hacia adelante y se va hacia atrás.
  "libreria-jdbc-mvc": A({ nombre: "deslizado", vel: 2.4, mira: -1.15, desde: 1, x: [1.8, -2.2, 2, -1.6, 0.6, 2.6], ritmo: (f, t) => 0.5 + abs(sin(t * 3.6)), pose(q, f, m, t) { const s = sin(t * 3.6); q.p = s * 0.62 * m; q.rx = -0.07 * m; q.rz = s * 0.03 * m; q.sy = 1 + abs(s) * 0.03 * m; q.bx = -s * 0.35 * m; } }),
  // De lado, como un cangrejo con sombrero.
  campustech: A({ nombre: "cangrejo", vel: 3.4, mira: 0, x: [-1.8, 1.8, -2.6, 2, -0.8, 2.6], pose(q, f, m) { const s = sin(f * 5); q.pz = s * 0.5 * m; q.y = abs(s) * 0.09 * m; q.rz = s * 0.07 * m; q.br = [0.9 + s * 0.35, 0.9 - s * 0.35]; } }),
  // Gira y flota, como corresponde a un mago.
  gastos: A({ nombre: "remolino", vel: 3.2, mira: 0, entra: "humo", gira: 9, x: [0, 2.4, -2.3, 2.4, -0.6, 2.6], pose(q, f, m, t) { q.y = (0.3 + sin(t * 4) * 0.08) * m; q.p = 0.25 * m; q.rz = sin(t * 2.6) * 0.1 * m; q.br = [1, 1]; } }),
};
export const andar = (id) => ANDAR[id] ?? base;
/** Deja la postura en blanco antes de cada cuadro. */
export const limpia = (q) => { q.y = q.rx = q.rz = q.ry = q.p = q.pz = q.bx = q.seco = q.par = 0; q.sx = q.sy = 1; q.br = null; return q; };
