/**
 * El escritorio de Eidan: al pulsar una pantalla de la escena el visitante «entra al computador» y ve un sistema
 * parecido a macOS hecho a mano, con fondo de pantalla (de día o de noche), barra de menú, iconos en el escritorio,
 * ventanas que se arrastran, redimensionan, minimizan hacia el dock y amplían, un dock con magnificación, búsqueda
 * (Ctrl K), avisos y siete aplicaciones: Proyectos, Terminal, Notas, Correo, GitHub, Acerca de mí y Ajustes.
 *
 * Es un `<dialog>` modal nativo: el navegador lo pone sobre toda la página, atrapa el foco, deja inerte lo de detrás y
 * devuelve el foco a la pantalla pulsada al cerrarlo. Esc cierra primero lo de encima (búsqueda, menú, la ventana
 * activa) y, si no queda nada, vuelve a la escena. En pantalla estrecha el mismo escritorio se vuelve la pantalla de
 * inicio de un teléfono (`Mobile.tsx`).
 *
 * La lógica de ventanas (`wm.ts`) y la de la terminal (`terminal.ts`) son puras y tienen sus pruebas con `node --test`;
 * aquí solo se conectan con el DOM.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { osApps, osCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import { centerOf } from "@/scene/panels";
import type { Origin } from "@/scene/panels";
import { AppBody, appTitle } from "./Apps";
import { ControlCenter } from "./ControlCenter";
import type { TerminalCommand } from "./Apps";
import { Dock } from "./Dock";
import { prefersReducedMotion, useActivate, useNarrow } from "./hooks";
import { DocIcon, FolderGlyph } from "./icons";
import { MenuBar } from "./MenuBar";
import type { MenuItem } from "./MenuBar";
import { Mobile } from "./Mobile";
import type { MobileEntry } from "./Mobile";
import { Notices } from "./Notices";
import type { OsPrefs } from "./prefs.ts";
import { dimOpacity, readPrefs, writePrefs } from "./prefs.ts";
import { setVolume as setSoundVolume } from "./sound";
import { Launchpad } from "./Launchpad";
import { Spotlight } from "./Spotlight";
import type { OsApi, Portal, PortalBox } from "./types.ts";
import { APP_SIZES } from "./types.ts";
import { Wallpaper } from "./Wallpaper";
import { Window } from "./Window";
import type { WinHandle } from "./Window";
import type { Area, AppId, Keep, Win } from "./wm.ts";
import { activeKey, initialWm, wmReducer } from "./wm.ts";
import "./os.css";

export type EscritorioProps = {
  /** Primera ventana que se abre (en teléfono, la primera pantalla). Sin ella, el escritorio llega vacío. */
  initialApp?: AppId;
  /** Orden que ejecuta la Terminal al abrirse (capturas y pruebas). */
  initialCommand?: string;
  /** Punto de la página de donde «sale» el zoom al entrar (el centro de la pantalla pulsada). */
  origin?: Origin | null;
  /** Con la escena 3D: el escritorio nace dentro de la pantalla que la cámara está atravesando (ver `Portal`). */
  portal?: Portal;
  night: boolean;
  onNight: (night: boolean) => void;
  onLeave: () => void;
};

/** Lo que tarda la cámara en atravesar la pantalla al entrar y en volver a encuadrarla al salir. */
const PORTAL_IN_MS = 820;
const PORTAL_OUT_MS = 680;
/** Fundido con la imagen de la pantalla 3D, al empezar a entrar y al terminar de salir. */
const PORTAL_FADE_MS = 220;

/** Tamaño de maquetación de la ventana del portal, medido una vez por vuelo (leerlo en cada cuadro forzaba un recálculo). */
type LensSize = { W: number; H: number };

function lensSize(lens: HTMLElement): LensSize {
  return { W: Math.max(1, lens.offsetWidth), H: Math.max(1, lens.offsetHeight) };
}

/**
 * Pinta el escritorio como la imagen de la pantalla 3D que se ve en `r` (px del viewport). El contenido va a la escala con
 * que cubre la pantalla (hasta su tamaño real) y la ventana recorta lo que cae fuera de ella; a la vez que la escala llega a
 * 1, el centro pasa del de la pantalla al de la ventana del navegador, así que el final es exactamente el escritorio
 * quieto. `s0`: la escala con la pantalla solo encuadrada. Solo escribe `transform` y `opacity`: no lee la maquetación.
 */
