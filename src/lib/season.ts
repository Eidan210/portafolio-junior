/**
 * Temporada navideña: una sola regla para toda la capa de Navidad (gorro de Buddy, favicon y atributo de
 * <html>). Es noviembre y diciembre según la fecha LOCAL del visitante. La misma regla va escrita a mano en
 * index.html y en public/404.html, que se ejecutan sin módulos: si cambia aquí, cambia también allí.
 */

/** `getMonth()` cuenta desde 0 (enero): noviembre es 10 y diciembre 11. */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 10 || month === 11;
}
