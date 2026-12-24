// «La obra»: un edificio enorme en pixel art junto a las 14 casitas de los proyectos actuales. Al bajar, la cámara sube
// por los pisos y al final se aleja para que se vea lo grande que es. Un solo lienzo, sin WebGL.
import { tr } from "./idioma.js";
import { $, clamp, lerp, smooth, quieto } from "./util.js";

const AN = 900, AL = 1180, SUELO = 1120;           // mundo en píxeles de arte
const TX = 356, TW = 232, PISO = 46, PISOS = 18;   // el edificio
const C = { muro: "#2a2f4d", muro2: "#232843", losa: "#4a5078", viga: "#c96a45", viga2: "#8f4429", amar: "#ffc35c", luz: "#ffd99a", andam: "#7c86b8", noche: "#0b1026", crema: "#faf9f5", cielo: "#6a9bcc", oliva: "#8fae63", arc: "#d97757" };
const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const lienzoDe = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
const NOM = ["CampusControl", "CampusTech Hub", "Preselección IA", "Librería API", "Mym Designsx", "Cafetería", "Frescura Total", "Exámenes", "Carrera Java", "Videojuegos", "Taller Java", "Librería JDBC", "CampusTech v2", "Gastos"].map((n) => tr(n));

export async function montarObra(d) {
  const sec = $("#proyecto"), cv = $("#obra"), g = cv.getContext("2d", { alpha: false });
  // Las caras de Buddy, a su tamaño real de 16 × 16.
  const caras = {};
  await Promise.all(["clawd", "clawd-coding", "clawd-happy", "clawd-looking-up", "clawd-looking-left", "clawd-looking-right", "clawd-sleeping", "clawd-sunglasses", "clawd-dizzy", "clawd-surprised", "clawd-thinking", "clawd-hands-up", "clawd-winking"].map(async (n) => {
    const im = new Image(); im.src = `clawd/${n}.png`; await im.decode().catch(() => {});
    const [c, x] = lienzoDe(16, 16); x.imageSmoothingEnabled = false;
    if (im.width) for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) x.drawImage(im, i * 32 + 16, j * 32 + 16, 1, 1, i, j, 1, 1);
    // Los trazos sueltos sobre la cabeza (zzz, ¿?) vienen en negro: de noche van en crema; el que duerme ya tiene los suyos.
    if (/sleeping|thinking|dizzy|surprised/.test(n)) { const id = x.getImageData(0, 0, 16, 6), q = id.data; for (let i = 0; i < q.length; i += 4) if (q[i + 3] && q[i] < 90) { if (n.endsWith("sleeping")) q[i + 3] = 0; else { q[i] = 250; q[i + 1] = 249; q[i + 2] = 245; } } x.putImageData(id, 0, 0); }
    caras[n.replace("clawd-", "")] = c;
  }));

  const R = (x, col, a, b, w, h) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), w, h); };
  const pisoY = (n) => SUELO - n * PISO; // techo del piso n (1 = el de la calle)

  /* ---------- fondo: cielo, luna, cordillera y ciudad (dos capas con paralaje) ---------- */
  const [monte, mx] = lienzoDe(AN, 260), [ciudad, cx] = lienzoDe(AN, 260);
  { const r = azar(11);
    for (const [col, base, amp, f] of [["#1b2450", 90, 46, 0.011], ["#161d42", 130, 34, 0.019]]) { mx.fillStyle = col; for (let x = 0; x < AN; x++) { const y = base - Math.abs(Math.sin(x * f) * amp + Math.sin(x * f * 2.7 + 1) * amp * 0.4); mx.fillRect(x, Math.round(y), 1, 260); } }
    let x = -6; while (x < AN) { const w = 16 + r() * 26, h = 40 + r() * 88; R(cx, "#121836", x, 260 - h, Math.round(w), h); if (r() > 0.6) R(cx, "#121836", x + w / 2, 260 - h - 9, 1, 9);
      for (let yy = 260 - h + 5; yy < 256; yy += 6) for (let xx = x + 3; xx < x + w - 3; xx += 5) if (r() > 0.63) R(cx, r() > 0.75 ? "#7d6a5b" : "#45507f", xx, yy, 2, 3); x += w + 1; } }
  const estrellas = (() => { const r = azar(5); return Array.from({ length: 150 }, () => [r(), r() * 0.8, r() > 0.86 ? 2 : 1, r() * 6]); })();

  /* ---------- mundo fijo: calle, casas, edificio ---------- */
  const [mundo, m] = lienzoDe(AN, AL);
  const luces = []; // ventanas que se encienden y apagan
  R(m, "#1a2143", 0, SUELO, AN, AL - SUELO); R(m, "#2b335c", 0, SUELO, AN, 3); R(m, "#111735", 0, SUELO + 18, AN, 26); for (let x = 6; x < AN; x += 26) R(m, "#c9a55f", x, SUELO + 30, 12, 2);
  const casas = [];
  { const cols = [["#b85a3c", "#e8d7c3"], ["#4f7fb0", "#dfe6ee"], ["#73924c", "#e9e4d0"], ["#a8745a", "#f0dcc8"]], r = azar(23);
    const xs = [...Array.from({ length: 7 }, (_, i) => TX - 40 - (7 - i) * 44), ...Array.from({ length: 7 }, (_, i) => TX + TW + 40 + i * 44)];
    xs.forEach((x, i) => { const [t, p] = cols[i % 4], h = 20 + Math.round(r() * 7), w = 36, y = SUELO - h;
      R(m, p, x, y, w, h); R(m, "rgba(20,24,52,.28)", x + w - 9, y, 9, h);
      for (let k = 0; k < 11; k++) R(m, k === 10 ? "#1f1a24" : t, x - 2 + k * 2 - (k === 10 ? 20 : 0) * 0, y - k, Math.max(2, w + 4 - k * 4), 1);
      R(m, "#5a3a2c", x + 6, SUELO - 12, 7, 12); R(m, C.amar, x + 11, SUELO - 7, 1, 1);
      R(m, C.luz, x + 18, y + 6, 6, 6); R(m, "#8a6a48", x + 20, y + 6, 1, 6); R(m, C.luz, x + 27, y + 6, 5, 6);
      R(m, "#40351f", x + 28, y - 12, 4, 7); casas.push({ x: x + w / 2, y: y - 16, n: NOM[i], hx: x + 30, hy: y - 13 }); });
    for (const x of [14, 320, 610, 884]) { R(m, "#0c1129", x, SUELO - 34, 2, 34); R(m, "#0c1129", x - 4, SUELO - 35, 10, 2); R(m, C.luz, x - 3, SUELO - 33, 8, 2); } }

  /* El edificio, en corte: cada piso es un cuarto. Hasta el 12 está cerrado y amueblado; más arriba, en construcción. */
  const HECHO = 12;
  const r2 = azar(77);
  for (let n = 1; n <= PISOS; n++) {
    const y = pisoY(n), abierto = n > HECHO, esq = n > 15;
    if (!esq) { R(m, abierto ? "#20264a" : n % 2 ? C.muro : C.muro2, TX, y, TW, PISO); if (!abierto) { m.fillStyle = "rgba(255,217,154,.07)"; m.fillRect(TX, y, TW, PISO); } }
    R(m, esq ? C.viga : C.losa, TX - 3, y + PISO - 4, TW + 6, 4); R(m, esq ? C.viga2 : "#363c62", TX - 3, y + PISO - 1, TW + 6, 1);
    for (const x of [TX - 3, TX + 74, TX + 154, TX + TW - 3]) { if (esq || abierto || x === TX - 3 || x === TX + TW - 3) { R(m, esq || abierto ? C.viga : "#565d8c", x, y, 6, PISO - 4); R(m, esq || abierto ? C.viga2 : "#3e4470", x + 4, y, 2, PISO - 4); } }
    if (abierto) for (let k = 0; k < 40; k++) for (const x0 of [TX + 6, TX + 164]) R(m, C.viga2, x0 + k * 1.5, y + k, 2, 1);
  }
  const mueble = {
    mesa: (x, y, w = 30) => { R(m, "#9a6a45", x, y - 12, w, 3); R(m, "#6e4a30", x + 1, y - 9, 2, 9); R(m, "#6e4a30", x + w - 3, y - 9, 2, 9); },
    pantalla: (x, y, c = C.cielo) => { R(m, "#0c1129", x, y - 26, 18, 13); R(m, c, x + 1, y - 25, 16, 10); R(m, "#0c1129", x + 7, y - 13, 4, 2); for (let i = 0; i < 4; i++) R(m, "rgba(255,255,255,.75)", x + 3, y - 23 + i * 2, 4 + ((i * 5) % 9), 1); },
    planta: (x, y) => { R(m, "#a5563a", x, y - 6, 7, 6); R(m, C.oliva, x + 1, y - 14, 5, 8); R(m, "#5f7f3c", x - 1, y - 12, 3, 4); R(m, "#5f7f3c", x + 5, y - 13, 3, 5); },
    rack: (x, y) => { R(m, "#0f1430", x, y - 34, 18, 34); for (let i = 0; i < 7; i++) { R(m, "#2b335c", x + 2, y - 32 + i * 4.6, 14, 3); luces.push([x + 3, y - 31 + Math.round(i * 4.6), i % 3 ? "#8fd16a" : "#6ab0ff", i * 1.7 + x]); luces.push([x + 6, y - 31 + Math.round(i * 4.6), "#ffc35c", i * 0.9 + x]); } },
    lampara: (x, y) => { R(m, "#0c1129", x, y, 1, 6); R(m, C.amar, x - 3, y + 6, 7, 2); m.fillStyle = "rgba(255,210,130,.13)"; m.beginPath(); m.moveTo(x - 3, y + 8); m.lineTo(x + 4, y + 8); m.lineTo(x + 20, y + 42); m.lineTo(x - 19, y + 42); m.fill(); },
    cuadro: (x, y, w, h, c) => { R(m, "#6e4a30", x, y, w, h); R(m, c, x + 1, y + 1, w - 2, h - 2); },
    libros: (x, y) => { R(m, "#6e4a30", x, y - 30, 26, 30); const cs = [C.arc, C.cielo, C.oliva, C.amar, C.crema]; for (let f = 0; f < 3; f++) { R(m, "#3b2618", x + 1, y - 29 + f * 10, 24, 8); for (let i = 0; i < 9; i++) R(m, cs[(i * 7 + f * 3) % 5], x + 2 + i * 2.5, y - 28 + f * 10 + (i % 3), 2, 7 - (i % 3)); } },
  };
  const s = (n) => pisoY(n) + PISO - 4; // suelo del piso
  // Piso 1: la entrada.
  R(m, "#0f1430", TX + 92, s(1) - 32, 48, 32); R(m, C.luz, TX + 95, s(1) - 29, 20, 29); R(m, C.luz, TX + 117, s(1) - 29, 20, 29); R(m, C.arc, TX + 84, s(1) - 38, 64, 5); mueble.planta(TX + 74, s(1)); mueble.planta(TX + 150, s(1)); mueble.lampara(TX + 40, pisoY(1)); mueble.lampara(TX + 190, pisoY(1));
  [[2, "rack"], [8, "rack"]].forEach(([n]) => { for (let i = 0; i < 5; i++) mueble.rack(TX + 12 + i * 24, s(n)); mueble.mesa(TX + 170, s(n)); mueble.pantalla(TX + 176, s(n), "#1d3b2a"); });
  for (const n of [3, 6, 10]) { for (let i = 0; i < 3; i++) { mueble.mesa(TX + 18 + i * 72, s(n), 34); mueble.pantalla(TX + 22 + i * 72, s(n), [C.cielo, "#3a2740", "#25405c"][(i + n) % 3]); mueble.lampara(TX + 36 + i * 72, pisoY(n)); } }
  // 4: sala de planos. 5: cafetería. 7: descanso. 9: biblioteca. 11: el jefe. 12: jardín.
  mueble.cuadro(TX + 24, pisoY(4) + 6, 74, 28, "#2f5f9e"); for (let i = 0; i < 5; i++) { R(m, "#bcd6f2", TX + 30 + i * 13, pisoY(4) + 26 - i * 3, 9, 5 + i * 3); } mueble.mesa(TX + 130, s(4), 70); R(m, "#dbe8f6", TX + 140, s(4) - 13, 46, 1); mueble.lampara(TX + 165, pisoY(4));
  R(m, "#6e4a30", TX + 20, s(5) - 18, 80, 18); R(m, "#9a6a45", TX + 17, s(5) - 21, 86, 4); R(m, "#c9c6bf", TX + 26, s(5) - 33, 16, 12); R(m, "#0c1129", TX + 30, s(5) - 29, 8, 5); mueble.mesa(TX + 128, s(5), 26); mueble.mesa(TX + 182, s(5), 26); mueble.lampara(TX + 60, pisoY(5)); mueble.lampara(TX + 141, pisoY(5)); mueble.lampara(TX + 195, pisoY(5));
  for (const x of [26, 96, 166]) { R(m, "#7b4a33", TX + x, s(7) - 10, 44, 10); R(m, C.crema, TX + x + 2, s(7) - 14, 40, 6); R(m, [C.arc, C.cielo, C.oliva][(x / 70) | 0], TX + x + 18, s(7) - 14, 26, 8); } R(m, "#0d1433", TX + 100, pisoY(7) + 7, 32, 16); R(m, C.crema, TX + 122, pisoY(7) + 10, 4, 4);
  for (let i = 0; i < 7; i++) mueble.libros(TX + 10 + i * 30, s(9)); mueble.lampara(TX + 110, pisoY(9));
  mueble.mesa(TX + 90, s(11), 58); mueble.pantalla(TX + 118, s(11), C.arc); mueble.libros(TX + 12, s(11)); mueble.planta(TX + 214, s(11)); mueble.cuadro(TX + 160, pisoY(11) + 8, 30, 18, "#20264a"); m.drawImage(caras.sunglasses, 0, 5, 16, 11, TX + 167, pisoY(11) + 11, 16, 11);
  for (let i = 0; i < 15; i++) mueble.planta(TX + 10 + i * 15, s(12)); R(m, "#6ab0ff", TX + 100, s(12) - 4, 40, 4);
  // Andamio y lona a los lados del tramo en obra.
  for (const x0 of [TX - 26, TX + TW + 6]) for (let y = pisoY(17); y < s(11); y += 23) { R(m, C.andam, x0, y, 20, 1); R(m, "#b08a5a", x0, y + 21, 20, 2); for (let k = 0; k < 20; k++) R(m, "#525b8e", x0 + k, y + k, 1, 1); R(m, C.andam, x0, y, 1, 23); R(m, C.andam, x0 + 19, y, 1, 23); }
  { m.fillStyle = "rgba(143,174,99,.34)"; m.fillRect(TX + TW + 6, pisoY(15), 20, 4 * PISO); const y = pisoY(13) + 5; R(m, C.crema, TX + 40, y, 152, 32); R(m, C.arc, TX + 40, y, 152, 3); R(m, C.arc, TX + 40, y + 29, 152, 3); m.drawImage(caras.happy, 0, 5, 16, 11, TX + 48, y + 9, 24, 16); m.fillStyle = "#1c1512"; m.font = "400 16px Silkscreen, monospace"; m.textBaseline = "middle"; m.fillText(tr("EN OBRA"), TX + 84, y + 17); }
  // Conos y vallas en la calle.
  for (const x of [TX - 26, TX - 14, TX + TW + 16, TX + TW + 28]) { R(m, C.arc, x + 2, SUELO - 8, 3, 3); R(m, C.crema, x + 1, SUELO - 5, 5, 2); R(m, C.arc, x, SUELO - 3, 7, 3); }

  /* ---------- actores ---------- */
  const casco = (x, y) => { R(g, "#ffc35c", x + 3, y + 3, 10, 3); R(g, "#ffc35c", x + 5, y + 1, 6, 2); R(g, "#d99a34", x + 1, y + 6, 14, 1); };
  let ESC = 4, OX = 0, OY = 0; // escala y origen de la cámara (px de pantalla)
  const cara = (n, x, y, c, op = 1) => { const im = caras[n]; if (!im) return; g.globalAlpha = op; g.drawImage(im, x, y - 16, 16, 16); if (c) casco(x, y - 16 + 0); g.globalAlpha = 1; };
  const brinco = (t, f, a = 1) => Math.round(Math.abs(Math.sin(t * f)) * a);

  function actores(t) {
    // Calle: visitantes que miran hacia arriba.
    cara("looking-up", TX + 60, SUELO, 0); cara("looking-up", TX - 60, SUELO, 0); cara("hands-up", TX + TW + 48, SUELO - brinco(t, 4, 2), 0);
    for (const n of [3, 6, 10]) for (let i = 0; i < 3; i++) cara(i === 1 && n === 6 ? "thinking" : "coding", TX + 2 + i * 72, s(n) - brinco(t + i, 9, 1), 0);
    cara("coding", TX + 152, s(2) - brinco(t, 8), 0); cara("looking-up", TX + 104, s(4), 1); cara("looking-right", TX + 112 - 80 + 0, s(4), 1);
    // Cafetería: dos que caminan sin mirar y el café que vuela.
    { const k = (t % 9) / 9, a = TX + 106, u = k < 0.35 ? k / 0.35 : k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; const x1 = a + u * 34, x2 = a + 104 - u * 50, ch = k > 0.35 && k < 0.6;
      cara(ch ? "dizzy" : k > 0.6 ? "looking-left" : "looking-right", x1, s(5) - (ch ? 0 : brinco(t, 12)), 0); cara(ch ? "surprised" : k > 0.6 ? "looking-right" : "looking-left", x2, s(5) - (ch ? 0 : brinco(t, 12)), 0);
      if (ch) { const v = (k - 0.35) / 0.25; R(g, C.crema, a + 50, s(5) - 18 - Math.sin(v * 3.1) * 14, 5, 5); R(g, "#6b4226", a + 49 + v * 9, s(5) - 18 - Math.sin(v * 3.1) * 9, 2, 2); } }
    cara("happy", TX + 46, s(5) - 17, 0);
    for (const x of [26, 96, 166]) { cara("sleeping", TX + x + 1, s(7) - 9, 0); const z = (t * 0.6 + x) % 1; g.globalAlpha = 1 - z; R(g, C.crema, TX + x + 16 + z * 5, s(7) - 24 - z * 10, 3, 1); R(g, C.crema, TX + x + 17 + z * 5, s(7) - 23 - z * 10, 1, 1); R(g, C.crema, TX + x + 16 + z * 5, s(7) - 22 - z * 10, 3, 1); g.globalAlpha = 1; }
    cara("winking", TX + 190, s(9), 0); cara("sunglasses", TX + 100, s(11) - 10, 0); cara("happy", TX + 60 + Math.sin(t * 0.5) * 26, s(12), 0);
    // Obra: soldadores con chispas, uno que pinta y el ascensor.
    for (const [x, n, f] of [[40, 14, 0], [176, 15, 2.1], [96, 16, 4.2], [30, 17, 1.2]]) { cara("looking-right", TX + x, s(n), 1); if (Math.sin(t * 3 + f) > -0.2) { const px = TX + x + 18, py = s(n) - 6; R(g, "#fff", px, py, 2, 2); for (let i = 0; i < 7; i++) { const u = (t * 2.3 + i / 7 + f) % 1; g.globalAlpha = 1 - u; R(g, i % 2 ? C.amar : "#fff3c9", px + Math.cos(i * 2.4) * u * 12, py + u * u * 20 - u * 6 * (i % 3), 1, 1); } g.globalAlpha = 1; } }
    cara("coding", TX + 130, s(13), 1); cara("looking-up", TX + 200, s(14), 1);
    { const u = (Math.sin(t * 0.35) + 1) / 2, y = lerp(s(1), s(16), smooth(0.05, 0.95, u)); R(g, "#39406a", TX + TW + 28, pisoY(17), 2, SUELO - pisoY(17)); R(g, "#39406a", TX + TW + 48, pisoY(17), 2, SUELO - pisoY(17)); R(g, C.amar, TX + TW + 28, y - 22, 22, 23); R(g, "#20264a", TX + TW + 30, y - 20, 18, 19); g.drawImage(caras["looking-up"], TX + TW + 31, y - 17, 16, 16); R(g, "#0c1129", TX + TW + 38, pisoY(17), 1, Math.max(0, y - 22 - pisoY(17))); }
    grua(TX + 44, pisoY(18) + 2, 148, t * 0.22, 1); grua(TX + TW - 40, pisoY(18) + 2, 128, t * 0.17 + 2, -1);
    for (const [x, y, c, f] of luces) if (Math.sin(t * 2.6 + f * 3) > 0) R(g, c, x, y, 2, 1);
    for (const h of casas) for (let i = 0; i < 3; i++) { const u = (t * 0.22 + i / 3 + h.x * 0.01) % 1; g.globalAlpha = (1 - u) * 0.4; R(g, "#aab3d8", h.hx + Math.sin(u * 5 + h.x) * 3, h.hy - u * 20, 2 + u * 3, 2 + u * 2); } g.globalAlpha = 1;
    // Un dron que trae una viga.
    { const x = TX - 120 + ((t * 22) % 480), y = pisoY(16) - 34 + Math.sin(t) * 6; R(g, "#0c1129", x, y, 16, 4); R(g, "#cfd6f5", x - 5 + (t * 40) % 3, y - 2, 9, 1); R(g, "#cfd6f5", x + 11 + (t * 40) % 3, y - 2, 9, 1); R(g, Math.sin(t * 8) > 0 ? "#ff6b5c" : "#5c2430", x + 7, y + 4, 2, 1); R(g, "#6e769f", x + 8, y + 4, 1, 12); R(g, C.viga, x - 4, y + 16, 25, 4); R(g, C.viga2, x - 4, y + 19, 25, 1); }
  }
  /** Grúa torre: mástil, pluma que gira (se acorta en perspectiva) y una carga que sube y baja. */
  function grua(x, y, largo, fase, dir) {
    for (let k = 0; k < 74; k += 6) { R(g, C.amar, x, y - k - 6, 1, 6); R(g, C.amar, x + 7, y - k - 6, 1, 6); for (let i = 0; i < 6; i++) R(g, "#c98f34", x + 1 + i, y - k - 1 - i, 1, 1); }
    const giro = Math.cos(fase), l = Math.round(largo * (0.35 + 0.65 * Math.abs(giro))) * Math.sign(giro || 1) * dir, yb = y - 76, a = Math.min(0, l), w = Math.abs(l);
    R(g, C.amar, x + 4 + a, yb, w, 1); R(g, C.amar, x + 4 + a, yb + 5, w, 1); for (let i = 0; i < w; i += 5) R(g, "#c98f34", x + 4 + a + i, yb + 1 + ((i / 5) % 2) * 2, 1, 3);
    R(g, C.amar, x + 4 - Math.sign(l) * 30, yb, 30, 2); R(g, "#565d8c", x + 1 - Math.sign(l) * 28, yb + 2, 9, 9); R(g, C.amar, x + 3, yb - 16, 2, 16);
    R(g, "#20264a", x - 2, yb + 6, 13, 12); R(g, C.luz, x, yb + 8, 9, 6); g.drawImage(caras.clawd, 2, 6, 12, 6, x, yb + 8, 9, 6);
    const cxg = x + 4 + l * 0.82, baja = 40 + Math.sin(fase * 2.3) * 26; R(g, "#0c1129", cxg, yb + 6, 1, baja); R(g, C.viga, cxg - 11, yb + 6 + baja, 23, 5); R(g, C.viga2, cxg - 11, yb + 10 + baja, 23, 1);
    R(g, Math.sin(fase * 22) > 0 ? "#ff6b5c" : "#6b2733", x + 4 + l - 1, yb - 2, 2, 2);
  }

  /* ---------- cámara y pintado ---------- */
  let W = 0, H = 0, dpr = 1, prog = 0, suave = 0, visible = false, raf = 0, ant = 0, t = 3;
  function medir() { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); leer(); if (!raf) pintar(); }
  function leer() { const r = sec.getBoundingClientRect(); prog = quieto ? 1 : clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  function camara(p) {
    const cel = W < 760, cerca = Math.max(W / (cel ? 176 : 372), H / 330), lejos = H / (cel ? 1640 : 1240);
    const alej = smooth(0.7, 0.96, p), sube = smooth(0.1, 0.74, p);
    const z = Math.exp(lerp(Math.log(cerca), Math.log(lejos), alej));
    const cxs = TX + TW / 2 + lerp(cel ? -168 : -128, cel || W < 1000 ? 0 : -54, smooth(0.08, 0.26, p)) * (1 - alej) + lerp(0, cel ? 0 : -W * 0.2 / lejos, alej);
    const cyA = lerp(SUELO + 40 - H / cerca / 2, pisoY(17) - 18, sube), cyB = AL - (H / lejos) / 2 + (cel ? 4 : 0);
    return { z, x: cxs, y: lerp(cyA, cyB, alej), alej };
  }
  function pintar() {
    const p = suave, k = camara(p), z = k.z * dpr; ESC = z;
    const CW = cv.width, CH = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const alt = clamp((SUELO - k.y) / SUELO), cielo = g.createLinearGradient(0, 0, 0, CH);
    cielo.addColorStop(0, "#070b1f"); cielo.addColorStop(lerp(0.45, 0.75, alt), "#141c46"); cielo.addColorStop(1, k.alej > 0.4 ? "#4a3552" : lerp(0, 1, alt) < 0.5 ? "#5a3a4e" : "#28305f");
    g.fillStyle = cielo; g.fillRect(0, 0, CW, CH);
    g.fillStyle = "#dfe6ff"; const ps = Math.max(1, Math.round(dpr * 1.4));
    for (const [ex, ey, es, ef] of estrellas) { g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 0.7 + ef)); g.fillRect(Math.round(ex * CW), Math.round((ey * 1.15 - 0.1 + alt * 0.1) * CH), es * ps, es * ps); } g.globalAlpha = 1;
    // Luna
    { const mxx = CW * 0.82, my = CH * (0.12 + alt * 0.1), rr = Math.min(CW, CH) * 0.055; g.fillStyle = "rgba(220,230,255,.08)"; for (const q of [2.6, 1.8]) { g.beginPath(); g.arc(mxx, my, rr * q, 0, 7); g.fill(); } g.fillStyle = "#eef1ff"; g.beginPath(); g.arc(mxx, my, rr, 0, 7); g.fill(); g.fillStyle = "#cdd5f3"; g.beginPath(); g.arc(mxx - rr * 0.3, my - rr * 0.1, rr * 0.2, 0, 7); g.arc(mxx + rr * 0.32, my + rr * 0.3, rr * 0.13, 0, 7); g.fill(); }
    g.imageSmoothingEnabled = z < 1.6;
    const suelo = CH / 2 + (SUELO - k.y) * z;
    for (const [im, f, esc] of [[monte, 0.35, 1.5], [ciudad, 0.62, 1.15]]) { const zz = lerp(z, (dpr * H) / 620, 1 - f) * esc, y = lerp(CH * 0.98, suelo, f) - im.height * zz + (f < 0.5 ? 10 * z : 0), w = im.width * zz; let x = CW / 2 - w / 2 - (k.x - AN / 2) * z * (f - 0.3) * 0.4; while (x > 0) x -= w; for (; x < CW; x += w) g.drawImage(im, x, y, w + 1, im.height * zz); }
    // Reflectores desde la calle.
    for (const [bx, f, ph] of [[TX - 70, 0.4, 0], [TX + TW + 76, 0.33, 2]]) { const X = CW / 2 + (bx - k.x) * z, a = Math.sin(t * f + ph) * 0.34 + (bx < TX ? 0.24 : -0.24), L = 1300 * z; g.save(); g.translate(X, suelo - 6 * z); g.rotate(a); const gr = g.createLinearGradient(0, 0, 0, -L); gr.addColorStop(0, "rgba(255,226,170,.26)"); gr.addColorStop(1, "rgba(255,226,170,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-3 * z, 0); g.lineTo(-90 * z, -L); g.lineTo(90 * z, -L); g.lineTo(3 * z, 0); g.fill(); g.restore(); }
    // El mundo, en coordenadas de arte.
    OX = CW / 2 - k.x * z; OY = CH / 2 - k.y * z;
    if (OX > 0 || OX + AN * z < CW) { g.fillStyle = "#1a2143"; g.fillRect(0, suelo, CW, CH); g.fillStyle = "#2b335c"; g.fillRect(0, suelo, CW, 3 * z); g.fillStyle = "#111735"; g.fillRect(0, suelo + 18 * z, CW, 26 * z); }
    g.drawImage(mundo, OX, OY, AN * z, AL * z);
    g.setTransform(z, 0, 0, z, OX, OY); actores(t); g.setTransform(1, 0, 0, 1, 0, 0);
    // Letreros de las casas: nítidos, en px de pantalla.
    const vis = smooth(1.5, 2.3, k.z); if (vis > 0) { g.globalAlpha = vis; g.font = `400 ${Math.round(clamp(k.z * 4.4, 9, 17) * dpr)}px Silkscreen, monospace`; g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 0; i < casas.length; i++) { const h = casas[i], X = OX + h.x * z, Y = OY + (h.y - (i % 2) * 13 - 4) * z; if (X < -200 || X > CW + 200 || Y > CH) continue; const w = g.measureText(h.n).width; g.fillStyle = "#1c1512"; g.fillRect(X - w / 2 - 6 * dpr, Y - 9 * dpr, w + 12 * dpr, 18 * dpr); g.fillStyle = "#ffd99a"; g.fillText(h.n, X, Y); } g.globalAlpha = 1; }
    if (k.alej > 0 && W >= 760) { const gr = g.createLinearGradient(0, 0, CW * 0.62, 0); gr.addColorStop(0, `rgba(8,12,32,${0.78 * k.alej})`); gr.addColorStop(1, "rgba(8,12,32,0)"); g.fillStyle = gr; g.fillRect(0, 0, CW, CH); }
    else if (k.alej > 0) { const gr = g.createLinearGradient(0, 0, 0, CH * 0.5); gr.addColorStop(0, `rgba(8,12,32,${0.92 * k.alej})`); gr.addColorStop(0.65, `rgba(8,12,32,${0.6 * k.alej})`); gr.addColorStop(1, "rgba(8,12,32,0)"); g.fillStyle = gr; g.fillRect(0, 0, CW, CH); }
    // En celular el texto va encima del edificio: una sombra arriba lo deja leer.
    if (W < 760) { const o = smooth(0.15, 0.24, p) * (1 - k.alej) * 0.88; if (o > 0.01) { const gr = g.createLinearGradient(0, 0, 0, CH * 0.34); gr.addColorStop(0, `rgba(8,12,32,${o})`); gr.addColorStop(0.6, `rgba(8,12,32,${o * 0.8})`); gr.addColorStop(1, "rgba(8,12,32,0)"); g.fillStyle = gr; g.fillRect(0, 0, CW, CH * 0.34); } }
    textos(p, k);
  }
  const c1 = $("#c1"), c2 = $("#c2"), c3 = $("#c3"), piso = $("#piso"); let pisoN = 0;
  function pon(el, o, y = 0) { el.style.opacity = o.toFixed(3); el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; el.style.visibility = o < 0.01 ? "hidden" : "visible"; }
  function textos(p, k) {
    pon(c1, 1 - smooth(0.08, 0.15, p), -60 * smooth(0.06, 0.16, p));
    pon(c2, smooth(0.17, 0.22, p) * (1 - smooth(0.68, 0.73, p)));
    pon(c3, quieto ? 1 : smooth(0.84, 0.95, p), 40 * (1 - smooth(0.84, 0.97, p)));
    const n = clamp(Math.floor((SUELO - k.y) / PISO) + 1, 1, PISOS); if (n !== pisoN && k.alej < 0.2) { pisoN = n; piso.textContent = tr("Piso {0}", n); }
  }
  function bucle(now) { raf = visible ? requestAnimationFrame(bucle) : 0; const dt = ant ? Math.min(0.05, (now - ant) / 1000) : 1 / 60; ant = now; t += dt; suave += (prog - suave) * (1 - Math.exp(-10 * dt)); pintar(); }

  await document.fonts?.load("16px Silkscreen").catch(() => {});
  medir(); suave = prog; pintar();
  new ResizeObserver(medir).observe(cv);
  addEventListener("scroll", leer, { passive: true });
  if (quieto) return;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { ant = 0; leer(); raf = requestAnimationFrame(bucle); } }).observe(sec);
}
