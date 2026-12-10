/**
 * Worker del fondo del escritorio: pinta el paisaje pedido en un canvas fuera de pantalla y devuelve la imagen como
 * `ImageBitmap` transferida (sin copiarla). Ver `wallpaperPaint.ts`.
 */
import { paintWallpaper } from "./wallpapers";
import type { PaintRequest, PaintReply } from "./wallpaperPaint";

self.onmessage = (e: MessageEvent<PaintRequest>) => {
  const { seq, job } = e.data;
  let reply: PaintReply = { seq, bitmap: null };
  try {
    const canvas = new OffscreenCanvas(job.width, job.height);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx) {
      paintWallpaper(ctx, job.width, job.height, job.id, job.night, { scale: job.scale });
      reply = { seq, bitmap: canvas.transferToImageBitmap() };
    }
  } catch {
    // Sin imagen: el escritorio lo pinta en el hilo principal.
  }
  self.postMessage(reply, { transfer: reply.bitmap ? [reply.bitmap] : [] });
};
