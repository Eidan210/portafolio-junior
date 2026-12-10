/**
 * Clawd en 3D: preferencia del visitante (activado por defecto).
 *
 * Es un mini store externo, como el del easter egg (`@/lib/western`): lo leen varios componentes sin Provider y la
 * elección se guarda en `localStorage` (`buddy.3d`), así que sobrevive a recargas. Además se refleja en
 * `html[data-clawd3d]` para que el CSS y las pruebas puedan consultarla sin pasar por React.
 */
import { useSyncExternalStore } from "react";
import { readPref, writePref } from "@/lib/storage";

const KEY = "buddy.3d";

let on = typeof window === "undefined" ? true : readPref<boolean>(KEY, true) !== false;
const listeners = new Set<() => void>();

const reflect = () => {
  if (typeof document !== "undefined") document.documentElement.dataset.clawd3d = on ? "on" : "off";
};
reflect();

export const isClawd3d = (): boolean => on;

export function setClawd3d(value: boolean): void {
  if (value === on) return;
  on = value;
  writePref(KEY, value);
  reflect();
  listeners.forEach((l) => l());
}

export function useClawd3d(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    isClawd3d,
    () => true,
  );
}
