/**
 * El dock del escritorio: las siete aplicaciones, un separador, los enlaces (GitHub, LinkedIn si hay URL, Gmail y el CV)
 * y, tras otro separador, las ventanas minimizadas que no tienen icono propio (las fichas de proyecto).
 *
 * La magnificación sigue al ratón como una ola (coseno de la distancia) movida por muelles (`@/lib/dockMotion`), como
 * en macOS: al entrar, los iconos se hinchan; al moverse, la ola los sigue de cerca sin tirones; al salir, se desinflan.
 * Cada icono se escala desde su base con `transform`, sube un poco más que lo que crece y se desplaza lo justo para que
 * sus vecinos no se pisen; el fondo de vidrio se ensancha con ellos (`--extra`). Todo en un único cuadro de animación,
 * sin leer el diseño en cada movimiento. Con dedo, lápiz o «menos movimiento» no se agrandan. Un único rótulo flotante
 * (fuera de los iconos escalados) dice qué es cada uno, también con el teclado, y viaja pegado a su icono.
 */
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as RPE } from "react";
import { socialAria, useSocialLinks } from "@/components/social";
import { osApps, osCopy } from "@/data/os-copy";
import { createDockMotion, type DockMotion } from "@/lib/dockMotion";
import { AppIcon } from "./icons";
import { appTitle } from "./Apps";
import { prefersReducedMotion } from "./hooks";
import { DOCK_APPS } from "./types.ts";
import type { AppId, Win } from "./wm.ts";

type Props = {
  wins: readonly Win[];
  bouncing: ReadonlySet<AppId>;
  /** Launchpad abierto: su icono lleva el puntito. */
  launchpad: boolean;
  onOpen: (app: AppId) => void;
  onRestore: (key: string) => void;
  onLaunchpad: () => void;
};

/** Nueve cuadritos de colores: el icono de Launchpad. */
const LAUNCH_COLORS = ["#ff6b5e", "#ffbd2e", "#28c840", "#5ac8fa", "#d97757", "#af52de", "#34c759", "#0a84ff", "#ff9f0a"];
function LaunchGlyph() {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true">
      {LAUNCH_COLORS.map((c, i) => (
        <rect key={c + i} x={3 + (i % 3) * 9} y={3 + Math.floor(i / 3) * 9} width="6.4" height="6.4" rx="1.8" fill={c} />
      ))}
    </svg>
  );
}

/** Cuánto crece el icono bajo el puntero, a qué distancia deja de notarse y cuánto sube de más (px) en lo más alto. */
const MAX_SCALE = 1.62;
const RANGE = 150;
const LIFT = 12;

type Tip = { label: string; x: number };

