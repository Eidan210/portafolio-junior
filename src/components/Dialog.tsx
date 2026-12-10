/**
 * Diálogo modal nativo (`<dialog>` + `showModal`): el navegador pone la capa de
 * fondo, atrapa el foco, cierra con Esc y devuelve el foco a quien lo abrió. Se
 * cierra también al pulsar fuera del panel, y mientras está abierto la página
 * de fondo no hace scroll.
 */
import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /**
   * Avisa cuando el diálogo, ya cerrado, deja de verse: al terminar su salida (las ventanas de la escena siguen en
   * pantalla mientras se van, con `display` y `overlay` en `allow-discrete`) o enseguida si no tiene. Si se vuelve a abrir
   * antes, ese cierre no avisa. Montarlo cerrado no cuenta como cierre.
   */
  onExited?: () => void;
  /** Id del título visible del diálogo. */
  labelledBy: string;
  /** `window`: sin estilo propio (lo pone quien lo usa, p. ej. las ventanas de la escena 3D); mantiene foco, Esc y bloqueo de scroll. */
  variant?: "default" | "window";
  /** Variables CSS del `<dialog>` (las ventanas de la escena las usan para saber de dónde nacen). */
  style?: CSSProperties;
  children: ReactNode;
};

/** Tope de la espera de `onExited`, por si una salida no llegara a terminar (la de las ventanas de la escena dura 0,5 s). */
const EXIT_WAIT_MAX_MS = 3000;

export function Dialog({ open, onClose, onExited, labelledBy, variant = "default", style, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Solo cierra un clic que empieza y termina en la capa de fondo: seleccionar texto del panel y soltar fuera no cuenta.
  const downOnBackdrop = useRef(false);
  // Estuvo abierto: solo entonces un cierre tiene una salida que esperar.
  const shown = useRef(false);
  const exitedRef = useRef(onExited);
  exitedRef.current = onExited;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!open) {
      if (dialog.open) dialog.close();
      const wasShown = shown.current;
      shown.current = false;
      if (!wasShown || !exitedRef.current) return;
      let waiting = true;
      const done = () => {
        if (!waiting) return;
        waiting = false;
        window.clearTimeout(timer);
        exitedRef.current?.();
      };
      const timer = window.setTimeout(done, EXIT_WAIT_MAX_MS);
      // `getAnimations()` pone antes el estilo al día, así que ya trae las transiciones de salida del cierre (con Esc lo
      // cerró el navegador antes de llegar aquí). Si se vuelve a abrir, la limpieza corta la espera.
      void Promise.allSettled(dialog.getAnimations().map((a) => a.finished)).then(done);
      return () => {
        waiting = false;
        window.clearTimeout(timer);
      };
    }
    shown.current = true;
    if (!dialog.open) dialog.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      style={style}
      onClose={onClose}
      // El <dialog> no tiene padding propio: un evento cuyo destino es él mismo cayó en la capa de fondo.
      onPointerDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdrop.current && e.target === e.currentTarget) onClose();
        downOnBackdrop.current = false;
      }}
      className={
        variant === "window"
          ? "app-dialog scene-dialog"
          : "app-dialog m-auto max-h-[min(90dvh,52rem)] w-[min(44rem,calc(100%-2rem))] overflow-hidden rounded-3xl border border-white/10 bg-ink p-0 text-fg shadow-2xl backdrop:bg-ink/80"
      }
    >
      {variant === "window" ? children : <div className="max-h-[inherit] overflow-y-auto overscroll-contain p-6 sm:p-8">{children}</div>}
    </dialog>
  );
}
