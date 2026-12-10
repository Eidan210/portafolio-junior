/**
 * Motor de la magnificación del dock (el del inicio y el de Eidan OS), con la sensación del de macOS: la ola sigue al
 * puntero con un muelle y crece o se apaga con otro, así los iconos se hinchan al entrar, se deslizan entre vecinos y
 * vuelven a su sitio al salir, sin saltos.
 *
 * Solo escribe `transform` (y unas variables CSS) en un único `requestAnimationFrame`: nada de anchos ni de diseño en
 * cada movimiento del ratón. La geometría se mide una vez al entrar (con `offsetLeft`, que no cambia con `transform`)
 * y el bucle se detiene solo cuando los muelles se quedan quietos.
 */
import { dockLayout, dockWave, springSettled, springStep, type DockItem, type Spring } from "./dockSpring.ts";

export type DockMotionOptions = {
  /** Selector de los elementos que se mueven (iconos y separadores) dentro de la barra. */
  items: string;
  /** ¿Es un icono (crece) o un separador (solo se desplaza)? */
  isIcon: (el: HTMLElement) => boolean;
  maxScale: number;
  range: number;
  lift: number;
  /** Escribir también `--s` y `--y` en cada elemento (para que el rótulo y el puntito no crezcan con el icono). */
  vars?: boolean;
  /** Se llama después de pintar cada cuadro (y al volver a reposo), p. ej. para que un rótulo siga a su icono. */
  onFrame?: () => void;
};

export type DockMotion = {
  enter: (clientX: number) => void;
  move: (clientX: number) => void;
  leave: () => void;
  /** Para el bucle y deja los iconos en su sitio. */
  stop: () => void;
  /** Centro horizontal actual (px desde el borde de la barra) de un elemento, con la ola incluida. */
  centerOf: (el: Element) => number | null;
};

/** Rapidez de los muelles (rad/s): el puntero se sigue muy de cerca; la ola entra y sale algo más suave. */
const FOLLOW = 42;
const GROW = 24;

/** Borde izquierdo de `el` respecto a `bar`, sumando `offsetLeft` por la cadena de padres posicionados. */
function leftIn(el: HTMLElement, bar: HTMLElement): number {
  let x = 0;
  let node: HTMLElement | null = el;
  while (node && node !== bar) {
    x += node.offsetLeft;
    const parent = node.offsetParent as HTMLElement | null;
    if (parent && parent !== bar && !bar.contains(parent)) return x - bar.offsetLeft;
    node = parent;
  }
  return x;
}

export function createDockMotion(bar: HTMLElement, o: DockMotionOptions): DockMotion {
  let els: HTMLElement[] = [];
  let items: DockItem[] = [];
  let barLeft = 0;
  let px: Spring = { x: 0, v: 0 };
  let amp: Spring = { x: 0, v: 0 };
  let targetX = 0;
  let targetAmp = 0;
  let raf = 0;
  let last = 0;
  let dxs: number[] = [];

  const measure = () => {
    els = Array.from(bar.querySelectorAll<HTMLElement>(o.items));
    items = els.map((el) => ({ left: leftIn(el, bar), w: el.offsetWidth, h: el.offsetHeight, icon: o.isIcon(el) }));
    barLeft = bar.getBoundingClientRect().left;
  };

  const clear = () => {
    for (const el of els) {
      el.style.removeProperty("transform");
      if (o.vars) {
        el.style.removeProperty("--s");
        el.style.removeProperty("--y");
      }
    }
    bar.style.removeProperty("--extra");
    bar.style.removeProperty("--rise");
    delete bar.dataset.magnified;
    dxs = [];
    o.onFrame?.();
  };

  const paint = () => {
    const f = dockLayout(items, dockWave(items, px.x, o.range, amp.x), o.maxScale, o.lift);
    dxs = f.poses.map((p) => p.dx);
    f.poses.forEach((p, i) => {
      const el = els[i];
      if (!el) return;
      el.style.transform = `translate3d(${p.dx.toFixed(2)}px, ${(-p.lift).toFixed(2)}px, 0) scale(${p.s.toFixed(4)})`;
      if (o.vars) {
        el.style.setProperty("--s", p.s.toFixed(4));
        el.style.setProperty("--y", `${p.lift.toFixed(2)}px`);
      }
    });
    bar.style.setProperty("--extra", `${f.extra.toFixed(1)}px`);
    bar.style.setProperty("--rise", `${f.rise.toFixed(1)}px`);
    bar.dataset.magnified = "";
    o.onFrame?.();
  };

  const frame = (now: number) => {
    const dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    px = springStep(px, targetX, dt, FOLLOW);
    amp = springStep(amp, targetAmp, dt, GROW);
    const still = springSettled(amp, targetAmp) && springSettled(px, targetX, 0.05);
    if (still && targetAmp === 0) {
      amp = { x: 0, v: 0 };
      raf = 0;
      clear();
      return;
    }
    paint();
    raf = still ? 0 : requestAnimationFrame(frame);
  };

  const kick = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  return {
    enter(clientX) {
      measure();
      targetX = clientX - barLeft;
      // Si la ola estaba apagada, empieza ya bajo el puntero (no barre desde el último sitio).
      if (amp.x < 0.01) px = { x: targetX, v: 0 };
      targetAmp = 1;
      kick();
    },
    move(clientX) {
      if (!items.length) measure();
      targetX = clientX - barLeft;
      targetAmp = 1;
      kick();
    },
    leave() {
      targetAmp = 0;
      kick();
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      px = { x: 0, v: 0 };
      amp = { x: 0, v: 0 };
      targetAmp = 0;
      clear();
    },
    centerOf(el) {
      const i = els.indexOf(el as HTMLElement);
      const it = items[i];
      if (!it) return null;
      return it.left + it.w / 2 + (dxs[i] ?? 0);
    },
  };
}
