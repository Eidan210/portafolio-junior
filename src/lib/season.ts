/**
 * Decoración del portafolio: Navidad, Halloween o Normal. El visitante la elige en la isla (`ThemePicker`) y se guarda
 * en `localStorage`; si nunca eligió, va por la fecha LOCAL: octubre es Halloween, noviembre y diciembre Navidad y el
 * resto del año Normal.
 *
 * `?deco=` en la dirección la elige (y la recuerda), para compartir un enlace con cada tema.
 *
 * Se decide una vez por carga de página, como el idioma: el script de index.html (y el de public/404.html) la lee antes
 * del primer pintado y deja en <html> `data-deco` (siempre) y `data-season` (solo con Navidad o Halloween), y cambia el
 * favicon. Cambiar de decoración recarga la página en la misma sección: así cada módulo la lee una sola vez (el gorro de
 * Clawd, la escena 3D, las frases de Buddy) y en el iPhone no quedan lienzos ni texturas del tema anterior en memoria.
 * Las reglas de aquí van escritas a mano en esos dos scripts: si cambian aquí, cambian también allí.
 */

export type Deco = "xmas" | "halloween" | "normal";

export const DECOS: readonly Deco[] = ["xmas", "halloween", "normal"];

/** Clave de la preferencia guardada. */
export const DECO_KEY = "portafolio.deco";

const SKIP_INTRO = "portafolio.skip-intro";

export const isDeco = (v: unknown): v is Deco => v === "xmas" || v === "halloween" || v === "normal";

/** `getMonth()` cuenta desde 0 (enero): noviembre es 10 y diciembre 11. */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 10 || month === 11;
}

/** La decoración de una fecha, cuando el visitante no eligió ninguna: octubre Halloween, nov–dic Navidad, si no Normal. */
export function defaultDeco(date: Date = new Date()): Deco {
  if (isChristmasSeason(date)) return "xmas";
  return date.getMonth() === 9 ? "halloween" : "normal";
}

/** Regla completa, pura para poder testearla: la elegida si es válida; si no, la de la fecha. */
export function resolveDeco(saved: string | null | undefined, date: Date = new Date()): Deco {
  return isDeco(saved) ? saved : defaultDeco(date);
}

/** La decoración de esta carga de página: la que dejó el script de index.html en <html>, o la regla si no está. */
export function activeDeco(): Deco {
  if (typeof document === "undefined") return defaultDeco();
  const set = document.documentElement.getAttribute("data-deco");
  if (isDeco(set)) return set;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(DECO_KEY);
  } catch {
    /* sin almacenamiento */
  }
  return resolveDeco(saved);
}

/** Si esta carga lleva la decoración de Navidad (la elegida o, sin elegir, la de noviembre y diciembre). */
export const isXmasDeco = (): boolean => activeDeco() === "xmas";

/** Si esta carga lleva la decoración de Halloween. */
export const isHalloweenDeco = (): boolean => activeDeco() === "halloween";

/**
 * Cambia de decoración: la guarda y recarga en la misma sección, sin repetir la intro. Quita `?deco=` de la dirección
 * (si no, mandaría sobre la elegida) y recarga siempre: cambiar solo el `#` no vuelve a cargar la página.
 */
export function switchDeco(next: Deco, section?: string | null): void {
  if (next === activeDeco()) return;
  try {
    window.localStorage.setItem(DECO_KEY, next);
    window.sessionStorage.setItem(SKIP_INTRO, "1");
  } catch {
    /* sin almacenamiento no se puede recordar: se queda la de la fecha */
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("deco");
  if (section) url.hash = section;
  window.history.replaceState(window.history.state, "", url);
  window.location.reload();
}
