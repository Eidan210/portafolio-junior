/**
 * Barra de tareas del inicio, con el aire del dock de macOS: las ventanas de la escena (Proyectos, Cómo trabajo, Acerca
 * de mí y Contacto), un separador y los enlaces de Eidan (GitHub, LinkedIn si hay URL, Gmail y el CV). Con ratón los
 * iconos se agrandan según la cercanía del cursor y llevan su rótulo; al abrir una ventana el icono rebota, y un
 * puntito marca la ventana abierta o minimizada. Si se oculta la ficha de presentación, su icono aparece al final.
 *
 * La magnificación es la de macOS: una ola que sigue al cursor con un muelle (`@/lib/dockMotion`), pintada solo con
 * `transform` en un único cuadro de animación; los iconos se apartan para no pisarse y el vidrio se ensancha con ellos.
 * Son botones y enlaces reales (Tab, Intro, lector de pantalla), y la ola se apaga con táctil y con movimiento reducido.
 * Vive dentro del hero (`dock.css` lo coloca sin pisar la burbuja de Buddy).
 */
import { useReducedMotionConfig } from "motion/react";
import { Laptop, MessageSquareText, Monitor, Moon, Sun, Tablet } from "lucide-react";
import type { ReactNode } from "react";
import { memo, useEffect, useRef, useState } from "react";
import { createDockMotion, type DockMotion } from "@/lib/dockMotion";
import { socialAria, useSocialLinks } from "@/components/social";
import { dockCopy, sceneCopy } from "@/data/ui";
import { useFinePointer, useMediaQuery } from "@/lib/hooks";
import type { PanelId } from "@/scene/panels";

type Props = {
  /** Ventana abierta ahora (si hay una). */
  open: PanelId | null;
  /** Ventana minimizada: queda su puntito hasta que se vuelva a abrir. */
  minimized: PanelId | null;
  /** La ficha de presentación está oculta: su icono aparece para traerla de vuelta. */
  cardHidden: boolean;
  /** La escena está de noche: el interruptor muestra el sol (para volver al día) y queda «pulsado». */
  night: boolean;
  onOpen: (id: PanelId, from: Element) => void;
  onShowCard: () => void;
  onToggleNight: () => void;
};

const WINDOWS: { id: PanelId; label: string; tone: string; icon: ReactNode }[] = [
  { id: "monitor", label: sceneCopy.monitorTitle, tone: "orange", icon: <Monitor aria-hidden="true" /> },
  { id: "laptop", label: sceneCopy.laptopTitle, tone: "sky", icon: <Laptop aria-hidden="true" /> },
  { id: "tablet", label: sceneCopy.tabletTitle, tone: "olive", icon: <Tablet aria-hidden="true" /> },
  { id: "contact", label: sceneCopy.contactTitle, tone: "amber", icon: <MessageSquareText aria-hidden="true" /> },
];

const CLAWD = `${import.meta.env.BASE_URL}clawd/clawd-happy.png`;
/** Cuánto crece el icono bajo el cursor, a qué distancia (px) deja de notarse y cuánto sube de más (px). */
const MAX_SCALE = 1.6;
const REACH = 140;
const LIFT = 8;

