/**
 * Preferencias del escritorio que se recuerdan entre visitas: el fondo, el brillo, el volumen y «No molestar». Van juntas
 * en `localStorage` (`os.prefs`); si no hay almacenamiento (modo privado estricto, cuota llena) duran solo la visita. La
 * apariencia clara u oscura no está aquí: es la misma de la escena 3D y la guarda ella.
 *
 * Solo lógica, sin DOM: `parsePrefs` acepta cualquier cosa y devuelve siempre unas preferencias válidas (se prueba con
 * `node --test`).
 */
import type { WallpaperId } from "./wallpapers.ts";
import { DEFAULT_WALLPAPER, isWallpaper } from "./wallpapers.ts";

export type OsPrefs = {
  wallpaper: WallpaperId;
  /** Brillo de la pantalla, en % (de `MIN_BRIGHTNESS` a 100). */
  brightness: number;
  /** Volumen de los sonidos, en % (0: en silencio, como llega por defecto). */
  volume: number;
  /** «No molestar»: sin avisos. */
  dnd: boolean;
};

/** Por debajo de esto la pantalla se volvería ilegible. */
export const MIN_BRIGHTNESS = 35;

export const DEFAULT_PREFS: OsPrefs = { wallpaper: DEFAULT_WALLPAPER, brightness: 100, volume: 0, dnd: false };

const KEY = "os.prefs";

const clampInt = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : fallback;

export function parsePrefs(raw: string | null | undefined): OsPrefs {
  if (!raw) return DEFAULT_PREFS;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (!o || typeof o !== "object") return DEFAULT_PREFS;
  const p = o as Record<string, unknown>;
  return {
    wallpaper: isWallpaper(p.wallpaper) ? p.wallpaper : DEFAULT_PREFS.wallpaper,
    brightness: clampInt(p.brightness, MIN_BRIGHTNESS, 100, DEFAULT_PREFS.brightness),
    volume: clampInt(p.volume, 0, 100, DEFAULT_PREFS.volume),
    dnd: p.dnd === true,
  };
}

export function readPrefs(): OsPrefs {
  try {
    return parsePrefs(window.localStorage.getItem(KEY));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(p: OsPrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: valen solo durante la visita */
  }
}

/** Opacidad del velo negro que hace de brillo: 0 a pleno brillo y algo más de la mitad en el mínimo. */
export function dimOpacity(brightness: number): number {
  const b = Math.min(100, Math.max(MIN_BRIGHTNESS, Number.isFinite(brightness) ? brightness : 100));
  return Math.round(((100 - b) / 100) * 0.85 * 1000) / 1000;
}
