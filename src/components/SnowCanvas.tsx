/**
 * La nevada en un lienzo (ver `@/lib/snow-canvas`): `PageSnow` (XmasDecor) la usa para el resto de la página y `HeroSnow`,
 * aquí, para el hero. Solo dibuja mientras `active` y la pestaña está a la vista; con movimiento reducido pinta un único
 * cuadro quieto. El lienzo mide lo que ocupa en pantalla, nunca más que la vista, y sin `active` se queda en 1 × 1 px: la
 * nevada que no se ve no ocupa memoria.
 */
import { useEffect, useRef, useState } from "react";
import { useBuddyMotion } from "@/buddy/BuddyProvider";
import { isChristmasSeason } from "@/lib/season";
import { HERO_SNOW, createSnowPainter } from "@/lib/snow-canvas";
import type { SnowLayerSpec } from "@/lib/snow-canvas";

type Props = { specs: SnowLayerSpec[]; originX: number; active: boolean; still: boolean; className?: string };

export function SnowCanvas({ specs, originX, active, still, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const stillRef = useRef(still);
  stillRef.current = still;
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const painter = createSnowPainter(canvas, specs, originX);
    const t0 = performance.now();
    let raf = 0;
    let size: { w: number; h: number } | null = null;
    let held = false;
    const now = () => (stillRef.current ? 0 : (performance.now() - t0) / 1000);
    const frame = () => {
      raf = 0;
      if (!activeRef.current) return;
      painter.draw(now(), stillRef.current);
      if (activeRef.current && !stillRef.current && !document.hidden) raf = requestAnimationFrame(frame);
    };
    /** Con `active`, el lienzo a su tamaño y en marcha; sin él, en 1 × 1 px. */
    const start = () => {
      if (!activeRef.current) {
        if (held) return;
        held = true;
        cancelAnimationFrame(raf);
        raf = 0;
        painter.release();
        return;
      }
      if (held && size) {
        held = false;
        painter.resize(size.w, size.h);
        painter.draw(now(), stillRef.current);
      }
      if (raf === 0) raf = requestAnimationFrame(frame);
    };
    kick.current = start;
    const ro = new ResizeObserver(([e]) => {
      if (!e) return;
      size = { w: e.contentRect.width, h: e.contentRect.height };
      held = false;
      painter.resize(size.w, size.h);
      painter.draw(now(), stillRef.current);
      start();
    });
    ro.observe(canvas);
    document.addEventListener("visibilitychange", start);
    return () => {
      ro.disconnect();
      document.removeEventListener("visibilitychange", start);
      cancelAnimationFrame(raf);
      kick.current = () => {};
    };
  }, [specs, originX]);

  useEffect(() => {
    kick.current();
  }, [active, still]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/**
 * Nieve del hero, detrás de su contenido. La capa ocupa todo el hero, pero el lienzo va `sticky` arriba y mide como mucho
 * una pantalla: aunque el hero sea más alto, nunca se pinta más que lo que se ve. Se detiene cuando el hero sale de la
 * vista y mientras la escena 3D tapa la ventana entera (`html[data-scene-covered]`).
 */
export function HeroSnow() {
  const season = isChristmasSeason();
  const { reducedMotion } = useBuddyMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const io = new IntersectionObserver(([e]) => setInView(e ? e.isIntersecting : true));
    io.observe(wrap);
    const html = document.documentElement;
    const read = () => setCovered(html.hasAttribute("data-scene-covered"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(html, { attributes: true, attributeFilter: ["data-scene-covered"] });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [season]);

  if (!season) return null;
  return (
    <div ref={wrapRef} className="xmas-hero-snow" aria-hidden="true">
      <SnowCanvas specs={HERO_SNOW} originX={-20} active={inView && !covered} still={reducedMotion} />
    </div>
  );
}
