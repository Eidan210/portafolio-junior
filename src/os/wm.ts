/**
 * Gestor de ventanas del escritorio: solo lógica (sin DOM ni React) para poder probarla con `node --test`. Un reductor
 * puro lleva la lista de ventanas, su orden de apilado, quién está minimizada o ampliada y dónde está cada una; el
 * componente (`Escritorio.tsx`) pinta lo que dice y le pasa el tamaño del área de trabajo en cada acción.
 *
 * Reglas: una ventana por aplicación (y una por proyecto en las fichas); abrir una que ya existe la trae al frente y la
 * restaura; la ventana activa es la de mayor `z` que no está minimizada; moverla nunca la deja sin barra de título a
 * la vista; ampliarla recuerda su tamaño para devolverlo.
 */

export type AppId = "proyectos" | "terminal" | "notas" | "correo" | "acerca" | "github" | "ajustes" | "ficha";

export type Rect = { x: number; y: number; w: number; h: number };
export type Area = { w: number; h: number };
export type Size = { w: number; h: number };

export type Win = {
  /** Clave única: el id de la app, o `ficha:<proyecto>` para cada ficha. */
  key: string;
  app: AppId;
  /** Argumento de la app: el id del proyecto de una ficha, la nota que Notas debe mostrar… */
  arg?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Orden de apilado: mayor = más al frente. */
  z: number;
  min: boolean;
  max: boolean;
  /** Lo que tenía antes de ampliarse. */
  prev?: Rect;
};

export type WmState = { wins: readonly Win[]; z: number };

/**
 * Franjas del área que una ventana nueva intenta no tapar: a la izquierda, la columna de iconos del escritorio; a la
 * derecha, la de los avisos. En px desde cada borde.
 */
export type Keep = { left: number; right: number };

export type WmAction =
  | { type: "open"; app: AppId; arg?: string; size: Size; area: Area; keep?: Keep }
  | { type: "focus"; key: string }
  | { type: "close"; key: string }
  | { type: "minimize"; key: string }
  | { type: "toggleMax"; key: string; area: Area }
  | { type: "move"; key: string; x: number; y: number; area: Area }
  | { type: "resize"; key: string; w: number; h: number; area: Area }
  | { type: "fit"; area: Area }
  | { type: "closeAll" };

export const MIN_SIZE: Size = { w: 360, h: 240 };
/** Lo que siempre queda a la vista de la barra de título al arrastrar una ventana fuera del área. */
const GRAB = 96;
const BAR = 40;

