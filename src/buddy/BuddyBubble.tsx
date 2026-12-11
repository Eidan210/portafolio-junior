/**
 * Burbuja de diálogo con sus controles (silenciar, minimizar, cerrar). La usan
 * Clawd caminando por la ruta (carriles, barra y carril del móvil); solo cambia
 * dónde se ancla (`className`) y desde qué esquina crece (`origin`).
 *
 * `show` filtra las vistas que le tocan: los avisos automáticos los dice la isla (`IslandNote`, con sus propios
 * temporizadores) en todas las pantallas y la burbuja se queda con lo que pide el visitante.
 */
import { AnimatePresence, animate, motion, useIsPresent, useReducedMotionConfig } from "motion/react";
import { ChevronLeft, MessageCircle, MessageCircleOff, Minus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buddyUiCopy } from "@/data/ui";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { BuddyPanel, viewKey } from "@/buddy/BuddyPanel";
import { useBuddy } from "@/buddy/BuddyProvider";
import type { BuddyView } from "@/buddy/BuddyProvider";

const iconBtn =
  "grid size-8 place-items-center rounded-full text-subtle transition-colors hover:bg-white/10 hover:text-fg";

type Props = { className?: string; origin: string; show?: (view: BuddyView) => boolean };

/** Saliendo ya no es la burbuja: ni se nombra como región ni se puede enfocar mientras se funde (igual que la isla). */
function BubbleSection({ "aria-label": label, ...props }: React.ComponentProps<typeof motion.section>) {
  const present = useIsPresent();
  return <motion.section {...props} aria-label={present ? label : undefined} aria-hidden={present ? undefined : true} inert={!present} />;
}

export function BuddyBubble({ className = "", origin, show }: Props) {
  const { view, muted, minimized, mood, say, close, setMuted, setMinimized } = useBuddy();
  const reduce = useReducedMotionConfig();
  const [holding, setHolding] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Esta instancia solo existe para las vistas que `show` le deja: la otra ni pinta ni cuenta el tiempo.
  const visible = Boolean(view) && !minimized && (!show || (view !== null && show(view)));

  // Los comentarios automáticos se retiran solos; hover o foco dentro de la burbuja pausan la cuenta.
  useEffect(() => {
    if (!visible || !view || view.type !== "text" || !view.auto || holding) return;
    const t = window.setTimeout(close, 6500 + view.text.length * 35);
    return () => window.clearTimeout(t);
  }, [visible, view, holding, close]);

  // Cerrarla con el puntero o el foco dentro la desmonta sin que lleguen pointerleave ni blur: la pausa
  // quedaba activa y los siguientes comentarios automáticos (p. ej. "Ruta completada", que en móvil
  // flota sobre el formulario de contacto) ya no se retiraban solos.
  useEffect(() => {
    if (!visible) setHolding(false);
  }, [visible]);

  // Clawd cruzó de carril y la burbuja cambia de lado: reaparece con un fundido en vez de teletransportarse.
  const lastOrigin = useRef(origin);
  useEffect(() => {
    if (lastOrigin.current === origin) return;
    lastOrigin.current = origin;
    if (!reduce && ref.current) void animate(ref.current, { opacity: [0, 1] }, { duration: 0.24, ease: "easeOut" });
  }, [origin, reduce]);

  const contentKey = view ? viewKey(view) : "";

  const hold = {
    onPointerEnter: () => setHolding(true),
    onPointerLeave: () => setHolding(false),
    onFocus: () => setHolding(true),
    onBlur: (e: React.FocusEvent) => {
      if (!ref.current?.contains(e.relatedTarget as Node | null)) setHolding(false);
    },
  };

  return (
    <AnimatePresence>
      {visible && view && (
        <BubbleSection
          ref={ref}
          key="bubble"
          aria-label={buddyUiCopy.messageAria}
          initial={{ opacity: 0, y: reduce ? 0 : 14, scale: reduce ? 1 : 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: reduce ? 0 : 10, scale: reduce ? 1 : 0.94 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          style={{ transformOrigin: origin }}
          {...hold}
          className={`glass buddy-bubble pointer-events-auto flex flex-col overflow-hidden rounded-3xl p-4 pt-3 ${className}`}
        >
          <header className="mb-2 flex shrink-0 items-center gap-1">
            {/* Atrás a las opciones: solo en las vistas que se piden (no en los comentarios automáticos ni en el propio menú). */}
            {view.type !== "menu" && !(view.type === "text" && view.auto) && (
              <button type="button" className={iconBtn} aria-label={buddyUiCopy.backToOptionsAria} title={buddyUiCopy.backToOptionsAria} onClick={() => say({ type: "menu" })}>
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
            )}
            {/* Quién habla: Clawd con su ánimo del momento, el nombre y de qué es guía. */}
            <BuddyAvatar mood={mood} bare className="size-7 shrink-0" />
            <span className="mr-auto ml-1 min-w-0 leading-tight">
              <span className="block text-[0.7rem] font-semibold tracking-wider text-fg uppercase">Buddy</span>
              <span className="block truncate text-[0.65rem] text-subtle">{buddyUiCopy.bubbleRole}</span>
            </span>
            <button
              type="button"
              className={iconBtn}
              aria-pressed={muted}
              aria-label={muted ? buddyUiCopy.unmuteAuto : buddyUiCopy.muteAuto}
              title={muted ? buddyUiCopy.unmuteAuto : buddyUiCopy.muteAuto}
              onClick={() => setMuted(!muted)}
            >
              {muted ? <MessageCircleOff className="size-4" aria-hidden="true" /> : <MessageCircle className="size-4" aria-hidden="true" />}
            </button>
            <button type="button" className={iconBtn} aria-label={buddyUiCopy.minimizeAria} title={buddyUiCopy.minimizeTitle} onClick={() => setMinimized(true)}>
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className={iconBtn} aria-label={buddyUiCopy.closeAria} title={buddyUiCopy.closeTitle} onClick={close}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>
          {/* Solo el contenido se desplaza: la cabecera (atrás, silenciar, cerrar) queda siempre a mano y la barra,
              fina y del tono del vidrio, corre por el margen derecho sin pegarse al borde ni a las esquinas. */}
          <div ref={scrollRef} className="buddy-scroll -my-1 -mr-3 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain py-1 pr-3">
            {/* Relevo del contenido: sin él, pedir otro proyecto cambiaba el texto de golpe y no se notaba el cambio.
                Cuando el anterior termina de salir, la burbuja vuelve arriba: lo nuevo no empieza a media lectura. */}
            <AnimatePresence mode="wait" initial={false} onExitComplete={() => scrollRef.current?.scrollTo({ top: 0 })}>
              <motion.div
                key={contentKey}
                initial={{ opacity: 0, x: reduce ? 0 : 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduce ? 0 : -16 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                <BuddyPanel view={view} />
              </motion.div>
            </AnimatePresence>
          </div>
        </BubbleSection>
      )}
    </AnimatePresence>
  );
}
