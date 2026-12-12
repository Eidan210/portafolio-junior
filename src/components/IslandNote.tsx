/**
 * Aviso de Buddy dentro de la isla (la «Live Activity»). Cuando Buddy comenta algo por su cuenta (una parada, la ruta
 * completada, una frase suelta), la isla cambia de forma y su contenido se releva por esto: Clawd con su ánimo, el
 * comentario (con su acción, si la trae) y dos controles: hablar con Buddy (abre su menú, donde también se silencian los
 * comentarios) y cerrar. Se retira solo (6,5 s + 35 ms por carácter) y la cuenta se pausa con el cursor o el foco encima.
 *
 * Es un componente aparte porque escucha el contexto completo de Buddy (la vista y el ánimo cambian a menudo): la isla solo
 * se entera de si hay aviso y de qué ancho (`onShape`). El alto lo mide el propio aviso y lo deja en `--note-h` sobre la
 * forma, sin pasar por React; el ancho es fijo por tipo, así el texto ya está en su sitio mientras la forma crece.
 *
 * Sale en todas las pantallas: en el teléfono todo lo que dice Buddy aparece arriba, dentro de la isla, en vez de una
 * tarjeta abajo donde no se entendía que hablaba Clawd. Sus paneles (el menú, «¿Qué dice Buddy?» de un proyecto, las
 * preguntas, el contacto, el tour) llevan su propia cara, `PanelFace`: Clawd y los controles arriba, el contenido debajo
 * con su desplazamiento, y no se retiran solos. Entra y sale solo con opacidad, escala y un desplazamiento corto (sin desenfoque, que se
 * repinta en cada fotograma) y un muelle rápido, para que se sienta como la de verdad.
 *
 * Si la isla está en uso (abierta, con el foco de teclado dentro o apartada por la cámara) el aviso espera: su cuenta no
 * corre hasta que se ve.
 */
import { AnimatePresence, motion, useIsPresent, useReducedMotionConfig } from "motion/react";
import { ChevronLeft, MessageCircle, MessageCircleOff, Minus, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Ref, RefObject } from "react";
import { buddyUiCopy, islandCopy } from "@/data/ui";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { BuddyPanel, viewKey } from "@/buddy/BuddyPanel";
import { useBuddy } from "@/buddy/BuddyProvider";
import type { BuddyView } from "@/buddy/BuddyProvider";
import { isIslandNote } from "@/lib/island";

export type NoteShape = "note" | "note-wide" | "note-panel" | null;

type TextView = Extract<BuddyView, { type: "text" }>;

/** Muelle del aviso al entrar: rápido y con un rebote corto, como una Live Activity. */
const NOTE_SPRING = { type: "spring", stiffness: 520, damping: 30, mass: 0.9 } as const;

type Props = {
  /** La forma de la isla: recibe `--note-h`. */
  host: RefObject<HTMLDivElement | null>;
  busy: boolean;
  onShape: (shape: NoteShape) => void;
  /** El aviso se va con el foco dentro: la isla lo devuelve a su control equivalente. */
  onFocusOut: () => void;
};

export function IslandNote({ host, busy, onShape, onFocusOut }: Props) {
  const { view, minimized, close, routeMode } = useBuddy();
  const shown: BuddyView | null = view && isIslandNote(view, routeMode) ? view : null;
  const note: TextView | null = shown?.type === "text" ? shown : null;
  const visible = !busy && !minimized && shown !== null;
  const shape: NoteShape = !visible || !shown ? null : !note ? "note-panel" : note.actions ? "note-wide" : "note";
  const [holding, setHolding] = useState(false);
  const focusInside = useRef(false);
  // Una referencia por cara: al pasar del aviso al panel (o al revés) las dos conviven mientras la vieja se funde, y al
  // desmontarse la vieja no debe borrar la referencia de la nueva.
  const noteRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const face = !visible ? null : note ? "note" : "panel";

  // Antes de pintar: la forma cambia en el mismo fotograma en que aparece el aviso.
  useLayoutEffect(() => onShape(shape), [shape, onShape]);

  // Se retira solo; el cursor o el foco dentro pausan la cuenta.
  useEffect(() => {
    if (!visible || !note || holding) return;
    // Lo que pidió el visitante (en el teléfono) se queda un poco más: lo está leyendo a propósito.
    const t = window.setTimeout(close, note.auto ? 6500 + note.text.length * 35 : 9000 + note.text.length * 45);
    return () => window.clearTimeout(t);
  }, [visible, note, holding, close]);

  // Cerrarlo con el puntero o el foco dentro lo desmonta sin que lleguen pointerleave ni blur: la pausa no debe quedar
  // pegada para el siguiente aviso.
  const was = useRef(false);
  useLayoutEffect(() => {
    if (was.current && !visible) {
      setHolding(false);
      if (focusInside.current) onFocusOut();
      focusInside.current = false;
    }
    was.current = visible;
  }, [visible, onFocusOut]);

  // Alto real de la cara a la vista → alto de la forma. Se vuelve a medir al cambiar de cara (aviso ↔ panel): si no,
  // la forma se quedaba con el alto del aviso y recortaba el panel, cuyos botones dejaban de recibir los toques.
  useLayoutEffect(() => {
    const el = face === "note" ? noteRef.current : face === "panel" ? panelRef.current : null;
    const box = host.current;
    if (!el || !box) return;
    const write = () => box.style.setProperty("--note-h", `${Math.ceil(el.offsetHeight)}px`);
    write();
    const ro = new ResizeObserver(write);
    ro.observe(el);
    return () => ro.disconnect();
  }, [face, host]);

  const hold = {
    onPointerEnter: () => setHolding(true),
    onPointerLeave: () => setHolding(false),
    onFocus: () => {
      focusInside.current = true;
      setHolding(true);
    },
    onBlur: (e: React.FocusEvent) => {
      if (noteRef.current?.contains(e.relatedTarget as Node | null)) return;
      focusInside.current = false;
      setHolding(false);
    },
  };

  return (
    <AnimatePresence>
      {visible && note && <NoteFace key="note" ref={noteRef} note={note} hold={hold} />}
      {visible && shown && !note && <PanelFace key="panel" ref={panelRef} view={shown} />}
    </AnimatePresence>
  );
}

