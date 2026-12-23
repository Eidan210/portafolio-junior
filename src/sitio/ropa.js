// El vestuario de Buddy: gorros, capas, mochilas y gafas. Nada le tapa los ojos ni le pone cara.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { geoBuddy, geoOjos, geoPatas } from "./buddy.js";

const E = 0.2, TECHO = 5.62; // en unidades de pixel art: la coronilla está a 5.62 y el cuerpo mide 6.7 × 3.4
const B = "#ffffff", N = "#1d1a17", ORO = "#e9b949", CREMA = "#f6efe2";

/* Una pieza lleva su color y si se tiñe (T) con el color de quien la usa. */
const pinta = (g, color, tinte = 0) => { g = g.index ? g.toNonIndexed() : g; g.scale(E, E, E); const n = g.getAttribute("position").count, c = new THREE.Color().setHex(parseInt(color.slice(1), 16), THREE.LinearSRGBColorSpace), a = new Float32Array(n * 3), t = new Float32Array(n).fill(tinte); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute("aCol", new THREE.BufferAttribute(a, 3)); g.setAttribute("aT", new THREE.BufferAttribute(t, 1)); g.deleteAttribute("uv"); return g; };
export const T = (g) => pinta(g, B, 1), C = (g, c) => pinta(g, c);
export const caja = (w, h, d, x, y, z, r = 0.15) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z);
export const cil = (r1, r2, h, y, x = 0, z = 0, s = 18) => new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z);
export const bola = (r, x, y, z, s = 10) => new THREE.SphereGeometry(r, s, Math.ceil(s * 0.7)).translate(x, y, z);
const domo = (r, alto, y, hondo = 0.85) => new THREE.SphereGeometry(r, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, alto, hondo).translate(0, y, 0);

