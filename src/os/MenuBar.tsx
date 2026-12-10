/**
 * La barra de menú del escritorio: el menú del sistema (con el logotipo de Clawd), el nombre de la app activa con su
 * menú, «Ventana» y «Ayuda» y, a la derecha, «No molestar» si está activado, la red y la batería de verdad (las del
 * navegador; sin batería que leer, no se enseña), la búsqueda con su atajo, el Centro de Control, el reloj de
 * Floridablanca y el botón que devuelve a la escena 3D (Esc).
 *
 * Los menús son `role="menu"` de verdad: se abren con un clic, al pasar de uno a otro con el menú abierto cambian al
 * pasar el cursor, y se recorren con las flechas, Inicio, Fin, Intro y Esc. Esc cierra el menú y no llega al escritorio.
 */
import { BatteryCharging, BatteryFull, BatteryLow, BatteryMedium, BatteryWarning, Box, Check, MoonStar, Search, Wifi, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { osCopy } from "@/data/os-copy";
import { CC_ID, ControlGlyph } from "./ControlCenter";
import { searchHotkey, useBattery, useClock, useOnline } from "./hooks";

const CLAWD = `${import.meta.env.BASE_URL}clawd/clawd-happy.png`;

export type MenuItem = { label: string; onSelect: () => void; hint?: string; disabled?: boolean; checked?: boolean; dim?: boolean } | "sep";

type MenuDef = { id: string; trigger: ReactNode; label: string; items: readonly MenuItem[]; strong?: boolean };

type Props = {
  appName: string;
  system: readonly MenuItem[];
  app: readonly MenuItem[];
  window: readonly MenuItem[];
  help: readonly MenuItem[];
  /** Centro de Control abierto, «No molestar» activado. */
  cc: boolean;
  dnd: boolean;
  onControlCenter: () => void;
  onSearch: () => void;
  onLeave: () => void;
};

export function MenuBar({ appName, system, app, window: windowItems, help, cc, dnd, onControlCenter, onSearch, onLeave }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const barRef = useRef<HTMLElement>(null);
  const { time, day } = useClock();
  const online = useOnline();
  const battery = useBattery();

  // Un clic fuera, o el foco que se va de la barra, cierra el menú.
  useEffect(() => {
    if (!open) return;
    const bar = barRef.current;
    const onDown = (e: PointerEvent) => {
      if (bar && !bar.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  const menus: readonly MenuDef[] = [
    {
      id: "system",
      label: osCopy.systemMenuAria,
      trigger: <img src={CLAWD} alt="" draggable={false} className="os-bar-logo" />,
      items: system,
    },
    { id: "app", label: appName, trigger: appName, items: app, strong: true },
    { id: "window", label: osCopy.menuWindow, trigger: osCopy.menuWindow, items: windowItems },
    { id: "help", label: osCopy.menuHelp, trigger: osCopy.menuHelp, items: help },
  ];

  return (
    <header ref={barRef} className="os-menubar">
      <div className="os-bar-left" role="menubar" aria-label={osCopy.systemMenuAria}>
        {menus.map((m) => (
          <MenuButton key={m.id} def={m} open={open === m.id} anyOpen={open !== null} onOpen={() => setOpen(m.id)} onClose={() => setOpen(null)} />
        ))}
      </div>

      <div className="os-bar-right">
        {dnd && (
          <span className="os-bar-glyph" title={osCopy.dndOn} role="img" aria-label={osCopy.dndOn}>
            <MoonStar aria-hidden="true" />
          </span>
        )}
        <span className="os-bar-glyph" title={online ? osCopy.online : osCopy.offline} role="img" aria-label={online ? osCopy.online : osCopy.offline}>
          {online ? <Wifi aria-hidden="true" /> : <WifiOff aria-hidden="true" />}
        </span>
        {battery && (
          <span className="os-bar-glyph" title={osCopy.batteryLevel(battery.pct, battery.charging)} role="img" aria-label={osCopy.batteryLevel(battery.pct, battery.charging)}>
            <BatteryGlyph pct={battery.pct} charging={battery.charging} />
          </span>
        )}
        <button type="button" className="os-bar-btn os-bar-search" onClick={onSearch} aria-label={`${osCopy.search} (${searchHotkey})`} title={`${osCopy.search} (${searchHotkey})`}>
          <Search aria-hidden="true" />
          <kbd aria-hidden="true">{searchHotkey}</kbd>
        </button>
        <button
          type="button"
          className="os-bar-btn os-bar-cc"
          data-cc-toggle=""
          aria-haspopup="dialog"
          aria-expanded={cc}
          aria-controls={cc ? CC_ID : undefined}
          aria-label={osCopy.controlCenter}
          title={osCopy.controlCenter}
          data-open={cc ? "" : undefined}
          onClick={() => {
            setOpen(null);
            onControlCenter();
          }}
        >
          <ControlGlyph />
        </button>
        <time className="os-bar-clock" aria-label={osCopy.clockAria(time)}>
          <span className="os-bar-day">{day}</span> {time}
        </time>
        <button type="button" className="os-leave" onClick={onLeave} aria-label={osCopy.leave} title={osCopy.leave}>
          <Box aria-hidden="true" />
          <span>{osCopy.leaveScene}</span>
          <kbd aria-hidden="true">Esc</kbd>
        </button>
      </div>
    </header>
  );
}

function BatteryGlyph({ pct, charging }: { pct: number; charging: boolean }) {
  if (charging) return <BatteryCharging aria-hidden="true" />;
  if (pct >= 70) return <BatteryFull aria-hidden="true" />;
  if (pct >= 35) return <BatteryMedium aria-hidden="true" />;
  if (pct >= 12) return <BatteryLow aria-hidden="true" />;
  return <BatteryWarning aria-hidden="true" />;
}

function MenuButton({ def, open, anyOpen, onOpen, onClose }: { def: MenuDef; open: boolean; anyOpen: boolean; onOpen: () => void; onClose: () => void }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Al abrir con teclado o clic, el foco va al primer elemento que se puede elegir.
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus({ preventScroll: true });
  }, [open]);

  const items = (): HTMLElement[] => Array.from(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const els = items();
    const i = els.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      els[(n + els.length) % els.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(els.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      trigger.current?.focus();
    } else if (e.key === "Tab") onClose();
  };

  return (
    <div className="os-menu" data-open={open ? "" : undefined} onKeyDown={open ? onKeyDown : undefined}>
      <button
        ref={trigger}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={def.label}
        className="os-bar-btn os-menu-trigger"
        data-strong={def.strong ? "" : undefined}
        onClick={() => (open ? onClose() : onOpen())}
        onPointerEnter={() => anyOpen && !open && onOpen()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        {def.trigger}
      </button>
      {open && (
        <ul ref={list} className="os-menu-list" role="menu" aria-label={def.label}>
          {def.items.map((it, i) =>
            it === "sep" ? (
              <li key={`sep-${i}`} role="separator" className="os-menu-sep" />
            ) : (
              <li key={`${it.label}-${i}`} role="none">
                <button
                  type="button"
                  role="menuitem"
                  disabled={it.disabled}
                  data-dim={it.dim ? "" : undefined}
                  onClick={() => {
                    onClose();
                    it.onSelect();
                  }}
                >
                  <span className="os-menu-check" aria-hidden="true">{it.checked && <Check />}</span>
                  <span className="os-menu-text">{it.label}</span>
                  {it.hint && <kbd>{it.hint}</kbd>}
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
