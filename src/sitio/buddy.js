// Buddy en volumen: cuerpo, brazos y cuatro patas; en la cara, solo dos ojos cuadrados y negros.
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const E = 0.2; // 1 unidad del pixel art = 0.2 de la escena
const caja = (w, h, d, x, y, z, r = 0.3, s = 2) => new RoundedBoxGeometry(w * E, h * E, d * E, s, r * E).translate(x * E, y * E, z * E);

/** `sentado` deja las patas fuera: en la butaca no se ven. */
export function geoBuddy(sentado, brazos = true, patas = true) {
  const p = [caja(6.7, 4.5, 3.4, 0, 3.4, 0, 0.55, sentado ? 2 : 4)];
  if (brazos) p.push(caja(1.3, 1.25, 1.7, -3.7, 3, 0, 0.35, 1), caja(1.3, 1.25, 1.7, 3.7, 3, 0, 0.35, 1));
  if (!sentado && patas) for (const x of [-2.6, -1.35, 1.35, 2.6]) p.push(caja(0.78, 1.7, 1.2, x, 0.85, 0, 0.2, 2));
  return mergeGeometries(p);
}
geoBuddy.butaca = () => mergeGeometries([caja(8.3, 4.6, 1.2, 0, 2.5, 2.9, 0.55, 2), caja(8, 1.6, 5, 0, 1.2, 0.2, 0.4, 1), caja(0.9, 3, 4.6, -4.6, 2.2, 0.4, 0.4, 1), caja(0.9, 3, 4.6, 4.6, 2.2, 0.4, 0.4, 1)]);
export const geoOjos = () => mergeGeometries([caja(0.62, 0.84, 0.2, -1.72, 4.05, 1.7, 0.03, 1), caja(0.62, 0.84, 0.2, 1.72, 4.05, 1.7, 0.03, 1)]);
/** Dos patas en diagonal, con el origen en la cadera: así dan el paso por turnos. */
export const CADERA = 1.65 * E;
export const geoPatas = (k) => mergeGeometries((k ? [-1.35, 2.6] : [-2.6, 1.35]).map((x) => caja(0.78, 1.7, 1.2, x, 0.85 - 1.65, 0, 0.2, 2)));
