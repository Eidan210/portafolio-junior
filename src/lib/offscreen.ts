/**
 * Las animaciones CSS de lo que no se ve se quedan en pausa hasta que vuelve a acercarse a la pantalla.
 *
 * La página tiene unas 200 animaciones CSS en bucle (Clawd balanceándose en las tarjetas, cursores que parpadean, los
 * LED del anuncio, el árbol y la nieve de Contacto…) y, en cualquier punto del scroll, más de la mitad están fuera de
 * pantalla. Casi todas animan cosas que no van por el compositor (SVG, fotogramas de sprites, degradados), así que cada
 * una pide recalcular estilo, maqueta o pintado en cada cuadro aunque nadie la vea; medido con trazas de Chrome, ese
 * trabajo era el 85 % del estilo y la maqueta que se recalculaban durante el scroll.
 *
 * Cada elemento animado se vigila por separado (una sección entera, como Proyectos, mide varias pantallas): los bucles
 * que ya corren al montar salen de `document.getAnimations()` y lo que empieza después, de `animationstart`. Cuando el
 * scroll deja uno con un bucle a más de un cuarto de pantalla por encima o por debajo de la vista se marca
 * `data-offscreen` y `globals.css` pone su animación en pausa; lo que está recortado o escondido dentro de la vista (las
 * caras de la isla que no se muestran, los extremos de la guirnalda en un teléfono) sigue como siempre, porque podría
 * destaparse de un cuadro a otro sin pasar por el margen. Al acercarse, antes de entrar, recupera su instante de arranque
 * y sigue en la fase exacta que tendría si nunca se hubiera detenido, así que lo que va acompasado (cada bombilla con su
 * halo, las luces en cadena) sigue acompasado. Lo que se ve no cambia: solo deja de calcularse lo que está lejos. Las
 * animaciones finitas (entradas, rebotes) no se vigilan, así que terminan igual aunque empiecen fuera de la vista, y las
 * de Web Animations (motion) no pasan por aquí.
 */
import { useEffect } from "react";

/** Margen alrededor de la vista: las animaciones se reanudan un cuarto de pantalla antes de entrar. */
const MARGIN = "25% 0px";
/** Cada cuánto se sueltan los elementos que React ya quitó del documento. */
const SWEEP_MS = 10_000;

/** Una animación CSS que se repite sin fin: las únicas que vale la pena pausar. */
const isLoop = (a: Animation): a is CSSAnimation =>
  a instanceof CSSAnimation && a.effect instanceof KeyframeEffect && a.effect.getTiming().iterations === Infinity;

const ms = (v: CSSNumberish | null | undefined) => (typeof v === "number" ? v : null);

export function useOffscreenPause(): void {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || typeof document.getAnimations !== "function") return;
    const watched = new Set<Element>();
    /** Los bucles que cada elemento llevaba en marcha al pausarse, con su instante de arranque (reloj del documento). */
    const paused = new WeakMap<Element, [CSSAnimation, number][]>();
    // Lecturas y escrituras van en pasadas separadas: intercaladas, cada elemento forzaría su propio recálculo de estilo.
    const io = new IntersectionObserver(
      (entries) => {
        const leaving: Element[] = [];
        const returning: Element[] = [];
        // Con el equipo ocupado llegan juntos varios avisos del mismo elemento (se fue y volvió): solo cuenta el último. Si se
        // atendía el primero, quedaba en pausa a la vista hasta el siguiente scroll.
        for (const e of new Map(entries.map((entry) => [entry.target, entry])).values()) {
          const away = e.target.hasAttribute("data-offscreen");
          const r = e.boundingClientRect;
          const rb = e.rootBounds;
          const far = !e.isIntersecting && rb !== null && r.height + r.width > 0 && (r.top >= rb.bottom || r.bottom <= rb.top);
          if (far && !away) leaving.push(e.target);
          else if (!far && away) returning.push(e.target);
        }
        // Se van: una sola consulta para todo el lote (cada `getAnimations()` recorre y ordena las ~500 animaciones del
        // documento), se anota el arranque de cada bucle en marcha y después se marcan todos a la vez.
        if (leaving.length > 0) {
          const loops = new Map<Element, CSSAnimation[]>(leaving.map((el) => [el, []]));
          for (const a of document.getAnimations()) {
            const list = a.effect instanceof KeyframeEffect && a.effect.target ? loops.get(a.effect.target) : undefined;
            if (list && isLoop(a)) list.push(a);
          }
          const now = ms(document.timeline.currentTime);
          const marks: Element[] = [];
          for (const el of leaving) {
            const list = loops.get(el)!;
            if (list.length === 0) continue;
            const running: [CSSAnimation, number][] = [];
            for (const a of list) {
              // Uno que la página ya tenía quieto (el carnet bajo el cursor) se deja como está.
              if (a.playState !== "running") continue;
              const current = ms(a.currentTime);
              const start = ms(a.startTime) ?? (now !== null && current !== null ? now - current : null);
              if (start !== null) running.push([a, start]);
            }
            paused.set(el, running);
            marks.push(el);
          }
          for (const el of marks) el.setAttribute("data-offscreen", "");
        }
        // Vuelven: se desmarcan todos, se lee una vez el estado que deja el CSS y se devuelve cada arranque. Son los mismos
        // objetos de animación que se pausaron (la pausa no los reemplaza), así que no hace falta volver a buscarlos.
        if (returning.length > 0) {
          for (const el of returning) el.removeAttribute("data-offscreen");
          const restore: [CSSAnimation, number][] = [];
          for (const el of returning) {
            // `playState` aplica antes el estilo: si el CSS ya la reanudó, devolverle su arranque no le quita el control al
            // CSS (sigue pudiendo pausarla), y si la página la mantiene quieta por su cuenta, no se toca.
            for (const [a, start] of paused.get(el) ?? []) if (a.playState === "running") restore.push([a, start]);
            paused.delete(el);
          }
          for (const [a, start] of restore) a.startTime = start;
        }
      },
      { rootMargin: MARGIN },
    );
    const watch = (el: Element | null | undefined) => {
      if (!el || watched.has(el)) return;
      watched.add(el);
      io.observe(el);
    };
    for (const a of document.getAnimations()) {
      if (isLoop(a)) watch((a.effect as KeyframeEffect).target);
    }
    // Lo que empieza después se vigila sin consultar nada: si es un bucle se decide al alejarse, junto con los demás.
    const onStart = (e: AnimationEvent) => watch(e.target instanceof Element ? e.target : null);
    document.addEventListener("animationstart", onStart, true);
    const sweep = window.setInterval(() => {
      for (const el of watched) {
        if (el.isConnected) continue;
        io.unobserve(el);
        watched.delete(el);
      }
    }, SWEEP_MS);
    return () => {
      document.removeEventListener("animationstart", onStart, true);
      window.clearInterval(sweep);
      io.disconnect();
      for (const el of watched) el.removeAttribute("data-offscreen");
    };
  }, []);
}
