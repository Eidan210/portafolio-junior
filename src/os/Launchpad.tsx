/**
 * Launchpad, como el de macOS: una capa a pantalla completa sobre el fondo desenfocado con todas las apps del
 * escritorio y una ficha por proyecto. Se abre desde su icono del dock o con F4; entra con el zoom de macOS (los iconos
 * llegan desde un poco más grandes y se asientan con un muelle) y sale al revés.
 *
 * Escribir filtra al momento; Intro abre el primero; las flechas se mueven por la cuadrícula; Esc o un clic en el fondo
 * la cierran (solo a ella, no al escritorio). Con movimiento reducido aparece y se va sin zoom.
 */
import { Search } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { osApps, osCopy } from "@/data/os-copy";
import { projects } from "@/data/projects";
import { AppIcon } from "./icons";
import { norm, prefersReducedMotion } from "./hooks";
import type { OsApi } from "./types.ts";
import { DOCK_APPS } from "./types.ts";
import type { AppId } from "./wm.ts";

type Item = { id: string; label: string; app: AppId; arg?: string; keywords: string };

/** Lo que dura la salida (ms): coincide con `os-launch-out` en os.css. */
const OUT_MS = 240;

export function Launchpad({ api, onClose }: { api: OsApi; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [leaving, setLeaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const timer = useRef(0);

  useEffect(() => {
    inputRef.current?.focus();
    return () => window.clearTimeout(timer.current);
  }, []);

  const all = useMemo<Item[]>(
    () => [
      ...DOCK_APPS.map((app) => ({ id: app, label: osApps[app], app, keywords: app })),
      ...projects.map((p) => ({ id: `ficha-${p.id}`, label: p.title, app: "ficha" as const, arg: p.id, keywords: `${p.repo} ${p.stack.join(" ")}` })),
    ],
    [],
  );

  const items = useMemo(() => {
    const q = norm(query.trim());
    return q ? all.filter((it) => norm(`${it.label} ${it.keywords}`).includes(q)) : all;
  }, [all, query]);

  const close = (then?: () => void) => {
    if (leaving) return;
    if (prefersReducedMotion()) {
      onClose();
      then?.();
      return;
    }
    setLeaving(true);
    timer.current = window.setTimeout(() => {
      onClose();
      then?.();
    }, OUT_MS);
  };

  const launch = (it: Item | undefined) => {
    if (!it) return;
    // Como en macOS: la capa se va y la app se abre detrás, ya con el escritorio a la vista.
    close(() => (it.arg !== undefined ? api.open(it.app, it.arg) : api.open(it.app)));
  };

  /** Flechas por la cuadrícula: las columnas son los iconos que comparten fila con el primero. */
  const moveFocus = (e: KeyboardEvent<HTMLUListElement>) => {
    const buttons = Array.from(gridRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0 || !buttons.length) return;
    const top = buttons[0]?.offsetTop ?? 0;
    const cols = Math.max(1, buttons.filter((b) => b.offsetTop === top).length);
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const next = buttons[i + delta];
    if (next) next.focus();
    else if (e.key === "ArrowUp") inputRef.current?.focus();
  };

  return (
    <div
      className="os-launch"
      data-leaving={leaving ? "" : undefined}
      role="dialog"
      aria-label={osCopy.launchpadAria}
      onPointerDown={(e) => {
        const t = e.target as HTMLElement;
        if (!t.closest("button, input")) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "F4") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <label className="os-launch-field">
        <Search aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          aria-label={osCopy.launchpadSearch}
          placeholder={osCopy.launchpadSearch}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              launch(items[0]);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              gridRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
            }
          }}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </label>

      {items.length === 0 ? (
        <p className="os-launch-empty">{osCopy.launchpadEmpty}</p>
      ) : (
        <ul ref={gridRef} className="os-launch-grid" onKeyDown={moveFocus}>
          {items.map((it, i) => (
            <li key={it.id} style={{ "--i": Math.min(i, 24) } as React.CSSProperties}>
              <button type="button" className="os-launch-item" onClick={() => launch(it)}>
                <span className="os-launch-icon">
                  <AppIcon app={it.app} />
                </span>
                <span className="os-launch-label">{it.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
