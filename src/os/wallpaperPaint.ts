/**
 * El fondo del escritorio, pintado fuera del hilo principal. Un worker (`wallpaper.worker.ts`) lo pinta en un canvas fuera
 * de pantalla a la densidad real de la pantalla (hasta ~8,3 MP: una 4K entera) y devuelve un `ImageBitmap` que el canvas
 * del escritorio adopta sin copiarlo. A esa resolución el pintado lleva decenas de ms; en el worker no le quita ningún
 * cuadro a la página. Al pulsar una pantalla de la escena el fondo se encarga (`prepaintDesktop`) y se pinta mientras la
 * cámara vuela: cuando el escritorio se monta, ya está.
 *
 * Donde no hay worker con canvas fuera de pantalla (o no carga), `Wallpaper` pinta en el hilo principal como antes, con su
 * tope de ~2,4 MP.
 */
import { readPrefs } from "./prefs.ts";
import type { WallpaperId } from "./wallpapers.ts";

export type WallpaperJob = { id: WallpaperId; night: boolean; width: number; height: number; scale: number };
export type PaintRequest = { seq: number; job: WallpaperJob };
export type PaintReply = { seq: number; bitmap: ImageBitmap | null };

/** Tope de píxeles del canvas pintado en el hilo principal (cada repintado entra en un cuadro) y en el worker (una 4K). */
const MAIN_PIXELS = 2.4e6;
const WORKER_PIXELS = 8.3e6;
/** Lo que espera un fondo encargado de antemano a que lo recojan antes de soltarse. */
const KEEP_MS = 10_000;

/** Píxeles del canvas por píxel CSS: la densidad de la pantalla, sin pasar de 2 ni de `budget` píxeles en total. */
export function canvasScale(w: number, h: number, dpr: number, budget = MAIN_PIXELS): number {
  return Math.max(0.5, Math.min(dpr, 2, Math.sqrt(budget / Math.max(1, w * h))));
}

/** El encargo para un área de `w`×`h` px CSS; igual en el prepintado que en el escritorio (su clave tiene que coincidir). */
export function jobFor(id: WallpaperId, night: boolean, w: number, h: number, dpr: number): WallpaperJob {
  const scale = canvasScale(w, h, dpr, WORKER_PIXELS);
  return { id, night, width: Math.round(w * scale), height: Math.round(h * scale), scale };
}

const keyOf = (j: WallpaperJob) => `${j.id}|${j.night ? "noche" : "día"}|${j.width}x${j.height}`;

type Entry = { bitmap: ImageBitmap | null | undefined; done: Promise<ImageBitmap | null>; timer: number };

/** `undefined`: aún no se intentó crear; `null`: no hay (o dejó de haber) worker. */
let worker: Worker | null | undefined;
let seq = 0;
const replies = new Map<number, (bitmap: ImageBitmap | null) => void>();
/** Encargos aún sin recoger, por clave. */
const entries = new Map<string, Entry>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof ImageBitmapRenderingContext === "undefined") return null;
  try {
    const w = new Worker(new URL("./wallpaper.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<PaintReply>) => {
      const settle = replies.get(e.data.seq);
      replies.delete(e.data.seq);
      if (settle) settle(e.data.bitmap);
      else e.data.bitmap?.close();
    };
    // No cargó (o se cayó): lo pendiente y lo que venga se pinta en el hilo principal.
    w.onerror = () => {
      worker = null;
      w.terminate();
      for (const settle of replies.values()) settle(null);
      replies.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/** Suelta un encargo sin recoger (y su imagen, ya llegada o cuando llegue). */
function discard(key: string) {
  const entry = entries.get(key);
  if (!entry) return;
  entries.delete(key);
  window.clearTimeout(entry.timer);
  void entry.done.then((bitmap) => bitmap?.close());
}

function start(job: WallpaperJob): Entry | null {
  const key = keyOf(job);
  const known = entries.get(key);
  if (known) return known;
  const w = getWorker();
  if (!w) return null;
  const id = ++seq;
  const entry: Entry = { bitmap: undefined, done: Promise.resolve(null), timer: 0 };
  entry.done = new Promise((resolve) => {
    replies.set(id, (bitmap) => {
      entry.bitmap = bitmap;
      resolve(bitmap);
    });
  });
  w.postMessage({ seq: id, job } satisfies PaintRequest);
  entries.set(key, entry);
  return entry;
}

/**
 * Encarga el fondo del escritorio (el elegido en Ajustes, de día o de noche) a la medida de la ventana, para que esté
 * pintado cuando el escritorio se monte. Guarda uno solo: otro encargo suelta el anterior, y si nadie lo recoge en
 * `KEEP_MS`, también se suelta.
 */
export function prepaintDesktop(night: boolean): void {
  const job = jobFor(readPrefs().wallpaper, night, window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  const key = keyOf(job);
  for (const k of [...entries.keys()]) if (k !== key) discard(k);
  const entry = start(job);
  if (!entry) return;
  window.clearTimeout(entry.timer);
  entry.timer = window.setTimeout(() => discard(key), KEEP_MS);
}

/**
 * Recoge el fondo `job` (y lo encarga si no lo estaba): el `ImageBitmap` si ya está pintado, una promesa si está en curso,
 * o `null` si no hay worker o falló (entonces se pinta en el hilo principal). Quien lo recoge es su dueño: lo pasa a un
 * canvas o lo cierra. Lo demás encargado y sin recoger se suelta.
 */
export function takePaint(job: WallpaperJob): ImageBitmap | Promise<ImageBitmap | null> | null {
  const key = keyOf(job);
  for (const k of [...entries.keys()]) if (k !== key) discard(k);
  const entry = start(job);
  if (!entry) return null;
  entries.delete(key);
  window.clearTimeout(entry.timer);
  return entry.bitmap !== undefined ? entry.bitmap : entry.done;
}