export const initialWm: WmState = { wins: [], z: 1 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function keyOf(app: AppId, arg?: string): string {
  return app === "ficha" ? `ficha:${arg ?? ""}` : app;
}

/** La ventana activa: la de mayor `z` entre las que no están minimizadas. */
export function activeKey(state: WmState): string | null {
  let best: Win | null = null;
  for (const w of state.wins) {
    if (!w.min && (!best || w.z > best.z)) best = w;
  }
  return best ? best.key : null;
}

/** Tamaño pedido ajustado al área (con un margen) sin pasar de sus límites mínimos razonables. */
export function fitSize(size: Size, area: Area): Size {
  return {
    w: Math.round(Math.min(size.w, Math.max(240, area.w - 32))),
    h: Math.round(Math.min(size.h, Math.max(200, area.h - 24))),
  };
}

/**
 * Sitio de una ventana nueva: centrada la primera y en cascada (abajo y a la derecha) las siguientes. Con `keep`, la
 * primera se corre a la izquierda lo justo para no quedar bajo los avisos (sin llegar a tapar los iconos) y la cascada,
 * al volver a empezar, arranca a la derecha de los iconos; si no cabe entre las dos franjas, tapa antes los avisos, que
 * se van solos, que los iconos.
 */
export function placement(state: WmState, size: Size, area: Area, keep?: Keep): { x: number; y: number } {
  const last = state.wins[state.wins.length - 1];
  const maxX = Math.max(0, area.w - size.w);
  const maxY = Math.max(0, area.h - size.h);
  const lo = Math.min(keep?.left ?? 0, maxX);
  if (last && !last.max) {
    const x = last.x + 28;
    const y = last.y + 26;
    if (x <= maxX && y <= maxY) return { x, y };
    return { x: Math.min(Math.max(24, lo), maxX), y: Math.min(16, maxY) };
  }
  const hi = keep ? Math.max(lo, area.w - keep.right - size.w) : maxX;
  return { x: Math.min(Math.max(Math.round(maxX / 2), lo), hi), y: Math.round(Math.max(0, maxY / 2 - 12)) };
}

/** Deja el rectángulo dentro del área: la barra de título nunca sale por arriba ni queda sin agarre por los lados. */
export function clampRect(r: Rect, area: Area): Rect {
  const w = Math.min(r.w, Math.max(MIN_SIZE.w, area.w));
  const h = Math.min(r.h, Math.max(MIN_SIZE.h, area.h));
  return {
    w,
    h,
    x: Math.round(clamp(r.x, GRAB - w, Math.max(GRAB - w, area.w - GRAB))),
    y: Math.round(clamp(r.y, 0, Math.max(0, area.h - BAR))),
  };
}

/** Cambia una ventana; si no existe o la función la devuelve igual, el estado es el mismo objeto (React no repinta). */
const patch = (state: WmState, key: string, fn: (w: Win) => Win): WmState => {
  const i = state.wins.findIndex((w) => w.key === key);
  const cur = state.wins[i];
  if (!cur) return state;
  const next = fn(cur);
  if (next === cur) return state;
  const wins = state.wins.slice();
  wins[i] = next;
  return { ...state, wins };
};

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case "open": {
      const key = keyOf(action.app, action.arg);
      const z = state.z + 1;
      const existing = state.wins.find((w) => w.key === key);
      if (existing) {
        return {
          z,
          wins: state.wins.map((w) => (w.key === key ? { ...w, min: false, z, ...(action.arg !== undefined ? { arg: action.arg } : {}) } : w)),
        };
      }
      const size = fitSize(action.size, action.area);
      const pos = placement(state, size, action.area, action.keep);
      const win: Win = { key, app: action.app, ...(action.arg !== undefined ? { arg: action.arg } : {}), ...pos, ...size, z, min: false, max: false };
      return { z, wins: [...state.wins, win] };
    }
    case "focus": {
      const target = state.wins.find((w) => w.key === action.key);
      if (!target || (!target.min && target.z === state.z)) return state;
      const z = state.z + 1;
      return { z, wins: state.wins.map((w) => (w.key === action.key ? { ...w, min: false, z } : w)) };
    }
    case "close":
      return { ...state, wins: state.wins.filter((w) => w.key !== action.key) };
    case "minimize":
      return patch(state, action.key, (w) => ({ ...w, min: true }));
    case "toggleMax":
      return patch(state, action.key, (w) => {
        if (w.max) {
          const back = w.prev ?? { x: w.x, y: w.y, w: w.w, h: w.h };
          return { ...w, ...clampRect(back, action.area), max: false };
        }
        return { ...w, prev: { x: w.x, y: w.y, w: w.w, h: w.h }, x: 0, y: 0, w: action.area.w, h: action.area.h, max: true };
      });
    case "move":
      return patch(state, action.key, (w) => (w.max ? w : { ...w, ...clampRect({ x: action.x, y: action.y, w: w.w, h: w.h }, action.area) }));
    case "resize":
      return patch(state, action.key, (w) => {
        if (w.max) return w;
        const width = clamp(Math.round(action.w), MIN_SIZE.w, Math.max(MIN_SIZE.w, action.area.w));
        const height = clamp(Math.round(action.h), MIN_SIZE.h, Math.max(MIN_SIZE.h, action.area.h));
        return { ...w, ...clampRect({ x: w.x, y: w.y, w: width, h: height }, action.area) };
      });
    case "fit":
      return {
        ...state,
        wins: state.wins.map((w) => (w.max ? { ...w, x: 0, y: 0, w: action.area.w, h: action.area.h } : { ...w, ...clampRect(w, action.area) })),
      };
    case "closeAll":
      return { ...state, wins: [] };
    default:
      return state;
  }
}