function paintPortal(lens: HTMLElement, screen: HTMLElement, { W, H }: LensSize, r: PortalBox, s0: number, alpha: number) {
  const s = Math.min(1, Math.max(r.w / W, r.h / H));
  const b = s0 >= 1 ? 1 : Math.min(1, Math.max(0, (s - s0) / (1 - s0)));
  const rcx = r.x + r.w / 2;
  const rcy = r.y + r.h / 2;
  const tx = rcx + (W / 2 - rcx) * b - (W * s) / 2;
  const ty = rcy + (H / 2 - rcy) * b - (H * s) / 2;
  // La ventana: la pantalla, dentro del viewport y del propio contenido (sin huecos por donde asome la imagen 3D).
  const l = Math.max(r.x, 0, tx);
  const t = Math.max(r.y, 0, ty);
  const rr = Math.min(r.x + r.w, W, tx + W * s);
  const bb = Math.min(r.y + r.h, H, ty + H * s);
  const sw = Math.max(1e-4, (rr - l) / W);
  const sh = Math.max(1e-4, (bb - t) / H);
  lens.style.transform = `translate(${l.toFixed(2)}px, ${t.toFixed(2)}px) scale(${sw.toFixed(5)}, ${sh.toFixed(5)})`;
  screen.style.transform = `translate(${((tx - l) / sw).toFixed(2)}px, ${((ty - t) / sh).toFixed(2)}px) scale(${(s / sw).toFixed(5)}, ${(s / sh).toFixed(5)})`;
  lens.style.opacity = alpha >= 1 ? "" : Math.max(0, alpha).toFixed(3);
}

function clearPortal(lens: HTMLElement | null, screen: HTMLElement | null) {
  for (const el of [lens, screen]) {
    if (!el) continue;
    el.style.transform = "";
    el.style.opacity = "";
  }
}

/** La escala con que el contenido cubre la pantalla `r`, sin pasar de su tamaño real. */
function coverScale({ W, H }: LensSize, r: PortalBox) {
  return Math.min(1, Math.max(r.w / W, r.h / H));
}

/**
 * Las franjas que una ventana nueva intenta no tapar (`placement` en wm.ts): la columna de iconos y la de avisos, con
 * un respiro de 14 y 12 px. Medidas sobre la maqueta (`offset*`), que el zoom de entrada no altera.
 */
function keepClear(icons: HTMLElement | null, screen: HTMLElement | null, areaW: number): { keep?: Keep } {
  const notices = screen?.querySelector<HTMLElement>(".os-notices");
  if (!icons || !notices || areaW <= 0) return {};
  return { keep: { left: icons.offsetLeft + icons.offsetWidth + 14, right: Math.max(0, areaW - notices.offsetLeft) + 12 } };
}