type FaceProps = {
  ref: Ref<HTMLElement>;
  note: TextView;
  hold: Record<string, (e: React.FocusEvent) => void>;
};

function NoteFace({ ref, note, hold }: FaceProps) {
  const { mood, close, toggleMenu } = useBuddy();
  const reduce = useReducedMotionConfig();
  // Saliendo ya no es el aviso: ni se nombra como región ni se puede enfocar mientras se funde.
  const present = useIsPresent();
  return (
    <motion.section
      ref={ref}
      aria-label={present ? buddyUiCopy.messageAria : undefined}
      aria-hidden={present ? undefined : true}
      inert={!present}
      className="island-layer island-note"
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0 } }
          : { opacity: 0, scale: 0.97, y: -2, transition: { duration: 0.12, ease: "easeOut" } }
      }
      transition={
        reduce
          ? { duration: 0 }
          : {
              opacity: { duration: 0.2, delay: 0.04, ease: "easeOut" },
              scale: NOTE_SPRING,
              y: NOTE_SPRING,
            }
      }
      {...hold}
    >
      <BuddyAvatar mood={mood} bare className="island-note-avatar" />
      <div className="island-note-body">
        <span className="island-note-name">
          <span className="island-dot" aria-hidden="true" />
          Buddy
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewKey(note)}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
            transition={{ duration: reduce ? 0 : 0.14, ease: "easeOut" }}
            className="island-note-text"
          >
            <BuddyPanel view={note} compact />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="island-note-tools">
        <button type="button" className="island-note-btn" aria-label={islandCopy.chatAria} title={islandCopy.chatAria} onClick={toggleMenu}>
          <MessageCircle className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className="island-note-btn" aria-label={buddyUiCopy.closeAria} title={buddyUiCopy.closeTitle} onClick={close}>
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </motion.section>
  );
}

const panelBtn = "island-note-btn";

/**
 * Un panel de Buddy dentro de la isla (en el teléfono): arriba Clawd con su ánimo y los controles de la burbuja (volver a
 * las opciones, silenciar, minimizar, cerrar); debajo el contenido, que se desplaza dentro sin hacer crecer la isla sin
 * fin. Al cambiar de vista el contenido se releva y vuelve arriba. No se retira solo: el visitante lo pidió.
 */
function PanelFace({ ref, view }: { ref: Ref<HTMLElement>; view: BuddyView }) {
  const { mood, muted, say, close, setMuted, setMinimized } = useBuddy();
  const reduce = useReducedMotionConfig();
  const present = useIsPresent();
  const scrollRef = useRef<HTMLDivElement>(null);
  return (
    <motion.section
      ref={ref}
      aria-label={present ? buddyUiCopy.messageAria : undefined}
      aria-hidden={present ? undefined : true}
      inert={!present}
      className="island-layer island-note island-panel"
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0 } }
          : { opacity: 0, scale: 0.97, y: -2, transition: { duration: 0.12, ease: "easeOut" } }
      }
      transition={reduce ? { duration: 0 } : { opacity: { duration: 0.2, delay: 0.04, ease: "easeOut" }, scale: NOTE_SPRING, y: NOTE_SPRING }}
    >
      <header className="island-panel-head">
        {view.type !== "menu" && (
          <button type="button" className={panelBtn} aria-label={buddyUiCopy.backToOptionsAria} title={buddyUiCopy.backToOptionsAria} onClick={() => say({ type: "menu" })}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
        )}
        <BuddyAvatar mood={mood} bare className="island-panel-avatar" />
        <span className="island-panel-who">
          <span className="island-note-name">
            <span className="island-dot" aria-hidden="true" />
            Buddy
          </span>
          <span className="island-panel-role">{buddyUiCopy.bubbleRole}</span>
        </span>
        <button
          type="button"
          className={panelBtn}
          aria-pressed={muted}
          aria-label={muted ? buddyUiCopy.unmuteAuto : buddyUiCopy.muteAuto}
          title={muted ? buddyUiCopy.unmuteAuto : buddyUiCopy.muteAuto}
          onClick={() => setMuted(!muted)}
        >
          {muted ? <MessageCircleOff className="size-4" aria-hidden="true" /> : <MessageCircle className="size-4" aria-hidden="true" />}
        </button>
        <button type="button" className={panelBtn} aria-label={buddyUiCopy.minimizeAria} title={buddyUiCopy.minimizeTitle} onClick={() => setMinimized(true)}>
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={panelBtn} aria-label={buddyUiCopy.closeAria} title={buddyUiCopy.closeTitle} onClick={close}>
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div ref={scrollRef} className="island-panel-scroll buddy-scroll">
        <AnimatePresence mode="wait" initial={false} onExitComplete={() => scrollRef.current?.scrollTo({ top: 0 })}>
          <motion.div
            key={viewKey(view)}
            initial={{ opacity: 0, x: reduce ? 0 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: reduce ? 0 : -16 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <BuddyPanel view={view} />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
