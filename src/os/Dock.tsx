/**
 * El dock del escritorio: las siete aplicaciones, un separador, los enlaces (GitHub, LinkedIn si hay URL, Gmail y el CV)
 * y, tras otro separador, las ventanas minimizadas que no tienen icono propio (las fichas de proyecto).
 *
 * La magnificación sigue al ratón como una ola (coseno de la distancia): cada icono se escala desde su base con
 * `transform`, sube un poco más que lo que crece y se desplaza lo justo para que sus vecinos no se pisen; el fondo de
 * vidrio se ensancha con ellos (`--extra`). Al entrar, los iconos llegan a su tamaño con una transición corta y luego
 * siguen al puntero sin retraso. Con dedo, lápiz o «menos movimiento» no se agrandan. Un único rótulo flotante (fuera
 * de los iconos escalados) dice qué es cada uno, también con el teclado: entra con un fundido y se desliza de un icono
 * a otro con `transform`.
 */
import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent as RPE } from "react";
import { socialAria, useSocialLinks } from "@/components/social";
import { osApps, osCopy } from "@/data/os-copy";
import { AppIcon } from "./icons";
import { appTitle } from "./Apps";
import { prefersReducedMotion } from "./hooks";
import { DOCK_APPS } from "./types.ts";
import type { AppId, Win } from "./wm.ts";

type Props = {
  wins: readonly Win[];
  bouncing: ReadonlySet<AppId>;
  onOpen: (app: AppId) => void;
  onRestore: (key: string) => void;
};

/** Cuánto crece el icono bajo el puntero, a qué distancia deja de notarse y cuánto sube de más (px) en lo más alto. */
const MAX_SCALE = 1.62;
const RANGE = 150;
const LIFT = 12;

type Tip = { label: string; x: number };

export function Dock({ wins, bouncing, onOpen, onRestore }: Props) {
  const links = useSocialLinks();
  const barRef = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const tipKey = useRef("");

  const strays = wins.filter((w) => w.min && !(DOCK_APPS as readonly string[]).includes(w.app));

  const showTip = (el: HTMLElement, label: string) => {
    const bar = barRef.current;
    if (!bar) return;
    const b = bar.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2 - b.left);
    const k = `${label}|${x}`;
    if (k === tipKey.current) return;
    tipKey.current = k;
    setTip({ label, x });
  };
  const hideTip = () => {
    tipKey.current = "";
    setTip(null);
  };

  // Al entrar con el ratón, los iconos crecen con la transición (`data-hover`) y, pasado ese instante, siguen al puntero.
  const settle = useRef(0);

  const reset = () => {
    const bar = barRef.current;
    if (!bar) return;
    window.clearTimeout(settle.current);
    settle.current = 0;
    bar.dataset.hover = "";
    bar.style.removeProperty("--extra");
    bar.style.removeProperty("--rise");
    for (const el of bar.querySelectorAll<HTMLElement>("[data-dock-item], [data-dock-sep]")) el.style.removeProperty("transform");
  };

  const magnify = (e: RPE<HTMLElement>) => {
    const bar = barRef.current;
    if (!bar || e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const items = Array.from(bar.querySelectorAll<HTMLElement>("[data-dock-item], [data-dock-sep]"));
    const px = e.clientX - bar.getBoundingClientRect().left;
    const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
    const geo = items.map((el) => ({ el, w: el.offsetWidth, h: el.offsetHeight, c: el.offsetLeft + el.offsetWidth / 2, icon: el.dataset.dockItem !== undefined }));
    // La ola: 1 bajo el puntero y 0 a `RANGE` px, con la forma de medio coseno (sin escalones en los bordes).
    const waves = geo.map((g) => (g.icon ? (Math.cos(Math.PI * Math.min(1, Math.abs(px - g.c) / RANGE)) + 1) / 2 : 0));
    const extra = geo.reduce((sum, g, i) => sum + g.w * (MAX_SCALE - 1) * (waves[i] ?? 0), 0);
    let x = (geo[0] ? geo[0].c - geo[0].w / 2 : 0) - extra / 2;
    let rise = 0;
    geo.forEach((g, i) => {
      const wave = waves[i] ?? 0;
      const s = 1 + (MAX_SCALE - 1) * wave;
      const width = g.w * s;
      const center = x + width / 2;
      const lift = LIFT * wave;
      rise = Math.max(rise, g.h * (s - 1) + lift);
      g.el.style.transform = `translate(${(center - g.c).toFixed(2)}px, ${(-lift).toFixed(2)}px) scale(${s.toFixed(3)})`;
      x += width + gap;
    });
    bar.style.setProperty("--extra", `${extra.toFixed(1)}px`);
    bar.style.setProperty("--rise", `${rise.toFixed(1)}px`);
    if (bar.dataset.hover !== undefined && !settle.current) {
      settle.current = window.setTimeout(() => {
        settle.current = 0;
        if (barRef.current?.matches(":hover")) delete barRef.current.dataset.hover;
      }, 160);
    }
  };

  const running = (app: AppId) => wins.filter((w) => w.app === app);

  return (
    <nav ref={barRef} className="os-dock" aria-label={osCopy.dockAria} data-hover="" onPointerMove={magnify} onPointerLeave={() => { reset(); hideTip(); }}>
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
        <span className="os-dock-tip" style={{ "--tip-x": `${tip.x}px` } as CSSProperties} aria-hidden="true">
          <span className="os-dock-tip-in">{tip.label}</span>
        </span>
      )}
    </nav>
  );
}
