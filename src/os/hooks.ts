import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { lang } from "@/i18n/lang";

/** Zona horaria de Eidan: Colombia no cambia de hora en todo el año. */
const ZONE = "America/Bogota";
const LOCALE = lang === "es" ? "es-CO" : "en-US";

const timeFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" });
const fullFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const isoDayFmt = new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });

export const formatTime = (d: Date) => timeFmt.format(d);
export const formatDay = (d: Date) => dayFmt.format(d).replace(/\./g, "");
/** Fecha larga para la terminal («date», «Último acceso»). */
export const formatFull = (d: Date) => fullFmt.format(d).replace(/\./g, "");
/** «2026-10-13» → «13 de octubre de 2026» (sin pasar por la zona horaria del visitante). */
export const formatIsoDay = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : isoDayFmt.format(d);
};

/** Hora y día de Floridablanca, al minuto. */
export function useClock(): { time: string; day: string } {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return { time: formatTime(now), day: formatDay(now) };
}

/** La curva de muelle de todas las animaciones del escritorio (abrir, minimizar, ampliar, cerrar, paneles). */
export const SPRING = "cubic-bezier(0.22, 1, 0.36, 1)";

/** `true` si el visitante pidió menos movimiento (las animaciones por JavaScript no las apaga el CSS global). */
export const prefersReducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Pantalla estrecha o baja (un teléfono, en vertical o apaisado): el escritorio pasa a su versión «teléfono». */
const NARROW = "(max-width: 760px), (max-height: 480px)";

export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    on();
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}

/**
 * Cómo se abre un icono: con ratón, un clic selecciona y el doble clic abre; con dedo o lápiz, un toque abre; con
 * teclado, Intro o Espacio abren (un clic sin puntero llega con `detail === 0`). En la versión «teléfono» (también en una
 * ventana de escritorio estrecha, con ratón) no hay selección que valga: un clic abre.
 */
export function useActivate(select: () => void, open: () => void) {
  const touch = useRef(false);
  const narrow = useNarrow();
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      touch.current = e.pointerType !== "mouse";
    },
    onClick: (e: ReactMouseEvent) => {
      if (e.detail === 0 || touch.current || narrow) open();
      else select();
    },
    onDoubleClick: narrow ? undefined : open,
  };
}

/** Normaliza para buscar: sin tildes ni mayúsculas. */
export const norm = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Si el navegador está conectado (lo que dice el icono de red de la barra de menú: nada inventado). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return online;
}

type BatteryLike = EventTarget & { level: number; charging: boolean };

/**
 * La batería real del equipo, si el navegador la expone (Chrome, Edge); si no, `null` y la barra no enseña batería.
 * Un equipo enchufado al 100 % (también un PC de sobremesa, que el navegador reporta así) tampoco la enseña.
 */
export function useBattery(): { pct: number; charging: boolean } | null {
  const [state, setState] = useState<{ pct: number; charging: boolean } | null>(null);
  useEffect(() => {
    const get = (navigator as Navigator & { getBattery?: () => Promise<BatteryLike> }).getBattery;
    if (!get) return;
    let alive = true;
    let battery: BatteryLike | null = null;
    const read = () => {
      if (!alive || !battery) return;
      const pct = Math.round(battery.level * 100);
      setState(battery.charging && pct >= 100 ? null : { pct, charging: battery.charging });
    };
    get
      .call(navigator)
      .then((b) => {
        battery = b;
        b.addEventListener("levelchange", read);
        b.addEventListener("chargingchange", read);
        read();
      })
      .catch(() => {});
    return () => {
      alive = false;
      battery?.removeEventListener("levelchange", read);
      battery?.removeEventListener("chargingchange", read);
    };
  }, []);
  return state;
}

/** El atajo de la búsqueda como lo escribe cada sistema: ⌘K en los de Apple, Ctrl K en el resto. */
export const searchHotkey: string = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";