export function Dock({ wins, bouncing, launchpad, onOpen, onRestore, onLaunchpad }: Props) {
  const links = useSocialLinks();
  const barRef = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const tipKey = useRef("");

  // El icono al que apunta el rótulo: en cada cuadro de la ola, el rótulo se recoloca sobre él (sin volver a pintar React).
  const tipEl = useRef<HTMLElement | null>(null);
  const tipNode = useRef<HTMLSpanElement>(null);
  const motion = useRef<DockMotion | null>(null);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const m = createDockMotion(bar, {
      items: "[data-dock-item], [data-dock-sep]",
      isIcon: (el) => el.dataset.dockItem !== undefined,
      maxScale: MAX_SCALE,
      range: RANGE,
      lift: LIFT,
      onFrame: () => {
        const el = tipEl.current;
        const node = tipNode.current;
        const x = el && m.centerOf(el);
        if (node && x != null) node.style.setProperty("--tip-x", `${x.toFixed(1)}px`);
      },
    });
    motion.current = m;
    return () => {
      m.stop();
      motion.current = null;
    };
  }, []);

  const strays = wins.filter((w) => w.min && !(DOCK_APPS as readonly string[]).includes(w.app));

  const showTip = (el: HTMLElement, label: string) => {
    const bar = barRef.current;
    if (!bar) return;
    const b = bar.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    tipEl.current = el;
    const x = Math.round(motion.current?.centerOf(el) ?? r.left + r.width / 2 - b.left);
    const k = `${label}|${x}`;
    if (k === tipKey.current) return;
    tipKey.current = k;
    setTip({ label, x });
  };
  const hideTip = () => {
    tipEl.current = null;
    tipKey.current = "";
    setTip(null);
  };

  const magnify = (e: RPE<HTMLElement>) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
    motion.current?.move(e.clientX);
  };

  const running = (app: AppId) => wins.filter((w) => w.app === app);

  return (
    <nav ref={barRef} className="os-dock" aria-label={osCopy.dockAria}
      onPointerEnter={(e) => e.pointerType === "mouse" && !prefersReducedMotion() && motion.current?.enter(e.clientX)}
      onPointerMove={magnify}
      onPointerLeave={() => {
        motion.current?.leave();
        hideTip();
      }}
    >
      <button
        type="button"
        className="os-dock-tile"
        data-dock-item=""
        data-dock="launchpad"
        data-running={launchpad ? "" : undefined}
        aria-label={osCopy.launchpad}
        aria-pressed={launchpad}
        onClick={onLaunchpad}
        onPointerEnter={(e) => showTip(e.currentTarget, osCopy.launchpad)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && showTip(e.currentTarget, osCopy.launchpad)}
        onBlur={hideTip}
      >
        <span className="os-icon" data-app="launchpad">
          <LaunchGlyph />
        </span>
        <span className="os-dot" aria-hidden="true" />
      </button>

      {DOCK_APPS.map((app) => {
        const mine = running(app);
        const all = mine.length > 0 && mine.every((w) => w.min);
        const name = osApps[app];
        const state = mine.length ? `, ${all ? osCopy.dockMinimized : osCopy.dockRunning}` : "";
        return (
          <button
            key={app}
            type="button"
            className="os-dock-tile"
            data-dock-item=""
            data-dock={app}
            data-running={mine.length ? "" : undefined}
            data-bounce={bouncing.has(app) ? "" : undefined}
            aria-label={`${osCopy.dockOpen(name)}${state}`}
            onClick={() => onOpen(app)}
            onPointerEnter={(e) => showTip(e.currentTarget, name)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && showTip(e.currentTarget, name)}
            onBlur={hideTip}
          >
            <AppIcon app={app} />
            <span className="os-dot" aria-hidden="true" />
          </button>
        );
      })}

      <i className="os-dock-sep" data-dock-sep="" aria-hidden="true" />

      <div className="os-dock-links" role="group" aria-label={osCopy.dockLinks} style={{ display: "contents" }}>
        {links.map((l) => (
          <a
            key={l.id}
            className="os-dock-tile"
            data-dock-item=""
            data-link={l.id}
            href={l.href}
            aria-label={socialAria(l)}
            {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}
            {...(l.download ? { download: "" } : {})}
            onPointerEnter={(e) => showTip(e.currentTarget, l.external ? `${l.label} ↗` : l.label)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && showTip(e.currentTarget, l.external ? `${l.label} ↗` : l.label)}
            onBlur={hideTip}
          >
            <span className="os-icon" data-link={l.id}>
              {l.icon("os-icon-brand")}
            </span>
          </a>
        ))}
      </div>

      {strays.length > 0 && (
        <>
          <i className="os-dock-sep" data-dock-sep="" aria-hidden="true" />
          {strays.map((w) => {
            const title = appTitle(w.app, w.arg);
            return (
              <button
                key={w.key}
                type="button"
                className="os-dock-tile"
                data-dock-item=""
                data-dock-win={w.key}
                data-running=""
                aria-label={`${osCopy.dockOpen(title)}, ${osCopy.dockMinimized}`}
                onClick={() => onRestore(w.key)}
                onPointerEnter={(e) => showTip(e.currentTarget, title)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && showTip(e.currentTarget, title)}
                onBlur={hideTip}
              >
                <AppIcon app={w.app} />
                <span className="os-dot" aria-hidden="true" />
              </button>
            );
          })}
        </>
      )}

      {tip && (
        <span ref={tipNode} className="os-dock-tip" style={{ "--tip-x": `${tip.x}px` } as CSSProperties} aria-hidden="true">
          <span className="os-dock-tip-in">{tip.label}</span>
        </span>
      )}
    </nav>
  );
}
