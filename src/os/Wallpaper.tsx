/**
 * Fondo del escritorio: el paisaje elegido (`wallpapers.ts`) pintado en un canvas a la medida de la pantalla, de día o de
 * noche según la apariencia. Lo pinta un worker a la densidad real de la pantalla (`wallpaperPaint.ts`) y su imagen pasa
 * al canvas sin copiarse; al entrar desde la escena ya viene pintado. Al cambiar de paisaje o de apariencia el nuevo entra
 * en otro canvas con un fundido sobre el anterior (solo `opacity`, y sin fundido con movimiento reducido); al cambiar el
 * tamaño se vuelve a pintar, con un respiro para no repintar en cada paso de un arrastre. Sin worker se pinta en el hilo
 * principal, como antes. Encima, de noche, una docena de estrellas titilan por CSS. Es decorativo: `aria-hidden`.
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import type { CSSProperties } from "react";
import { prefersReducedMotion } from "./hooks";
import { canvasScale, jobFor, takePaint } from "./wallpaperPaint";
import type { WallpaperId } from "./wallpapers";
import { paintWallpaper, twinkles } from "./wallpapers";

const dpr = () => window.devicePixelRatio || 1;

export function Wallpaper({ id, night }: { id: WallpaperId; night: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const painted = useRef(false);
  const size = useRef({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let live = true;
    /** El canvas nuevo entra (con fundido si `fade` y ya había otro) y los anteriores se van. */
    const show = (canvas: HTMLCanvasElement, fade: boolean) => {
      const old = Array.from(host.children);
      host.appendChild(canvas);
      if (fade && old.length > 0 && !prefersReducedMotion()) {
        canvas
          .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease" })
          .finished.then(
            () => old.forEach((o) => o.remove()),
            () => undefined,
          );
      } else {
        old.forEach((o) => o.remove());
      }
    };
    const fresh = (width: number, height: number) => {
      const canvas = document.createElement("canvas");
      canvas.className = "os-wp-canvas";
      canvas.width = width;
      canvas.height = height;
      return canvas;
    };
    /** La imagen pintada en el worker pasa al canvas tal cual (sin copiarla). */
    const adopt = (bitmap: ImageBitmap, fade: boolean): boolean => {
      const canvas = fresh(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("bitmaprenderer", { alpha: false });
      if (!ctx) {
        bitmap.close();
        return false;
      }
      ctx.transferFromImageBitmap(bitmap);
      show(canvas, fade);
      return true;
    };
    /** Sin worker: se pinta aquí, en el hilo principal, con su tope de píxeles (`canvasScale`). */
    const paintHere = (w: number, h: number, fade: boolean) => {
      const scale = canvasScale(w, h, dpr());
      const canvas = fresh(Math.round(w * scale), Math.round(h * scale));
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;
      paintWallpaper(ctx, canvas.width, canvas.height, id, night, { scale });
      show(canvas, fade);
    };
    // Tamaño de maquetación (`clientWidth`), no el de pantalla: durante el zoom de entrada el escritorio va escalado.
    const paint = (fade: boolean) => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w < 2 || h < 2) return;
      size.current = { w, h };
      const got = takePaint(jobFor(id, night, w, h, dpr()));
      if (got === null) {
        paintHere(w, h, fade);
        return;
      }
      if (!(got instanceof Promise)) {
        if (!adopt(got, fade)) paintHere(w, h, fade);
        return;
      }
      // Aún en el worker. Si no hay ningún fondo a la vista (el escritorio se abrió sin encargo previo, o el encargo no
      // llegó a tiempo), se pinta ya aquí, como siempre, y la imagen del worker (la misma, más nítida) lo sustituye sin
      // fundido. Si ya había uno, se queda hasta que llegue el nuevo.
      const empty = !host.firstElementChild;
      if (empty) paintHere(w, h, false);
      void got.then((bitmap) => {
        const current = live && size.current.w === w && size.current.h === h;
        if (!current) {
          bitmap?.close();
          return;
        }
        if (bitmap && adopt(bitmap, fade && !empty)) return;
        if (!empty) paintHere(w, h, fade);
      });
    };
    paint(painted.current);
    painted.current = true;

    let timer = 0;
    const ro = new ResizeObserver(() => {
      if (host.clientWidth === size.current.w && host.clientHeight === size.current.h) return;
      // La primera vez que tiene tamaño (el escritorio se monta con el diálogo aún cerrado y se abre justo después) se pinta
      // ya, en el cuadro en que aparece: con la espera de abajo el fondo asomaba de golpe 140 ms después, a mitad de la
      // entrada por la pantalla.
      if (!host.firstElementChild) {
        paint(false);
        return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => paint(false), 140);
    });
    ro.observe(host);
    return () => {
      live = false;
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, [id, night]);

  const stars = useMemo(() => twinkles(id), [id]);

  return (
    <div className="os-wallpaper" aria-hidden="true" data-wallpaper={id}>
      <div ref={hostRef} className="os-wp-paint" />
      <div className="os-wp-twinkles">
        {stars.map((s, i) => (
          <span
            key={i}
            className="os-wp-twinkle"
            style={{ left: `${s.x}%`, top: `${s.y}%`, "--tw": `${s.size}px`, animationDelay: `${s.delay}s` } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

/** Miniatura de un fondo para los selectores (Centro de Control y Ajustes): el mismo pintor, sin grano. */
export function WallpaperThumb({ id, night }: { id: WallpaperId; night: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, c.clientWidth || 112);
    const h = Math.max(1, c.clientHeight || 70);
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    const ctx = c.getContext("2d", { alpha: false });
    if (ctx) paintWallpaper(ctx, c.width, c.height, id, night, { scale: 1, grain: false });
  }, [id, night]);
  return <canvas ref={ref} className="os-wp-thumb" aria-hidden="true" />;
}
