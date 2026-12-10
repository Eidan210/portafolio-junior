import type { WallpaperId } from "./wallpapers.ts";
import type { AppId, Size } from "./wm.ts";

/** Lo que el escritorio ofrece a cada aplicación (y a la terminal): abrir otras, cambiar la apariencia, salir. */
export type OsApi = {
  open: (app: AppId, arg?: string) => void;
  /** Cierra la ventana de esa app (en móvil, vuelve al inicio). */
  close: (key: string) => void;
  /** Sale del escritorio y vuelve a la escena. */
  leave: () => void;
  night: boolean;
  setNight: (night: boolean) => void;
  /** Preferencias del Centro de Control (se recuerdan: `prefs.ts`). */
  wallpaper: WallpaperId;
  setWallpaper: (id: WallpaperId) => void;
  /** Brillo y volumen, en %. */
  brightness: number;
  setBrightness: (pct: number) => void;
  volume: number;
  setVolume: (pct: number) => void;
  /** «No molestar»: sin avisos. */
  dnd: boolean;
  setDnd: (on: boolean) => void;
  /** Abre la Terminal y ejecuta una orden en ella. */
  runInTerminal: (command: string) => void;
  /** Pantalla estrecha: las apps ocupan toda la pantalla (versión «teléfono»). */
  narrow: boolean;
  /** Momento de entrada al escritorio (ms), para `uptime`. */
  startedAt: number;
};

/** Rectángulo en px del viewport. */
export type PortalBox = { x: number; y: number; w: number; h: number };

/**
 * Entrar «a través» de una pantalla de la escena 3D. La cámara ya la tiene encuadrada: el escritorio aparece en el
 * rectángulo donde se ve y lo sigue, cuadro a cuadro, mientras la cámara la atraviesa; al salir, la cámara retrocede y el
 * escritorio vuelve a caber en la pantalla. Sin escena (o con movimiento reducido) no hay portal.
 */
export type Portal = {
  /** Dónde se ve la pantalla con la cámara encuadrándola. */
  rect: () => PortalBox | null;
  /**
   * Atravesar la pantalla en `ms`: `frame` recibe en cada cuadro dónde se ve y los ms que lleva el vuelo (el mismo reloj
   * que mueve la cámara, que empieza en su primer cuadro); resuelve al llegar.
   */
  enter: (ms: number, frame: (r: PortalBox, elapsed: number) => void) => Promise<void>;
  /** Volver a encuadrarla desde dentro, igual. */
  leave: (ms: number, frame: (r: PortalBox, elapsed: number) => void) => Promise<void>;
};

/** Tamaño inicial de cada ventana en el escritorio de pantalla ancha. */
export const APP_SIZES: Record<AppId, Size> = {
  proyectos: { w: 860, h: 540 },
  terminal: { w: 720, h: 470 },
  notas: { w: 760, h: 500 },
  correo: { w: 580, h: 540 },
  acerca: { w: 560, h: 620 },
  github: { w: 880, h: 600 },
  ajustes: { w: 700, h: 470 },
  ficha: { w: 780, h: 600 },
};

/** Las apps que tienen icono en el dock y en el inicio del móvil, en orden. */
export const DOCK_APPS = ["proyectos", "terminal", "notas", "correo", "github", "acerca", "ajustes"] as const satisfies readonly AppId[];