function downloadCv() {
  const a = document.createElement("a");
  a.href = profile.cv;
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function DeskIcon({ label, selected, onSelect, onOpen, children }: { label: string; selected: boolean; onSelect: () => void; onOpen: () => void; children: React.ReactNode }) {
  const act = useActivate(onSelect, onOpen);
  return (
    <li>
      <button type="button" className="os-desk-icon" aria-pressed={selected} {...act}>
        <span className="os-desk-art">{children}</span>
        <span className="os-desk-label">{label}</span>
      </button>
    </li>
  );
}

export default function Escritorio({ initialApp, initialCommand, origin = null, portal, night, onNight, onLeave }: EscritorioProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef(portal);
  portalRef.current = portal;
  const areaRef = useRef<HTMLDivElement>(null);
  const iconsRef = useRef<HTMLUListElement>(null);
  const narrow = useNarrow();
  const narrowRef = useRef(narrow);
  narrowRef.current = narrow;

  const [wm, dispatch] = useReducer(wmReducer, initialWm);
  const wmRef = useRef(wm);
  wmRef.current = wm;
  const [stack, setStack] = useState<readonly MobileEntry[]>([]);
  const stackRef = useRef(stack);
  stackRef.current = stack;
  const area = useRef<Area>({ w: 0, h: 0 });
  const handles = useRef(new Map<string, WinHandle>());
  const [spot, setSpot] = useState(false);
  const [launch, setLaunch] = useState(false);
  const launchRef = useRef(false);
  launchRef.current = launch;
  const spotRef = useRef(spot);
  spotRef.current = spot;
  const [cc, setCc] = useState(false);
  const ccRef = useRef(cc);
  ccRef.current = cc;
  const [prefs, setPrefs] = useState<OsPrefs>(readPrefs);
  const [command, setCommand] = useState<TerminalCommand | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [bouncing, setBouncing] = useState<ReadonlySet<AppId>>(new Set());
  const counter = useRef(0);
  const startedAt = useRef(Date.now());
  const leaving = useRef(false);

  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;

  /* ---------- entrar y salir ---------- */

  const finish = useCallback(() => onLeaveRef.current(), []);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const screen = screenRef.current;
    if (!screen || prefersReducedMotion()) {
      finish();
      return;
    }
    // Por el portal: la cámara retrocede desde dentro de la pantalla y el escritorio se encoge con ella hasta volver a ser
    // su imagen (y se funde con la pantalla 3D al final).
    const p = portalRef.current;
    const lens = lensRef.current;
    const dialog = dialogRef.current;
    const home = p?.rect();
    if (p && lens && dialog && home) {
      const size = lensSize(lens);
      const s0 = coverScale(size, home);
      dialog.dataset.portal = "out";
      // El fundido va con el reloj del vuelo: se apaga en sus últimos ms, a la par que la cámara.
      p.leave(PORTAL_OUT_MS, (r, t) => paintPortal(lens, screen, size, r, s0, Math.min(1, (PORTAL_OUT_MS - t) / PORTAL_FADE_MS)))
        .then(finish)
        .catch(finish);
      return;
    }
    const anim = screen.animate(
      [
        { transform: "scale(1)", opacity: 1 },
        { transform: origin ? "scale(0.12)" : "scale(0.98)", opacity: 0 },
      ],
      { duration: 360, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "forwards" },
    );
    anim.finished.then(finish).catch(finish);
  }, [origin, finish]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const screen = screenRef.current;
    const lens = lensRef.current;
    const p = portalRef.current;
    const still = prefersReducedMotion();
    // Por el portal: antes del primer pintado el escritorio ya está dentro de la pantalla 3D, invisible; luego la cámara la
    // atraviesa y él crece con ella hasta llenar la ventana.
    const home = p && lens && screen && !still ? p.rect() : null;
    let alive = true;
    // Antes de `showModal()`: el fondo y el telón ya salen transparentes y la página no se bloquea todavía.
    if (home) dialog.dataset.portal = "in";
    if (!dialog.open) dialog.showModal();
    // `showModal()` deja el foco en el primer control (en el teléfono, «Salir», con su anillo); mejor en el propio diálogo.
    dialog.focus({ preventScroll: true });
    if (home && lens && screen && p) {
      // Ya abierto (antes no tiene tamaño que medir).
      const size = lensSize(lens);
      const s0 = coverScale(size, home);
      paintPortal(lens, screen, size, home, s0, 0);
      const done = () => {
        if (!alive || leaving.current) return;
        delete dialog.dataset.portal;
        clearPortal(lens, screen);
      };
      // El fundido de entrada va con el reloj del vuelo (empieza en su primer cuadro, como la cámara).
      p.enter(PORTAL_IN_MS, (r, t) => {
        if (alive && !leaving.current) paintPortal(lens, screen, size, r, s0, Math.min(1, t / PORTAL_FADE_MS));
      })
        .then(done)
        .catch(done);
    } else if (screen && !still) {
      screen.animate(
        [
          { transform: origin ? "scale(0.12)" : "scale(0.985)", opacity: 0 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: origin ? 560 : 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }
    return () => {
      alive = false;
      if (dialog.open) dialog.close();
    };
    // Solo al montarse: `origin` y `portal` son los de la entrada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- área de trabajo ---------- */

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => {
      // Tamaño de maquetación y no `getBoundingClientRect()`: durante la animación de entrada la pantalla está escalada
      // (a 0,12 al venir de un monitor) y se mediría un área diminuta que nadie volvería a corregir.
      const next = { w: el.offsetWidth, h: el.offsetHeight };
      if (next.w === area.current.w && next.h === area.current.h) return;
      area.current = next;
      dispatch({ type: "fit", area: next });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [narrow]);

  /* ---------- abrir y cerrar apps ---------- */

  const open = useCallback((app: AppId, arg?: string) => {
    if (narrowRef.current) {
      setStack((s) => {
        const top = s[s.length - 1];
        if (top && top.app === app && top.arg === arg) return s;
        return [...s, { app, ...(arg !== undefined ? { arg } : {}) }];
      });
      return;
    }
    dispatch({ type: "open", app, ...(arg !== undefined ? { arg } : {}), size: APP_SIZES[app], area: area.current, ...keepClear(iconsRef.current, screenRef.current, area.current.w) });
  }, []);

  const close = useCallback((key: string) => {
    if (narrowRef.current) {
      setStack((s) => s.slice(0, -1));
      return;
    }
    const h = handles.current.get(key);
    if (h) h.close();
    else dispatch({ type: "close", key });
  }, []);

  const runInTerminal = useCallback(
    (text: string) => {
      counter.current += 1;
      setCommand({ n: counter.current, text });
      open("terminal");
    },
    [open],
  );

  const api = useMemo<OsApi>(
    () => ({
      open,
      close,
      leave,
      night,
      setNight: onNight,
      wallpaper: prefs.wallpaper,
      setWallpaper: (wallpaper) => setPrefs((p) => ({ ...p, wallpaper })),
      brightness: prefs.brightness,
      setBrightness: (brightness) => setPrefs((p) => ({ ...p, brightness })),
      volume: prefs.volume,
      setVolume: (volume) => setPrefs((p) => ({ ...p, volume })),
      dnd: prefs.dnd,
      setDnd: (dnd) => setPrefs((p) => ({ ...p, dnd })),
      runInTerminal,
      narrow,
      startedAt: startedAt.current,
    }),
    [open, close, leave, night, onNight, prefs, runInTerminal, narrow],
  );

  // Las preferencias se recuerdan, y el volumen llega al sintetizador de sonidos.
  useEffect(() => writePrefs(prefs), [prefs]);
  useEffect(() => setSoundVolume(prefs.volume / 100), [prefs.volume]);
  // La búsqueda y el teléfono no conviven con el Centro de Control.
  useEffect(() => {
    if (spot || narrow) setCc(false);
  }, [spot, narrow]);

  const closeCc = useCallback((refocus: boolean) => {
    setCc(false);
    if (refocus) dialogRef.current?.querySelector<HTMLElement>("[data-cc-toggle]")?.focus({ preventScroll: true });
  }, []);

  // Primera app (y orden de la terminal) pedidas al entrar.
  useEffect(() => {
    if (initialApp) {
      if (initialApp === "terminal" && initialCommand) runInTerminal(initialCommand);
      else open(initialApp);
    }
    // Solo al montarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- foco y rebote del dock ---------- */

  const active = activeKey(wm);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const win = areaRef.current?.querySelector<HTMLElement>(".os-window[data-active]");
      if (win) {
        if (win.contains(document.activeElement)) return;
        (win.querySelector<HTMLElement>("[data-autofocus]") ?? win).focus({ preventScroll: true });
      } else if (!dialog.contains(document.activeElement)) {
        // Sin ventanas (o al cerrar la que tenía el foco, que lo deja en <body>): el foco vuelve al diálogo.
        dialog.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [active, stack.length]);

  const seen = useRef<ReadonlySet<AppId>>(new Set());
  useEffect(() => {
    const now = new Set(wm.wins.map((w) => w.app));
    const fresh = [...now].filter((a) => !seen.current.has(a));
    seen.current = now;
    if (!fresh.length) return;
    setBouncing(new Set(fresh));
    // Dos saltos de 0,62 s (`os-bounce` en os.css): el atributo se quita cuando terminan, no a mitad.
    const id = window.setTimeout(() => setBouncing(new Set()), 1300);
    return () => window.clearTimeout(id);
  }, [wm.wins]);

  /* ---------- teclado ---------- */

  const closeTop = useCallback(() => {
    if (spotRef.current) {
      setSpot(false);
      return;
    }
    if (ccRef.current) {
      closeCc(true);
      return;
    }
    if (narrowRef.current) {
      if (stackRef.current.length) setStack((s) => s.slice(0, -1));
      else leave();
      return;
    }
    // La de más arriba que no se esté ya cerrando: dos Esc seguidos cierran la ventana y salen, sin esperar a su animación.
    let top: Win | undefined;
    for (const w of wmRef.current.wins) {
      if (w.min || handles.current.get(w.key)?.isClosing()) continue;
      if (!top || w.z > top.z) top = w;
    }
    if (top) close(top.key);
    else leave();
  }, [close, closeCc, leave]);

  // En el documento y no solo en el diálogo: al cerrar la ventana que tenía el foco este pasa a <body> y Esc o Ctrl K
  // dejarían de llegar. Los menús y la búsqueda detienen su propio Esc antes de que suba hasta aquí.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!dialogRef.current?.open || e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setLaunch(false);
        setSpot(true);
      } else if (e.key === "F4" && !narrowRef.current) {
        // F4 abre y cierra Launchpad, como en los teclados de Mac.
        e.preventDefault();
        setLaunch((v) => !v);
      } else if (e.key === "Escape" && launchRef.current) {
        e.preventDefault();
        setLaunch(false);
      } else if (e.key === "Escape") {
        e.preventDefault();
        // Mantener Esc pulsado no debe ir cerrándolo todo hasta salir.
        if (!e.repeat) closeTop();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeTop]);

  // Plan B del navegador: si cierra el diálogo por su cuenta, se sale (no si el diálogo se reabrió en StrictMode).
  const onClosed = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (!e.currentTarget.open) leave();
  };

  /* ---------- menús ---------- */

  const activeWin: Win | undefined = wm.wins.find((w) => w.key === active);
  const appName = activeWin ? osApps[activeWin.app] : osCopy.desktopName;
  const none = { label: osCopy.menuNoWindows, onSelect: () => {}, disabled: true } satisfies MenuItem;

  const systemMenu: readonly MenuItem[] = [
    { label: osCopy.menuAbout, onSelect: () => open("acerca") },
    { label: osCopy.menuSettings, onSelect: () => open("ajustes") },
    "sep",
    { label: osCopy.menuCv, onSelect: downloadCv },
    { label: night ? osCopy.menuToLight : osCopy.menuToDark, onSelect: () => onNight(!night) },
    "sep",
    { label: osCopy.menuLeave, onSelect: leave, hint: "Esc" },
  ];
  const appMenu: readonly MenuItem[] = activeWin
    ? [
        { label: osCopy.menuClose, onSelect: () => close(activeWin.key) },
        { label: osCopy.menuQuit(appName), onSelect: () => wm.wins.filter((w) => w.app === activeWin.app).forEach((w) => close(w.key)) },
      ]
    : [none];
  const windowMenu: readonly MenuItem[] = [
    { label: osCopy.menuMinimize, onSelect: () => activeWin && handles.current.get(activeWin.key)?.minimize(), disabled: !activeWin },
    { label: osCopy.menuZoom, onSelect: () => activeWin && dispatch({ type: "toggleMax", key: activeWin.key, area: area.current }), disabled: !activeWin },
    { label: osCopy.menuClose, onSelect: () => activeWin && close(activeWin.key), disabled: !activeWin },
    "sep",
    { label: osCopy.menuCloseAll, onSelect: () => dispatch({ type: "closeAll" }), disabled: wm.wins.length === 0 },
    "sep",
    ...(wm.wins.length
      ? wm.wins.map((w): MenuItem => ({ label: appTitle(w.app, w.arg), checked: w.key === active, dim: w.min, onSelect: () => dispatch({ type: "focus", key: w.key }) }))
      : [none]),
  ];
  const helpMenu: readonly MenuItem[] = [
    { label: osCopy.menuSearch, hint: "Ctrl K", onSelect: () => setSpot(true) },
    { label: osCopy.menuShortcuts, onSelect: () => open("ajustes", "atajos") },
  ];

  /* ---------- dock y ventanas ---------- */

  const dockPoint = useCallback((w: Win) => {
    const sel = `[data-dock-win="${w.key}"], [data-dock="${w.app === "ficha" ? "proyectos" : w.app}"]`;
    return centerOf(document.querySelector(sel));
  }, []);
  const register = useCallback((key: string, h: WinHandle | null) => {
    if (h) handles.current.set(key, h);
    else handles.current.delete(key);
  }, []);
  const restore = useCallback((key: string) => dispatch({ type: "focus", key }), []);

  const back = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const home = useCallback(() => setStack([]), []);

  return (
    <dialog
      ref={dialogRef}
      className="os-root"
      tabIndex={-1}
      data-night={night ? "" : undefined}
      data-narrow={narrow ? "" : undefined}
      data-cc={cc ? "" : undefined}
      data-launch={launch && !narrow ? "" : undefined}
      aria-label={osCopy.dialogAria}
      onCancel={(e) => {
        // Esc no pasa por aquí (se atiende en `keydown`); sí el gesto «atrás» de Android o un lector de pantalla.
        e.preventDefault();
        closeTop();
      }}
      onClose={onClosed}
    >
      <div ref={lensRef} className="os-lens">
      <div ref={screenRef} className="os-screen" style={origin && !portal ? { transformOrigin: `${Math.round(origin.x)}px ${Math.round(origin.y)}px` } : undefined}>
        <Wallpaper id={prefs.wallpaper} night={night} />

        {narrow ? (
          <Mobile stack={stack} api={api} command={command} onBack={back} onHome={home} />
        ) : (
          <>
            <MenuBar
              appName={appName}
              system={systemMenu}
              app={appMenu}
              window={windowMenu}
              help={helpMenu}
              cc={cc}
              dnd={prefs.dnd}
              onControlCenter={() => setCc((v) => !v)}
              onSearch={() => setSpot(true)}
              onLeave={leave}
            />

            <div className="os-desktop" onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}>
              <ul ref={iconsRef} className="os-desk-icons" aria-label={osCopy.iconsAria}>
                <DeskIcon label={osCopy.projectsIcon} selected={selected === "proyectos"} onSelect={() => setSelected("proyectos")} onOpen={() => open("proyectos")}>
                  <FolderGlyph />
                </DeskIcon>
                <DeskIcon label={osCopy.readmeIcon} selected={selected === "readme"} onSelect={() => setSelected("readme")} onOpen={() => open("notas", "readme")}>
                  <DocIcon kind="txt" />
                </DeskIcon>
                <DeskIcon label={osCopy.cvIcon} selected={selected === "cv"} onSelect={() => setSelected("cv")} onOpen={downloadCv}>
                  <DocIcon kind="pdf" />
                </DeskIcon>
              </ul>
            </div>

            <div ref={areaRef} className="os-area" role="region" aria-label={osCopy.areaAria}>
              {wm.wins.map((w) => (
                <Window key={w.key} win={w} title={appTitle(w.app, w.arg)} active={w.key === active} area={area.current} dispatch={dispatch} register={register} dockPoint={dockPoint}>
                  <AppBody app={w.app} {...(w.arg !== undefined ? { arg: w.arg } : {})} api={api} command={command} />
                </Window>
              ))}
            </div>

            <Dock
              wins={wm.wins}
              bouncing={bouncing}
              launchpad={launch}
              onOpen={(app) => {
                setLaunch(false);
                open(app);
              }}
              onRestore={(key) => {
                setLaunch(false);
                restore(key);
              }}
              onLaunchpad={() => setLaunch((v) => !v)}
            />
            {launch && <Launchpad api={api} onClose={() => setLaunch(false)} />}
            <Notices api={api} quiet={prefs.dnd} />
            {cc && <ControlCenter api={api} onClose={closeCc} />}
          </>
        )}

        {spot && <Spotlight api={api} onClose={() => setSpot(false)} />}
        {/* El brillo: un velo negro por encima de todo, que no recibe clics. */}
        <div className="os-brightness" style={{ opacity: dimOpacity(prefs.brightness) }} aria-hidden="true" />
      </div>
      </div>
    </dialog>
  );
}
