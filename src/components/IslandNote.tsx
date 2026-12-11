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
 * Sale en todas las pantallas: en el teléfono cualquier comentario (también el que pide el visitante) aparece arriba,
 * dentro de la isla, en vez de una tarjeta abajo que tapaba el contenido. Entra y sale solo con opacidad, escala y un desplazamiento corto (sin desenfoque, que se
 * repinta en cada fotograma) y un muelle rápido, para que se sienta como la de verdad.
 *
 * Si la isla está en uso (abierta, con el foco de teclado dentro o apartada por la cámara) el aviso espera: su cuenta no
 * corre hasta que se ve.
 */
import { AnimatePresence, motion, useIsPresent, useReducedMotionConfig } from "motion/react";
import { MessageCircle, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Ref, RefObject } from "react";
import { buddyUiCopy, islandCopy } from "@/data/ui";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { BuddyPanel, viewKey } from "@/buddy/BuddyPanel";
import { useBuddy } from "@/buddy/BuddyProvider";
import type { BuddyView } from "@/buddy/BuddyProvider";
import { isIslandNote } from "@/lib/island";

export type NoteShape = "note" | "note-wide" | null;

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
  const note: TextView | null = view && view.type === "text" && isIslandNote(view, routeMode) ? view : null;
  const visible = !busy && !minimized && note !== null;
  const shape: NoteShape = visible && note ? (note.actions ? "note-wide" : "note") : null;
  const [holding, setHolding] = useState(false);
  const focusInside = useRef(false);
  const ref = useRef<HTMLElement>(null);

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

  // Alto real del aviso → alto de la forma. El ancho es fijo, así que solo cambia si cambia el texto.
  useLayoutEffect(() => {
    const el = ref.current;
    const box = host.current;
    if (!visible || !el || !box) return;
    const write = () => box.style.setProperty("--note-h", `${Math.ceil(el.offsetHeight)}px`);
    write();
    const ro = new ResizeObserver(write);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible, host]);

  const hold = {
    onPointerEnter: () => setHolding(true),
    onPointerLeave: () => setHolding(false),
    onFocus: () => {
      focusInside.current = true;
      setHolding(true);
    },
    onBlur: (e: React.FocusEvent) => {
      if (ref.current?.contains(e.relatedTarget as Node | null)) return;
      focusInside.current = false;
      setHolding(false);
    },
  };

  return <AnimatePresence>{visible && note && <NoteFace key="note" ref={ref} note={note} hold={hold} />}</AnimatePresence>;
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