/** Cada prenda es una lista de piezas. La parte teñida cambia de color con cada Buddy. */
export const PRENDAS = {
  gorra: () => [T(domo(2, 0.75, TECHO - 0.1)), T(caja(3.1, 0.28, 1.9, 0, TECHO + 0.05, 2.1)), C(bola(0.26, 0, TECHO + 1.42, 0, 8), CREMA)],
  chistera: () => [C(cil(2.5, 2.5, 0.28, TECHO + 0.12), N), C(cil(1.75, 1.6, 2.7, TECHO + 1.5), N), T(cil(1.68, 1.66, 0.55, TECHO + 0.55))],
  audifonos: () => [C(new THREE.TorusGeometry(3.62, 0.24, 6, 22, Math.PI).scale(1, 0.62, 1).translate(0, 4.1, 0), N), ...[-1, 1].flatMap((s) => [T(cil(1.02, 1.02, 0.75, 0).rotateZ(Math.PI / 2).translate(s * 3.75, 4.1, 0)), C(cil(0.6, 0.6, 0.82, 0, 0, 0, 12).rotateZ(Math.PI / 2).translate(s * 3.8, 4.1, 0), CREMA)])],
  casco: () => [T(domo(2.45, 0.8, TECHO - 0.15, 0.8)), T(cil(2.75, 2.75, 0.24, TECHO - 0.05).scale(1, 1, 0.84)), T(caja(0.55, 0.4, 3.6, 0, TECHO + 1.72, 0))],
  chef: () => [C(cil(1.55, 1.45, 1.5, TECHO + 0.6), CREMA), ...[[0, 0, 1.3], [1.05, 0.3, 1], [-1.05, 0.3, 1], [0.5, -0.8, 1], [-0.5, -0.8, 1], [0, 0.95, 1]].map(([x, z, r]) => C(bola(r, x, TECHO + 1.9, z), CREMA)), T(cil(1.62, 1.62, 0.42, TECHO + 0.1))],
  birrete: () => [C(cil(1.7, 1.8, 0.8, TECHO + 0.3), N), C(caja(4.1, 0.24, 4.1, 0, TECHO + 0.85, 0, 0.08), N), C(bola(0.25, 0, TECHO + 1.05, 0, 8), ORO), T(caja(1.9, 0.12, 0.16, 0.95, TECHO + 1.02, 0.5, 0.05)), T(caja(0.3, 1.5, 0.3, 1.95, TECHO + 0.25, 0.5))],
  corona: () => [C(cil(1.75, 1.6, 0.8, TECHO + 0.35), ORO), ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => { const a = (i / 7) * 6.283; return [C(new THREE.ConeGeometry(0.42, 1.2, 4).translate(Math.sin(a) * 1.5, TECHO + 1.25, Math.cos(a) * 1.5), ORO), T(bola(0.24, Math.sin(a) * 1.55, TECHO + 1.9, Math.cos(a) * 1.55, 6))]; })],
  mago: () => [T(cil(2.5, 2.6, 0.24, TECHO + 0.1)), T(new THREE.ConeGeometry(1.7, 4, 16).rotateZ(-0.12).translate(0.2, TECHO + 2.1, 0)), C(cil(1.62, 1.72, 0.4, TECHO + 0.42), ORO), C(bola(0.36, 0.45, TECHO + 4.1, 0, 8), ORO)],
  vaquero: () => [T(new THREE.CylinderGeometry(3.1, 3.1, 0.22, 24, 1).scale(1, 1, 0.72).translate(0, TECHO + 0.15, 0)), ...[-1, 1].map((s) => T(caja(0.5, 0.9, 3, s * 2.9, TECHO + 0.42, 0, 0.2))), T(caja(2.9, 1.8, 2.2, 0, TECHO + 1, 0, 0.6)), C(caja(3, 0.42, 2.3, 0, TECHO + 0.5, 0, 0.1), N)],
  helice: () => [T(domo(1.9, 0.72, TECHO - 0.1)), C(cil(0.12, 0.12, 0.8, TECHO + 1.6, 0, 0, 6), N), C(caja(3.2, 0.12, 0.5, 0, TECHO + 2, 0, 0.05), ORO), C(bola(0.25, 0, TECHO + 2.05, 0, 8), CREMA)],
  vikingo: () => [C(domo(2.1, 0.8, TECHO - 0.15), "#9aa3ad"), C(cil(2.15, 2.15, 0.4, TECHO), ORO), ...[-1, 1].flatMap((s) => [C(new THREE.ConeGeometry(0.55, 1.5, 8).rotateZ(-s * 1.15).translate(s * 2.5, TECHO + 0.75, 0), CREMA), C(new THREE.ConeGeometry(0.36, 1.3, 8).rotateZ(-s * 0.2).translate(s * 3.15, TECHO + 1.6, 0), CREMA)])],
  antenas: () => [T(cil(1.5, 1.5, 0.3, TECHO + 0.05)), ...[-1, 1].flatMap((s) => [C(cil(0.11, 0.11, 2.1, 0, 0, 0, 6).rotateZ(-s * 0.32).translate(s * 1.1, TECHO + 1.1, 0), N), T(bola(0.46, s * 1.45, TECHO + 2.2, 0, 10))])],
  lana: () => [T(domo(2.15, 0.85, TECHO - 0.2)), C(cil(2.25, 2.25, 0.75, TECHO + 0.1).scale(1, 1, 0.85), CREMA), C(bola(0.72, 0, TECHO + 1.95, 0, 9), CREMA)],
  boina: () => [T(new THREE.SphereGeometry(2.4, 18, 9).scale(1, 0.32, 0.86).rotateZ(-0.16).translate(0.35, TECHO + 0.42, 0)), T(cil(0.12, 0.12, 0.5, TECHO + 1.3, 0.3, 0, 6))],
  cresta: () => [-1.6, -0.8, 0, 0.8, 1.5].map((z, i) => T(caja(0.75, 1.4 + (i % 2 ? 0.7 : 0.2) + (2 - Math.abs(i - 2)) * 0.3, 0.72, 0, TECHO + 0.65, z, 0.1))),
  brote: () => [C(cil(0.14, 0.18, 1.3, TECHO + 0.55, 0, 0, 6), "#5f7f3d"), ...[-1, 1].map((s) => C(new THREE.SphereGeometry(0.85, 10, 7).scale(1, 0.34, 0.6).rotateZ(s * 0.5).translate(s * 0.85, TECHO + 1.35, 0), "#86a85a"))],
  mono: () => [...[-1, 1].map((s) => T(new THREE.ConeGeometry(0.95, 1.7, 8).scale(1, 1, 0.55).rotateZ(s * Math.PI / 2).translate(s * 0.95, TECHO + 0.75, 0))), T(bola(0.45, 0, TECHO + 0.75, 0, 8))],
  capa: () => [T(caja(6.2, 4.3, 0.28, 0, 0, 0).rotateX(0.2).translate(0, 2.85, -2.3)), T(caja(5.6, 0.6, 0.7, 0, 4.85, -1.85, 0.2)), ...[-1, 1].map((s) => T(caja(0.5, 0.6, 3.9, s * 3.25, 4.75, -0.1, 0.2)))],
  mochila: () => [T(caja(4, 3.4, 1.5, 0, 3.2, -2.45, 0.5)), C(caja(2.8, 1.3, 0.5, 0, 2.5, -3.3, 0.2), CREMA), ...[-1, 1].map((s) => C(caja(0.55, 1.9, 0.3, s * 2.45, 2.25, 1.72, 0.1), "#7a4a2c"))],
  bufanda: () => [T(caja(7.1, 0.95, 3.85, 0, 1.95, 0, 0.4)), T(caja(1.05, 2, 0.45, 1.9, 1, 1.95, 0.15)), C(caja(1.08, 0.3, 0.5, 1.9, 0.55, 1.95, 0.08), CREMA), T(caja(1.05, 2.1, 0.45, -1.7, 1.15, -2.05, 0.15))],
  gafas: () => [...[-1, 1].flatMap((s) => [T(caja(1.9, 0.24, 0.26, s * 1.72, 4.95, 1.9, 0.05)), T(caja(1.9, 0.24, 0.26, s * 1.72, 3.2, 1.9, 0.05)), T(caja(0.24, 1.9, 0.26, s * 0.8, 4.08, 1.9, 0.05)), T(caja(0.24, 1.9, 0.26, s * 2.62, 4.08, 1.9, 0.05)), T(caja(0.2, 0.26, 3, s * 3.42, 4.4, 0.4, 0.05))]), T(caja(1.5, 0.24, 0.26, 0, 4.4, 1.9, 0.05))],
  cuello: () => [C(caja(6.95, 2.25, 3.65, 0, 2.2, 0, 0.45), "#17161a"), C(caja(7.02, 0.42, 3.72, 0, 3.2, 0, 0.2), "#26242b")],
  redondas: () => [...[-1, 1].flatMap((s) => [C(new THREE.TorusGeometry(1.06, 0.1, 8, 30).translate(s * 1.72, 4.05, 1.92), "#d9dce2"), C(caja(0.14, 0.14, 3, s * 3.42, 4.3, 0.4, 0.05), "#d9dce2"), C(caja(0.7, 0.14, 0.14, s * 3.1, 4.3, 1.88, 0.05), "#d9dce2")]), C(caja(1.4, 0.16, 0.16, 0, 4.3, 1.95, 0.05), "#d9dce2")],
  corbata: () => [T(caja(1.25, 0.5, 0.45, 0, 2.2, 1.85, 0.12)), T(caja(0.95, 1.35, 0.3, 0, 1.4, 1.85, 0.12))],
  corbatin: () => [...[-1, 1].map((s) => T(new THREE.ConeGeometry(0.72, 1.2, 8).scale(1, 1, 0.5).rotateZ(s * Math.PI / 2).translate(s * 0.7, 1.85, 1.95))), T(caja(0.5, 0.6, 0.5, 0, 1.85, 1.98, 0.12))],
  micro: () => [C(caja(0.4, 0.75, 0.75, 3.42, 3.9, 0.2, 0.12), N), C(caja(0.14, 0.14, 1.9, 3.42, 3.45, 1.1, 0.05), N), C(caja(0.95, 0.14, 0.14, 2.98, 3.4, 1.98, 0.05), N), C(bola(0.22, 2.5, 3.36, 2, 8), N)],
  delantal: () => [C(caja(4.6, 2.1, 0.26, 0, 2.2, 1.78, 0.12), CREMA), T(caja(1.7, 0.95, 0.24, 0, 1.95, 1.95, 0.1)), C(caja(7, 0.32, 3.75, 0, 2.9, 0, 0.12), CREMA)],
};
const CABEZA = ["gorra", "chistera", "audifonos", "casco", "chef", "birrete", "corona", "mago", "vaquero", "helice", "vikingo", "antenas", "lana", "boina", "cresta", "brote", "mono"], ESPALDA = ["capa", "mochila", "bufanda", null];
export const TINTES = ["#d64c3f", "#4f86c6", "#7fae5c", "#efb43f", "#a56cc1", "#3fae9f", "#f08fb4", "#f4efe6"];

