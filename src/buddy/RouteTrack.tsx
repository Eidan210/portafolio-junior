/**
 * Ruta de Clawd en pantallas sin carriles, con las 5 paradas:
 *  - móvil (`vertical`): un carril punteado a la izquierda, de arriba abajo; el contenido va en una columna a su
 *    derecha (`html.route-rail`, ver globals.css) y Clawd salta del hero a la primera parada;
 *  - tablet o movimiento reducido en escritorio: una barra fija inferior.
 * Clawd camina por ella según el avance de lectura (sección actual + fracción recorrida), recoge la chispa de
 * cada parada y celebra al completar la ruta. Tocar una parada lleva a su
 * sección; tocar a Clawd abre el menú.
 *
 * Mismo patrón que RouteBuddy: rAF escribe `transform`, React solo se entera
 * de los cambios de dirección. Con movimiento reducido salta sin caminar.
 */
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { Check, MessageCircleOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import type { Direction } from "@/buddy/BuddyAvatar";
import { BuddyBubble } from "@/buddy/BuddyBubble";
import { SECTION_IDS, useBuddy } from "@/buddy/BuddyProvider";
import type { BuddyView } from "@/buddy/BuddyProvider";
import { buddyUiCopy } from "@/data/ui";
import { FxLayer } from "@/buddy/fx";
import { PixelSpark } from "@/buddy/pixel-props";
import { STATION_LABELS, stationNumber } from "@/buddy/stations";
import type { BuddyMood } from "@/lib/types";
import { isAutoNote, isIslandNote } from "@/lib/island";

/** Con la isla ancha (tableta apaisada o escritorio con movimiento reducido) los avisos automáticos los dice la isla:
 *  la burbuja sobre la barra se queda con lo que pide el visitante. */
const notNote = (v: BuddyView) => !isAutoNote(v);
/** En el teléfono la tarjeta de abajo se queda solo con los paneles: todo comentario de texto sale en la isla. */
const notRailNote = (v: BuddyView) => !isIslandNote(v, "rail");

const SIZE = 46;
/** Clawd en el carril vertical del móvil: cabe en la columna de 2,5 rem que se le reserva al contenido. */
const RAIL_SIZE = 40;
/** Altura del viewport (fracción) que marca "dónde está leyendo" el visitante. */
const ANCHOR = 0.4;
const LAST = SECTION_IDS.length - 1;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function TrackLayer({ vertical, active }: { vertical: boolean; active: boolean }) {
  const size = vertical ? RAIL_SIZE : SIZE;
  const { mood, view, muted, toggleMenu, visit, visited, completed, scrollTo, reducedMotion, consumeLaunch } = useBuddy();
  const lineRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const fxRootRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<FxLayer | null>(null);
  const [actor, animate] = useAnimate<HTMLButtonElement>();
  const [walk, setWalk] = useState<Direction | null>(null);
  const [override, setOverride] = useState<BuddyMood | null>(null);
  const [typing, setTyping] = useState(false);
  const overrideTimer = useRef(0);
  const busy = useRef(false);

  const flash = useCallback((m: BuddyMood, ms: number) => {
    setOverride(m);
    window.clearTimeout(overrideTimer.current);
    overrideTimer.current = window.setTimeout(() => setOverride(null), ms);
  }, []);

  // Con el teclado del móvil abierto, la barra estorba: se esconde mientras haya un campo enfocado.
  useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && t.matches("input, textarea, select");
    const onIn = (e: FocusEvent) => isField(e.target) && setTyping(true);
    const onOut = (e: FocusEvent) => isField(e.target) && setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  useEffect(() => {
    // Sin Clawd en la ruta (hero o minimizado) solo queda el carril dibujado: nada que medir ni recoger.
    if (!active) return;
    const line = lineRef.current;
    const walker = walkerRef.current;
    const fill = fillRef.current;
    const fxRoot = fxRootRef.current;
    const el = actor.current;
    if (!line || !walker || !fill || !fxRoot || !el) return;
    const fx = new FxLayer(fxRoot, { dots: 48, ghosts: 0, reduced: reducedMotion });
    fxRef.current = fx;

    let starts: number[] = [];
    let docHeight = 0;
    let width = 0;
    const measure = () => {
      const vhAnchor = window.innerHeight * ANCHOR;
      starts = SECTION_IDS.map((id, i) => {
        if (i === 0) return vhAnchor;
        const s = document.getElementById(id);
        return s ? s.getBoundingClientRect().top + window.scrollY : 0;
      });
      docHeight = document.documentElement.scrollHeight;
      width = vertical ? line.clientHeight : line.clientWidth;
    };

    // Progreso 0..1: sección actual + fracción recorrida de ella. Cada parada está en i / LAST.
    const progress = () => {
      const anchor = window.scrollY + window.innerHeight * ANCHOR;
      let i = 0;
      while (i < LAST && anchor >= starts[i + 1]!) i++;
      if (i === LAST) return 1;
      const end = starts[i + 1] ?? docHeight;
      const start = starts[i]!;
      return clamp01((i + clamp01((anchor - start) / Math.max(1, end - start))) / LAST);
    };

    let cur = 0;
    let target = 0;
    let raf = 0;
    let running = false;
    let last = 0;
    let lastWalk: Direction | null = null;
    const reached = new Set<number>();

    const place = () => {
      const at = cur * width - size / 2;
      walker.style.transform = vertical ? `translate3d(0, ${at}px, 0)` : `translate3d(${at}px, 0, 0)`;
      fill.style.transform = vertical ? `scaleY(${cur})` : `scaleX(${cur})`;
    };

    const check = (silent: boolean) => {
      SECTION_IDS.forEach((id, i) => {
        if (reached.has(i) || cur * LAST < i - 0.02) return;
        reached.add(i);
        if (visit(id) && !silent) {
          if (vertical) fx.burst(0, (i / LAST) * width, { count: 10, spread: 40, size: 5 });
          else fx.burst((i / LAST) * width, -26, { count: 10, spread: 40, size: 5 });
          flash("happy", 1200);
          if (!busy.current && !reducedMotion) {
            busy.current = true;
            void animate(el, { y: [0, -18, 0] }, { duration: 0.45, ease: "easeOut" }).then(() => {
              busy.current = false;
            });
          }
        }
      });
    };

    const tick = (now: number) => {
      target = progress();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      const diffPx = (target - cur) * width;
      if (reducedMotion || Math.abs(diffPx) < 0.4) {
        cur = target;
        place();
        check(false);
        if (lastWalk) {
          lastWalk = null;
          setWalk(null);
        }
        running = false;
        last = 0;
        return;
      }
      const stepPx = Math.sign(diffPx) * Math.min(Math.abs(diffPx), Math.max(70, Math.abs(diffPx) * 3) * dt);
      cur += stepPx / Math.max(1, width);
      place();
      check(false);
      const dir: Direction = vertical ? (stepPx >= 0 ? "down" : "up") : stepPx >= 0 ? "right" : "left";
      if (dir !== lastWalk) {
        lastWalk = dir;
        setWalk(dir);
      }
      raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const onResize = () => {
      measure();
      cur = target = progress();
      place();
    };

    measure();
    cur = target = progress();
    place();
    check(true);

    // Entrada: salto en arco desde el Clawd del hero, o aparición con rebote.
    const launch = consumeLaunch();
    if (reducedMotion) el.style.opacity = "1";
    else if (launch) {
      const r = walker.getBoundingClientRect();
      const dx = launch.x + launch.w / 2 - (r.left + size / 2);
      const dy = launch.y + launch.h / 2 - (r.top + size / 2);
      busy.current = true;
      flash("wave", 1200);
      void animate(
        el,
        { x: [dx, dx * 0.5, 0], y: [dy, Math.min(dy, 0) - 120, 0], rotate: [0, -200, -360], scale: [launch.w / size, 1.3, 1], opacity: [1, 1, 1] },
        { duration: 1, ease: [0.3, 0, 0.2, 1] },
      ).then(() => {
        busy.current = false;
      });
    } else {
      void animate(el, { y: [40, 0], scale: [0.4, 1], opacity: [0, 1] }, { type: "spring", stiffness: 260, damping: 14 });
    }

    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", onResize);
      fx.destroy();
      fxRef.current = null;
    };
  }, [actor, animate, consumeLaunch, visit, flash, reducedMotion, vertical, size, active]);

  // Ruta completada: confeti desde Clawd.
  useEffect(() => {
    if (!completed) return;
    const r = walkerRef.current;
    const line = lineRef.current;
    if (r && line) {
      if (vertical) fxRef.current?.confetti(0, line.clientHeight, 36);
      else fxRef.current?.confetti(line.clientWidth, -20, 36);
    }
  }, [completed, vertical]);

  useEffect(() => () => window.clearTimeout(overrideTimer.current), []);

  const menuOpen = view?.type === "menu";

  const stations = SECTION_IDS.map((id, i) => {
    const done = visited.includes(id);
    return (
      <div key={id} className="absolute" style={vertical ? { top: `${(i / LAST) * 100}%`, left: 0 } : { top: 0, left: `${(i / LAST) * 100}%` }}>
        <AnimatePresence>
          {!done && (
            <motion.span
              key="spark"
              className={vertical ? "absolute top-0 left-3.5 -translate-y-1/2" : "absolute -top-9 left-0 -translate-x-1/2"}
              exit={{ scale: 2, opacity: 0, y: -14 }}
              transition={{ duration: 0.4 }}
              aria-hidden="true"
            >
              <span className="route-spark block">
                <PixelSpark className="size-4" />
              </span>
            </motion.span>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => scrollTo(id)}
          aria-label={buddyUiCopy.stopAria(STATION_LABELS[id], i + 1, SECTION_IDS.length, done)}
          className="pointer-events-auto absolute top-0 left-0 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
        >
          <span className={`track-stop grid ${vertical ? "size-6 text-[0.65rem]" : "size-7 text-[0.75rem]"} place-items-center font-pixel leading-none ${done ? "is-done" : ""}`}>
            {done ? <Check className="size-3" aria-hidden="true" /> : stationNumber(id)}
          </span>
        </button>
      </div>
    );
  });

  const walker = !active ? null : (
    <div
      ref={walkerRef}
      className={`absolute will-change-transform ${vertical ? "top-0" : "bottom-0 left-0"}`}
      style={vertical ? { width: size, height: size, left: -size / 2 } : { width: size, height: size }}
    >
      <button
        ref={actor}
        type="button"
        onClick={toggleMenu}
        aria-expanded={menuOpen}
        aria-label={menuOpen ? buddyUiCopy.closeMenu : buddyUiCopy.openMenu}
        className="pointer-events-auto relative size-full opacity-0"
      >
        <BuddyAvatar mood={override ?? mood} walking={walk} className="size-full" bare solid={vertical ? 6 : 8} />
        {muted && (
          <span className="absolute -top-1 -left-1 grid size-4 place-items-center rounded-full border border-white/15 bg-ink-2 text-subtle" title={buddyUiCopy.mutedTitle}>
            <MessageCircleOff className="size-2.5" aria-hidden="true" />
          </span>
        )}
      </button>
    </div>
  );

  if (vertical) {
    return (
      <>
        {/* Carril a la izquierda, con medio rem de aire contra el borde: el contenido de la página ocupa la columna de la
            derecha (html.route-rail). */}
        <div
          data-route-rail
          className={`pointer-events-none fixed top-[4.75rem] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-40 w-10 transition-transform duration-300 ${typing ? "-translate-x-[150%]" : ""}`}
        >
          <nav aria-label={buddyUiCopy.routeAria} className="relative size-full">
            <div ref={lineRef} className="absolute inset-y-6 left-1/2 w-0">
              <span className="route-base absolute inset-y-0 -left-px border-l-2 border-dashed border-white/20" aria-hidden="true" />
              <div ref={fillRef} className="route-fill absolute inset-y-0 -left-px w-0.5 origin-top bg-claude" style={{ transform: "scaleY(0)" }} aria-hidden="true" />
              <div ref={fxRootRef} className="absolute inset-0 overflow-visible" aria-hidden="true" />
              {stations}
              {walker}
            </div>
          </nav>
        </div>
        {/* La burbuja de Buddy, abajo y a la derecha del carril (en el hero la lleva el propio hero). */}
        {active && (
          <div
            data-route-bubble
            className={`pointer-events-none fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-14 z-40 transition-transform duration-300 ${typing ? "translate-y-[150%]" : ""}`}
          >
            <BuddyBubble show={notRailNote} origin="bottom left" className="mx-auto max-h-[min(72dvh,34rem)] max-w-md rounded-bl-md" />
          </div>
        )}
      </>
    );
  }

  return (
    <div data-route-track className={`pointer-events-none fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 transition-transform duration-300 ${typing ? "translate-y-[150%]" : ""}`}>
      <BuddyBubble show={notNote} origin="bottom center" className="absolute right-0 bottom-[calc(100%+0.75rem)] left-0 mx-auto max-h-[min(72dvh,34rem)] max-w-md rounded-b-md" />

      <nav aria-label={buddyUiCopy.routeAria} className="glass glass-dense pointer-events-auto relative mx-auto h-[4.75rem] max-w-md rounded-2xl px-8">
        <div ref={lineRef} className="absolute inset-x-8 bottom-4">
          <span className="route-base absolute inset-x-0 -top-px border-t-2 border-dashed border-white/20" aria-hidden="true" />
          <div ref={fillRef} className="route-fill absolute inset-x-0 -top-px h-0.5 origin-left bg-claude" style={{ transform: "scaleX(0)" }} aria-hidden="true" />
          <div ref={fxRootRef} className="absolute inset-0 overflow-visible" aria-hidden="true" />
          {stations}
          {walker}
        </div>
      </nav>
    </div>
  );
}

export function RouteTrack() {
  const { routeMode, stage, minimized } = useBuddy();
  if (routeMode === "lanes") return null;
  const active = stage === "hud" && !minimized;
  // El carril del móvil está desde el principio (el contenido ya le deja su columna: `html.route-rail`) y Clawd
  // salta a él desde el hero; la barra inferior solo aparece cuando Clawd ya está en la ruta.
  if (routeMode === "track" && !active) return null;
  return <TrackLayer vertical={routeMode === "rail"} active={active} />;
}
