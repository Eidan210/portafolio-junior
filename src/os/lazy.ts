/**
 * Carga perezosa del escritorio: su código (y su CSS) solo se descargan cuando alguien entra al computador. Pasar el
 * cursor por una pantalla (o enfocarla) lo precarga, así que el clic casi nunca espera.
 *
 * `React.lazy` suspende siempre en su primer render, aunque el código ya esté descargado (su promesa se cumple un instante
 * después), y React 19 retiene 300 ms el contenido que sustituye a un `fallback` recién mostrado: con la escena, la cámara
 * llegaba a la pantalla y se quedaba quieta ese tiempo antes de atravesarla. Por eso quien abre el escritorio elige con
 * `escritorioView()` qué pintar: el componente ya cargado (sin suspender) o, si aún no llegó, `LazyEscritorio`. Se elige
 * al abrir y se guarda con el estado del escritorio: cambiar de uno a otro con el escritorio abierto lo volvería a montar.
 */
import { lazy } from "react";

type Mod = typeof import("./Escritorio");

let loaded: Mod["default"] | null = null;
let pending: Promise<Mod> | null = null;

/** Una sola descarga para todos (si falla, la siguiente vez se vuelve a intentar). */
const load = (): Promise<Mod> =>
  (pending ??= import("./Escritorio").then(
    (m) => {
      loaded = m.default;
      return m;
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  ));

export const LazyEscritorio = lazy(load);

/** Lo que pinta el escritorio: el componente si ya está descargado o, si no, el perezoso (que suspende hasta tenerlo). */
export type EscritorioView = Mod["default"] | typeof LazyEscritorio;

export function escritorioView(): EscritorioView {
  return loaded ?? LazyEscritorio;
}

/** Precarga sin esperar (al pasar el cursor o enfocar): un fallo de red aquí no es un error, se reintenta al abrir. */
export function preloadEscritorio(): void {
  load().catch(() => undefined);
}

/** Se cumple cuando el escritorio ya puede pintarse sin suspender (o falló la descarga: entonces lo intenta el perezoso). */
export function escritorioReady(): Promise<void> {
  return load().then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Encarga ya el fondo del escritorio (ver `wallpaperPaint.ts`): un worker lo pinta mientras la cámara vuela hacia la
 * pantalla y, al montarse el escritorio, ya está.
 */
export function prepaintEscritorio(night: boolean): void {
  import("./wallpaperPaint").then(
    (m) => m.prepaintDesktop(night),
    () => undefined,
  );
}