/** Memorizada: solo se vuelve a pintar cuando cambia lo que muestra (no con cada vuelo de la cámara ni el escritorio). */
export const SceneDock = memo(function SceneDock({ open, minimized, cardHidden, night, onOpen, onShowCard, onToggleNight }: Props) {
  const allLinks = useSocialLinks();
  // En teléfonos estrechos caben menos iconos: el CV (que ya está en la ficha y en la isla) y, si hay LinkedIn, la ventana
  // de Contacto (Gmail y LinkedIn ya llevan ahí) ceden su sitio. Con ocho iconos como máximo, el dock cabe en 360 px.
  const tight = useMediaQuery("(max-width: 479px)");
  const links = tight ? allLinks.filter((l) => l.id !== "cv") : allLinks;
  const windows = tight && allLinks.some((l) => l.id === "linkedin") ? WINDOWS.filter((w) => w.id !== "contact") : WINDOWS;
  const fine = useFinePointer();
  const reduce = useReducedMotionConfig();
  const magnify = fine && !reduce;
  const barRef = useRef<HTMLDivElement>(null);
  const motion = useRef<DockMotion | null>(null);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !magnify) return;
    const m = createDockMotion(bar, {
      items: ".dock-tile, .dock-sep",
      isIcon: (el) => el.classList.contains("dock-tile"),
      maxScale: MAX_SCALE,
      range: REACH,
      lift: LIFT,
      vars: true,
    });
    motion.current = m;
    return () => {
      m.stop();
      motion.current = null;
    };
  }, [magnify]);
  const [bounce, setBounce] = useState<string | null>(null);
  const bounceTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(bounceTimer.current), []);

  const kick = (key: string) => {
    if (reduce) return;
    setBounce(key);
    window.clearTimeout(bounceTimer.current);
    bounceTimer.current = window.setTimeout(() => setBounce(null), 900);
  };

  const run = (id: PanelId) => (e: React.MouseEvent<HTMLButtonElement>) => {
    kick(id);
    onOpen(id, e.currentTarget);
  };

  return (
    <div className="dock">
      <div
        ref={barRef}
        className="dock-bar"
        role="group"
        aria-label={dockCopy.aria}
        data-magnify={magnify ? "" : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && motion.current?.enter(e.clientX)}
        onPointerMove={(e) => e.pointerType === "mouse" && motion.current?.move(e.clientX)}
        onPointerLeave={() => motion.current?.leave()}
      >
        <ul className="dock-group" aria-label={dockCopy.windowsAria}>
          {windows.map((w) => {
            const isOpen = open === w.id;
            const isMin = minimized === w.id;
            return (
              <li key={w.id}>
                <button
                  type="button"
                  className="dock-tile"
                  data-tone={w.tone}
                  data-dock={w.id}
                  data-running={isOpen || isMin ? "" : undefined}
                  data-bounce={bounce === w.id ? "" : undefined}
                  aria-haspopup="dialog"
                  aria-label={`${dockCopy.openWindow(w.label)}${isOpen ? ` (${dockCopy.openAria})` : isMin ? ` (${dockCopy.minimizedAria})` : ""}`}
                  onClick={run(w.id)}
                >
                  <span className="dock-glyph">{w.icon}</span>
                  <span className="dock-tip" aria-hidden="true">
                    {w.label}
                  </span>
                  <span className="dock-dot" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <span className="dock-sep" aria-hidden="true" />

        <ul className="dock-group" aria-label={dockCopy.linksAria}>
          {links.map((l) => (
            <li key={l.id}>
              <a
                href={l.href}
                className="dock-tile"
                data-social={l.id}
                data-bounce={bounce === l.id ? "" : undefined}
                aria-label={socialAria(l)}
                onClick={() => kick(l.id)}
                {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}
                {...(l.download ? { download: true } : {})}
              >
                <span className="dock-glyph">{l.icon("")}</span>
                <span className="dock-tip" aria-hidden="true">
                  {l.label}
                </span>
              </a>
            </li>
          ))}
        </ul>

        <span className="dock-sep" aria-hidden="true" />

        <ul className="dock-group" aria-label={dockCopy.sceneAria}>
          <li>
            {/* El nombre no cambia y `aria-pressed` dice si está activo; el rótulo visible sí anuncia a dónde lleva. */}
            <button
              type="button"
              className="dock-tile"
              data-tone="night"
              data-dock="night"
              data-on={night ? "" : undefined}
              data-running={night ? "" : undefined}
              data-bounce={bounce === "night" ? "" : undefined}
              aria-pressed={night}
              aria-label={dockCopy.nightMode}
              onClick={() => {
                kick("night");
                onToggleNight();
              }}
            >
              <span className="dock-glyph">{night ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</span>
              <span className="dock-tip" aria-hidden="true">
                {night ? dockCopy.dayMode : dockCopy.nightMode}
              </span>
              <span className="dock-dot" aria-hidden="true" />
            </button>
          </li>
          {cardHidden && (
            <li className="dock-arrive">
              <button type="button" className="dock-tile" data-tone="card" data-dock="card" data-running="" aria-label={sceneCopy.showCard} onClick={onShowCard}>
                <img src={CLAWD} alt="" draggable={false} className="dock-clawd" />
                <span className="dock-tip" aria-hidden="true">
                  {sceneCopy.cardName}
                </span>
                <span className="dock-dot" aria-hidden="true" />
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
});
