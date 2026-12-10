/**
 * Una ventana del escritorio: barra de título con el semáforo (cerrar, minimizar, ampliar), arrastre por la barra, ocho
 * asas para cambiar el tamaño y las animaciones de abrir (crece desde el lado del dock), minimizar (se estrecha y se
 * hunde en su icono del dock), ampliar y restaurar (FLIP: la ventana ya está en su sitio nuevo y una transformación la
 * lleva del rectángulo viejo al nuevo) y cerrar. La posición y el tamaño los lleva el gestor (`wm.ts`); aquí solo se
 * traducen los gestos en acciones.
 *
 * Todas las animaciones son de `transform` y `opacity` (el compositor las mueve sin repintar) con la misma curva de
 * muelle, `SPRING`. Usan la Web Animations API, que el CSS global de «menos movimiento» no apaga: se consulta la
 * preferencia a mano (`prefersReducedMotion`).
 */
import { memo, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { Dispatch, PointerEvent as RPE, ReactNode } from "react";
import { osCopy } from "@/data/os-copy";
import { prefersReducedMotion, SPRING } from "./hooks";
import { playCue } from "./sound";
import type { Area, Win, WmAction } from "./wm.ts";
import { MIN_SIZE } from "./wm.ts";

export type WinHandle = { minimize: () => void; close: () => void; /** Se está cerrando (su animación no ha terminado): Esc ya no cuenta con ella. */ isClosing: () => boolean };
type Point = { x: number; y: number };

type Props = {
  win: Win;
  title: string;
  active: boolean;
  area: Area;
  dispatch: Dispatch<WmAction>;
  register: (key: string, handle: WinHandle | null) => void;
  /** Centro (en pantalla) del icono del dock de donde nace la ventana y adonde vuela al minimizarse. */
  dockPoint: (win: Win) => Point | null;
  children: ReactNode;
};

/**
 * Lo más que tarda en irse una ventana que se cierra (su animación dura 240 ms). La animación solo avanza cuando el
 * navegador pinta, y sin GPU o con la máquina cargada puede pasar segundos sin pintar: a este tiempo se termina de golpe.
 */
const CLOSE_MAX_MS = 1000;

const DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
type Dir = (typeof DIRS)[number];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Sigue un gesto de arrastre con el puntero capturado; `onMove` recibe el desplazamiento desde el inicio, a un cuadro por frame. */
function track(e: RPE<HTMLElement>, onMove: (dx: number, dy: number) => void, onEnd?: () => void) {
  const el = e.currentTarget;
  const sx = e.clientX;
  const sy = e.clientY;
  let lx = sx;
  let ly = sy;
  let raf = 0;
  el.setPointerCapture(e.pointerId);
  const flush = () => {
    raf = 0;
    onMove(lx - sx, ly - sy);
  };
  const move = (ev: PointerEvent) => {
    lx = ev.clientX;
    ly = ev.clientY;
    if (!raf) raf = window.requestAnimationFrame(flush);
  };
  const end = () => {
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", end);
    el.removeEventListener("pointercancel", end);
    if (raf) {
      window.cancelAnimationFrame(raf);
      flush();
    }
    onEnd?.();
  };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

/**
 * Minimizar: la ventana se estrecha hacia su base mientras baja y acaba del tamaño del icono, encima de él (un «genio»
 * hecho solo con `transform`). Al revés, es la vuelta desde el dock.
 */
function genie(el: HTMLElement, to: Point): Keyframe[] {
  const r = el.getBoundingClientRect();
  const dx = to.x - (r.left + r.width / 2);
  const dy = to.y + 18 - r.bottom;
  const sx = Math.min(1, 46 / Math.max(1, r.width));
  const sy = Math.min(1, 40 / Math.max(1, r.height));
  const o = "50% 100%";
  return [
    { offset: 0, transformOrigin: o, transform: "translate(0px, 0px) scale(1, 1)", opacity: 1 },
    { offset: 0.4, transformOrigin: o, transform: `translate(${(dx * 0.3).toFixed(1)}px, ${(dy * 0.16).toFixed(1)}px) scale(${Math.max(sx, 0.52).toFixed(3)}, 0.9)` },
    { offset: 0.8, opacity: 1 },
    { offset: 1, transformOrigin: o, transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0 },
  ];
}

/** Abrir: crece desde el borde más cercano al icono de su app (o desde abajo, sin él), con un fundido corto. */
function opening(el: HTMLElement, from: Point | null): Keyframe[] {
  const r = el.getBoundingClientRect();
  const ox = from && r.width ? clamp((from.x - r.left) / r.width, 0.15, 0.85) : 0.5;
  const o = `${(ox * 100).toFixed(1)}% 100%`;
  return [
    { transformOrigin: o, transform: "translateY(16px) scale(0.9)", opacity: 0 },
    { transformOrigin: o, transform: "none", opacity: 1 },
  ];
}

const GLYPHS = {
  r: "M3.6 3.6l4.8 4.8M8.4 3.6L3.6 8.4",
  y: "M2.8 6h6.4",
  g: "M6 2.8v6.4M2.8 6h6.4",
} as const;

/** El glifo de cada luz del semáforo (×, −, +): solo se ve al pasar el cursor por el semáforo o con el foco. */
function LightGlyph({ c }: { c: keyof typeof GLYPHS }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d={GLYPHS[c]} />
    </svg>
  );
}

function WindowImpl({ win, title, active, area, dispatch, register, dockPoint, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef({ win, area, dockPoint });
  live.current = { win, area, dockPoint };
  const key = win.key;
  const closing = useRef(false);
  const closeCap = useRef(0);
  useEffect(() => () => window.clearTimeout(closeCap.current), []);

  const minimize = useCallback(() => {
    const el = ref.current;
    const to = live.current.dockPoint(live.current.win);
    playCue("minimize");
    if (!el || !to || prefersReducedMotion()) {
      dispatch({ type: "minimize", key });
      return;
    }
    const anim = el.animate(genie(el, to), { duration: 560, easing: SPRING, fill: "forwards" });
    anim.finished
      .then(() => {
        // Oculta antes de soltar la animación: así no hay un cuadro con la ventana de vuelta en su sitio.
        el.style.visibility = "hidden";
        anim.cancel();
        dispatch({ type: "minimize", key });
      })
      .catch(() => {});
  }, [dispatch, key]);

  const close = useCallback(() => {
    const el = ref.current;
    if (!closing.current) playCue("close");
    if (!el || prefersReducedMotion()) {
      dispatch({ type: "close", key });
      return;
    }
    if (closing.current) return;
    closing.current = true;
    const anim = el.animate(
      [
        { transformOrigin: "50% 50%", transform: "scale(1)", opacity: 1 },
        { transformOrigin: "50% 50%", transform: "scale(0.92)", opacity: 0 },
      ],
      { duration: 240, easing: SPRING, fill: "forwards" },
    );
    closeCap.current = window.setTimeout(() => {
      if (anim.playState === "running") anim.finish();
    }, CLOSE_MAX_MS);
    anim.finished
      .then(() => dispatch({ type: "close", key }))
      .catch(() => {
        closing.current = false;
      })
      .finally(() => window.clearTimeout(closeCap.current));
  }, [dispatch, key]);

  useEffect(() => {
    register(key, { minimize, close, isClosing: () => closing.current });
    return () => register(key, null);
  }, [register, key, minimize, close]);

  // Abrir: la ventana crece desde el lado de su icono en el dock.
  useLayoutEffect(() => {
    const el = ref.current;
    playCue("open");
    if (!el || prefersReducedMotion()) return;
    el.animate(opening(el, live.current.dockPoint(live.current.win)), { duration: 460, easing: SPRING });
    // Solo al montarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restaurar una ventana minimizada: vuelve desde el dock por el mismo camino.
  const wasMin = useRef(win.min);
  useLayoutEffect(() => {
    const el = ref.current;
    if (wasMin.current && !win.min && el) {
      el.style.visibility = "";
      const from = live.current.dockPoint(live.current.win);
      if (from && !prefersReducedMotion()) {
        el.animate(genie(el, from).reverse().map((k) => ({ ...k, offset: 1 - (k.offset as number) })), { duration: 520, easing: SPRING });
      }
    }
    wasMin.current = win.min;
  }, [win.min]);

  // Ampliar y restaurar (también desde el menú Ventana o al ajustarse al área): FLIP desde el rectángulo de antes.
  const geo = useRef({ x: win.x, y: win.y, w: win.w, h: win.h, max: win.max });
  useLayoutEffect(() => {
    const before = geo.current;
    geo.current = { x: win.x, y: win.y, w: win.w, h: win.h, max: win.max };
    const el = ref.current;
    if (before.max === win.max || !el || win.min || prefersReducedMotion() || !win.w || !win.h) return;
    const sx = before.w / win.w;
    const sy = before.h / win.h;
    el.animate(
      [
        { transformOrigin: "0 0", transform: `translate(${before.x - win.x}px, ${before.y - win.y}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: 440, easing: SPRING },
    );
  }, [win.x, win.y, win.w, win.h, win.max, win.min]);

  const toggleMax = () => dispatch({ type: "toggleMax", key, area: live.current.area });

  const startDrag = (e: RPE<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const { win: w, area: a } = live.current;
    if (w.max) return;
    const start = { x: w.x, y: w.y };
    const el = ref.current;
    track(
      e,
      (dx, dy) => {
        if (el && (dx || dy)) el.dataset.drag = "";
        dispatch({ type: "move", key, x: start.x + dx, y: start.y + dy, area: a });
      },
      () => {
        if (el) delete el.dataset.drag;
      },
    );
  };

  const startResize = (dir: Dir) => (e: RPE<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const { win: w, area: a } = live.current;
    if (w.max) return;
    const s = { x: w.x, y: w.y, w: w.w, h: w.h };
    track(e, (dx, dy) => {
      let { x, y, w: nw, h: nh } = s;
      if (dir.includes("e")) nw = clamp(s.w + dx, MIN_SIZE.w, Math.max(MIN_SIZE.w, a.w - s.x));
      if (dir.includes("s")) nh = clamp(s.h + dy, MIN_SIZE.h, Math.max(MIN_SIZE.h, a.h - s.y));
      if (dir.includes("w")) {
        const right = s.x + s.w;
        x = clamp(right - (s.w - dx), 0, Math.max(0, right - MIN_SIZE.w));
        nw = right - x;
      }
      if (dir.includes("n")) {
        const bottom = s.y + s.h;
        y = clamp(bottom - (s.h - dy), 0, Math.max(0, bottom - MIN_SIZE.h));
        nh = bottom - y;
      }
      dispatch({ type: "resize", key, w: nw, h: nh, area: a });
      if (x !== s.x || y !== s.y) dispatch({ type: "move", key, x, y, area: a });
    });
  };

  return (
    <div
      ref={ref}
      className="os-window"
      data-app={win.app}
      data-active={active ? "" : undefined}
      data-max={win.max ? "" : undefined}
      role="group"
      aria-label={title}
      tabIndex={-1}
      hidden={win.min}
      inert={win.min}
      style={{ left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z }}
      onPointerDownCapture={() => {
        if (!active) dispatch({ type: "focus", key });
      }}
    >
      <div className="os-titlebar" onPointerDown={startDrag} onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && toggleMax()}>
        <span className="os-lights">
          <button type="button" className="os-light" data-c="r" aria-label={osCopy.windowClose} onClick={close}>
            <LightGlyph c="r" />
          </button>
          <button type="button" className="os-light" data-c="y" aria-label={osCopy.windowMinimize} onClick={minimize}>
            <LightGlyph c="y" />
          </button>
          <button type="button" className="os-light" data-c="g" aria-label={win.max ? osCopy.windowRestore : osCopy.windowZoom} onClick={toggleMax}>
            <LightGlyph c="g" />
          </button>
        </span>
        <span className="os-title">{title}</span>
      </div>
      <div className="os-win-body">{children}</div>
      {!win.max && DIRS.map((d) => <i key={d} className="os-rz" data-dir={d} aria-hidden="true" onPointerDown={startResize(d)} />)}
    </div>
  );
}

export const Window = memo(WindowImpl);