const hechas = new Map(), une = (n) => { if (!hechas.has(n)) hechas.set(n, mergeGeometries(PRENDAS[n]())); return hechas.get(n); };
export const prenda = une;

/** Reparte un conjunto distinto a cada uno de los `n` del público. */
export function armario(n) {
  const vistos = new Set(), out = []; let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, de = (l) => l[Math.floor(az() * l.length)];
  while (out.length < n) { const a = CABEZA[(out.length * 7 + Math.floor(az() * 3)) % CABEZA.length], b = de(ESPALDA), t1 = de(TINTES), t2 = de(TINTES), k = `${a}|${b}|${t1}|${b ? t2 : ""}`; if (vistos.has(k)) continue; vistos.add(k); out.push([[a, t1], ...(b ? [[b, t2]] : [])]); }
  return out;
}

/** El Buddy de cada proyecto: su traje cuenta de qué va. */
export const ELENCO = {
  campuscontrol: [["cuello", "#17161a"], ["redondas", "#d9dce2"]], "campustech-hub": [["gorra", "#4f86c6"], ["mochila", "#efb43f"]], preseleccion: [["gafas", "#1d1a17"], ["corbata", "#4f86c6"]], "campus-libreria": [["boina", "#7fae5c"], ["gafas", "#8a4a2a"], ["bufanda", "#efb43f"]], mym: [["lana", "#f08fb4"], ["bufanda", "#a56cc1"]], cafeteria: [["chef", "#d64c3f"], ["delantal", "#3fae9f"]], "frescura-total-proyecto-java": [["casco", "#efb43f"], ["mochila", "#7fae5c"]], examenes: [["birrete", "#efb43f"]], carrera: [["helice", "#d64c3f"], ["capa", "#efb43f"]], videojuegos: [["audifonos", "#a56cc1"]], "taller-java": [["antenas", "#3fae9f"], ["corbatin", "#d64c3f"]], "libreria-jdbc-mvc": [["chistera", "#d64c3f"], ["corbatin", "#f4efe6"]], campustech: [["vaquero", "#a8703f"], ["bufanda", "#d64c3f"]], gastos: [["mago", "#4f86c6"], ["corbata", "#efb43f"]],
};
const fija = (g, c) => { g = g.clone(); const a = g.getAttribute("aCol"), t = g.getAttribute("aT"), q = new THREE.Color().setHex(parseInt(c.slice(1), 16), THREE.LinearSRGBColorSpace); for (let i = 0; i < t.count; i++) if (t.getX(i)) { a.setXYZ(i, q.r, q.g, q.b); t.setX(i, 0); } return g; };
const cuerpo = (g, c) => pinta(g.clone().scale(1 / E, 1 / E, 1 / E), c);
/** Un Buddy entero ya vestido, en una sola geometría con sus colores. Sin brazos, los lleva aparte para poder moverlos. */
export const vestido = (ropa, brazos = true, patas = true) => mergeGeometries([cuerpo(geoBuddy(false, brazos, patas), "#d97757"), cuerpo(geoOjos(), "#0d0a08"), ...ropa.map(([n, c]) => fija(une(n), c))]);
/** Un brazo suelto, con el origen en el hombro; el derecho sostiene el mando que pasa las láminas. */
export const brazo = (lado, manga) => mergeGeometries([C(caja(1.5, 1.2, 1.6, lado * 0.75, 0, 0, 0.35), "#d97757"), ...(manga ? [C(caja(1, 1.28, 1.68, lado * 0.45, 0, 0, 0.35), manga)] : []), ...(lado > 0 ? [C(caja(0.36, 1.1, 0.42, 1.35, 0.5, 0.75, 0.1), N), C(caja(0.2, 0.2, 0.1, 1.35, 0.85, 0.98, 0.04), "#e8504a")] : [])]);
/** Las patas por parejas; el pantalón es de quien estrena. */
export const patas = (k, color = "#d97757") => cuerpo(geoPatas(k), color);
/** De qué color van las mangas y el pantalón, si lleva. */
export const PANTALON = { campuscontrol: ["#17161a", "#4a6b96"] };
