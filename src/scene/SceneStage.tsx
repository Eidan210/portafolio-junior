/**
 * El escenario del hero: el canvas 3D, las zonas pulsables (botones reales sobre cada pantalla del escritorio) y la
 * pista de uso. three.js se carga con `import()` solo cuando este componente se monta, así que quien no ve la escena
 * (o la apagó) no descarga nada.
 *
 * La calidad es siempre la máxima y no cambia durante la visita: sombras, halo y detalle se quedan como están. Lo único
 * adaptable es la resolución interna (`governor.ts`): si el equipo no llega al ritmo de forma sostenida, se pintan algo
 * menos de píxeles por píxel CSS, y vuelven cuando sobra margen. Además, no dibuja mientras el escenario no está en pantalla o la pestaña está
 * oculta (no se ve, así que no baja nada de lo que se ve), dibuja a unos 60 cuadros por segundo aunque la pantalla vaya
 * a 144 (`pace.ts`) y esconde el fondo de la página mientras el escenario tapa la ventana entera. Si WebGL falla al crear el mundo, el hero vuelve al clásico
 * (`markSceneFailed`). `?q=media|baja` existe solo para las pruebas con render por software.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotionConfig } from "motion/react";
import { sceneCopy } from "@/data/ui";
import type { BuddyMood } from "@/lib/types";
import { isXmasDeco } from "@/lib/season";
import { HAT_NAME } from "@/buddy/santa-hat";
import { preloadEscritorio } from "@/os/lazy";
import { onSceneMood, provideClawdRect } from "@/scene/bus";
import { markSceneFailed } from "@/scene/mode";
import type { CamTarget, ClawdFrame, HotspotId, LoadStage, SceneQuality, ScreenPoint, World } from "@/scene/world";

/** Rectángulo en px del viewport. */
export type ViewportBox = { x: number; y: number; w: number; h: number };

/** Lo que el hero puede pedirle a la cámara de la escena (ver `World.fly`). */
export type SceneCamera = {
  /**
   * Vuela y resuelve al llegar; mientras dura, la escena dibuja aunque esté en pausa. `onRect` recibe en cada cuadro dónde
   * se ve la pantalla del vuelo, ya en px del viewport, y los ms que lleva el vuelo (desde su primer cuadro).
   */
  fly: (to: CamTarget, ms?: number, onRect?: (r: ViewportBox, elapsed: number) => void) => Promise<void>;
  /** Dónde queda en el viewport la pantalla `id` cuando la cámara la encuadra (o, con `inside`, cuando ya entró). */
  rectOf: (id: HotspotId, inside?: boolean) => ViewportBox | null;
  /** Resalta una pantalla (o ninguna). */
  hover: (id: HotspotId | null) => void;
};

type Props = {
  /** Clawd sentado en su silla (true) o ya de paseo por la ruta (false). */
  present: boolean;
  /** Noche (true) o día: la escena se transforma y `html[data-scene-night]` oscurece lo que la rodea. */
  night: boolean;
  /**
   * El escritorio del computador o una ventana de la escena la tapan: la escena se detiene (no se ve o queda velada, y así
   * no gasta GPU) salvo mientras vuela.
   */
  paused: boolean;
  /** `from`: la zona pulsada; el escritorio que se abre nace de ahí. */
  onOpen: (id: HotspotId, from: Element) => void;
  /** La escena deja aquí su cámara cuando está lista (y `null` al desmontarse). */
  camRef?: React.MutableRefObject<SceneCamera | null>;
  /** La pantalla de carga ya se fue: lo que espera a la escena (la burbuja de Buddy) puede aparecer sin taparla. */
  onSettled?: () => void;
};

/** Cuánto tiempo (ms) tiene que seguir lejos la escena antes de soltar la memoria de vídeo (ver el observador `near`). */
const RELEASE_AFTER_MS = 1500;

const SPOTS: { id: HotspotId; label: string; tip: string }[] = [
  { id: "monitor", label: sceneCopy.monitorLabel, tip: sceneCopy.monitorTip },
  { id: "tablet", label: sceneCopy.tabletLabel, tip: sceneCopy.tabletTip },
];

const CLAWD_LOADING = `${import.meta.env.BASE_URL}clawd/clawd-coding.png`;

const FRAME_BY_MOOD: Partial<Record<BuddyMood, ClawdFrame>> = {
  wave: "clawd-hands-up",
  talk: "clawd-happy",
  happy: "clawd-happy",
  think: "clawd-thinking",
  surprised: "clawd-surprised",
  sleep: "clawd-sleeping",
};

/** Siempre alta, en cualquier equipo; `?q=` solo lo cambian las pruebas (SwiftShader tardaría una eternidad en alta). */
function pickQuality(): SceneQuality {
  const q = new URLSearchParams(location.search).get("q");
  if (q === "alta" || q === "media" || q === "baja") return q;
  return "alta";
}

/** Memorizado: el bucle 3D vive en refs; React solo lo vuelve a pintar cuando cambian sus props (todas estables en el hero). */
export const SceneStage = memo(function SceneStage({ present, night, paused, onOpen, camRef, onSettled }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const spotRefs = useRef<Partial<Record<HotspotId, HTMLButtonElement | null>>>({});
  const [ready, setReady] = useState(false);
  // La carga avanza por etapas (el mundo avisa en cada una); `gone` retira la pantalla de carga cuando ya se desvaneció.
  const [progress, setProgress] = useState<{ p: number; stage: LoadStage | "code" }>({ p: 0.04, stage: "code" });
  const [gone, setGone] = useState(false);
  const nightRef = useRef(night);
  nightRef.current = night;
  const reduce = useReducedMotionConfig();
  const presentRef = useRef(present);
  presentRef.current = present;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const syncRef = useRef<(() => void) | null>(null);
  const camRefRef = useRef(camRef);
  camRefRef.current = camRef;

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    let cancelled = false;
    let world: World | null = null;
    let stopMood: (() => void) | null = null;
    let io: IntersectionObserver | null = null;
    let cover: IntersectionObserver | null = null;
    let near: IntersectionObserver | null = null;
    let isNear = true;
    let releaseTimer = 0;
    let releaseIdle = 0;
    const quality = pickQuality();
    const html = document.documentElement;
    // Con el escenario en pantalla, el carril móvil se atenúa (CSS) para no cruzar la escena.
    let inView = false;
    let pageVisible = !document.hidden;
    // Vuelos de cámara en curso: mientras haya uno la escena dibuja, aunque el escritorio ya la tape.
    let flying = 0;
    // Dónde está el lienzo en el viewport (ver `toViewport`); `null`: hay que medirlo.
    let canvasBox: DOMRect | null = null;
    const sync = () => world?.setActive(inView && pageVisible && (!pausedRef.current || flying > 0));
    syncRef.current = sync;

    // Lo último que se escribió en cada zona: con la cámara quieta no se vuelve a tocar el DOM (ni se crean cadenas).
    const placed = new Map<HTMLElement, { x: number; y: number; on: boolean }>();
    const onProject = (pts: Record<HotspotId, ScreenPoint>) => {
      for (const s of SPOTS) {
        const el = spotRefs.current[s.id];
        const p = pts[s.id];
        if (!el || !p) continue;
        let was = placed.get(el);
        if (!was) {
          was = { x: NaN, y: NaN, on: !p.on };
          placed.set(el, was);
        }
        if (p.x !== was.x || p.y !== was.y) {
          was.x = p.x;
          was.y = p.y;
          el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
        if (p.on !== was.on) {
          was.on = p.on;
          // Detrás de la cámara: con un atributo y no con `style.visibility`, que pisaba la regla que los esconde mientras carga.
          el.toggleAttribute("data-off", !p.on);
        }
      }
    };
    // La viñeta y lo que se aparta mientras la cámara se acerca a una pantalla leen esta cercanía (0 en casa, 1 encuadrada).
    const onCam = (k: number) => {
      root.style.setProperty("--cam", k.toFixed(3));
      root.toggleAttribute("data-cam", k > 0);
    };

    import("@/scene/world")
      .then(({ createWorld }) =>
        createWorld({
          canvas,
          base: import.meta.env.BASE_URL,
          quality,
          xmas: isXmasDeco(),
          hat: HAT_NAME,
          still: Boolean(reduce),
          night: nightRef.current,
          onProgress: (p, stage) => setProgress({ p, stage }),
          onProject,
          onCam,
          cancelled: () => cancelled,
        }),
      )
      .then((w) => {
        if (cancelled) {
          w.dispose();
          return;
        }
        world = w;
        worldRef.current = w;
        // `?diag=1`: deja el mundo en `window.__world` para vigilar llamadas de dibujo y triángulos desde la consola.
        if (new URLSearchParams(window.location.search).has("diag")) (window as unknown as { __world?: World }).__world = w;
        w.setClawdPresent(presentRef.current);
        if (!isNear) w.setNear(false);
        const rect = () => {
          const r = w.clawdRect();
          const c = canvas.getBoundingClientRect();
          return r ? { left: c.left + r.left, top: c.top + r.top, width: r.width, height: r.height } : null;
        };
        provideClawdRect(rect);
        stopMood = onSceneMood((m) => w.setFrame(FRAME_BY_MOOD[m] ?? "clawd-coding"));
        const cam = camRefRef.current;
        if (cam) {
          // Del canvas al viewport. La caja del lienzo se mide al empezar cada vuelo y otra vez solo si la página se desplaza
          // o cambia de tamaño (`canvasBox`): leerla en cada cuadro obligaba a recalcular estilos en mitad del cuadro.
          const toViewport = (r: { x: number; y: number; w: number; h: number }): ViewportBox => {
            const c = (canvasBox ??= canvas.getBoundingClientRect());
            return { x: c.left + r.x, y: c.top + r.y, w: r.w, h: r.h };
          };
          cam.current = {
            fly: async (to, ms, onRect) => {
              flying++;
              canvasBox = null;
              sync();
              try {
                await w.fly(to, ms, onRect ? (r, t) => onRect(toViewport(r), t) : undefined);
              } finally {
                flying--;
                sync();
              }
            },
            rectOf: (id, inside) => {
              const r = w.screenRect(id, inside);
              return r ? toViewport(r) : null;
            },
            hover: (id) => w.hover(id),
          };
        }
        w.resize();
        sync();
        setReady(true);
      })
      .catch(() => {
        // Sin WebGL utilizable: el hero clásico toma el relevo.
        if (!cancelled) markSceneFailed();
      });

    const ro = new ResizeObserver(() => {
      canvasBox = null;
      world?.resize();
    });
    ro.observe(root);
    // Llega antes que los callbacks de `requestAnimationFrame` del mismo cuadro: el vuelo mide de nuevo con la página ya movida.
    const forgetBox = () => {
      canvasBox = null;
    };
    window.addEventListener("scroll", forgetBox, { passive: true, capture: true });
    window.addEventListener("resize", forgetBox);
    io = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (inView) html.dataset.sceneView = "1";
        else delete html.dataset.sceneView;
        sync();
      },
      { threshold: 0.15 },
    );
    io.observe(root);
    // ¿El escenario tapa la ventana entera? Entonces el fondo animado de la página (orbes, brasas, grano) queda detrás de algo
    // opaco: `html[data-scene-covered]` lo esconde y lo detiene (`Background`, `PixelField`) en vez de seguir pintándolo sin
    // que se vea. Umbrales cada 1 %: el aviso llega en cuanto el borde de abajo del escenario entra en la ventana.
    cover = new IntersectionObserver(
      ([entry]) => {
        const box = entry?.rootBounds;
        const r = entry?.intersectionRect;
        const covered = Boolean(entry?.isIntersecting && box && r && r.height >= box.height - 1 && r.width >= box.width - 1);
        html.toggleAttribute("data-scene-covered", covered);
      },
      { threshold: Array.from({ length: 101 }, (_, i) => i / 100) },
    );
    cover.observe(root);
    // A más de media pantalla de la vista el lienzo suelta su memoria de vídeo (`World.setNear`) y la recupera antes de
    // volver a asomar: mientras se lee el resto de la página, un teléfono no carga con los búferes de la escena.
    //
    // Soltar la memoria pide al navegador esperar a la tarjeta gráfica (cambiar el tamaño de los búferes), y justo al alejarse
    // la página suele estar desplazándose: hecho en ese momento, el desplazamiento se quedaba quieto varios segundos. Así que
    // se suelta cuando la escena lleva un rato lejos y el navegador está libre; recuperarla al volver sigue siendo inmediato.
    const cancelRelease = () => {
      clearTimeout(releaseTimer);
      if (releaseIdle && typeof cancelIdleCallback === "function") cancelIdleCallback(releaseIdle);
      releaseTimer = 0;
      releaseIdle = 0;
    };
    near = new IntersectionObserver(
      ([entry]) => {
        isNear = Boolean(entry?.isIntersecting);
        cancelRelease();
        if (isNear) {
          world?.setNear(true);
          return;
        }
        releaseTimer = window.setTimeout(() => {
          releaseTimer = 0;
          const release = () => {
            releaseIdle = 0;
            if (!isNear) world?.setNear(false);
          };
          if (typeof requestIdleCallback === "function") releaseIdle = requestIdleCallback(release, { timeout: 2000 });
          else release();
        }, RELEASE_AFTER_MS);
      },
      { rootMargin: "50% 0px" },
    );
    near.observe(root);
    const onVis = () => {
      pageVisible = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);
    // El puntero mueve la cámara (paralaje) y la mirada de Clawd; no hay raycasting: las pantallas se pulsan con botones del
    // DOM proyectados encima. Como mucho una lectura por cuadro: la primera de cada cuadro se aplica al momento (sin retraso,
    // en Chrome los eventos ya llegan uno por cuadro) y las demás que lleguen en el mismo cuadro se juntan en la última.
    const aim = (x: number, y: number) => {
      const r = root.getBoundingClientRect();
      world?.pointer(((x - r.left) / r.width) * 2 - 1, -(((y - r.top) / r.height) * 2 - 1));
    };
    let moveRaf = 0;
    let lateX = 0;
    let lateY = 0;
    let late = false;
    const endFrame = () => {
      moveRaf = 0;
      if (!late) return;
      late = false;
      aim(lateX, lateY);
    };
    const onMove = (e: PointerEvent) => {
      if (moveRaf) {
        lateX = e.clientX;
        lateY = e.clientY;
        late = true;
        return;
      }
      aim(e.clientX, e.clientY);
      moveRaf = requestAnimationFrame(endFrame);
    };
    root.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", forgetBox, { capture: true });
      window.removeEventListener("resize", forgetBox);
      root.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(moveRaf);
      ro.disconnect();
      io?.disconnect();
      cover?.disconnect();
      near?.disconnect();
      cancelRelease();
      delete html.dataset.sceneView;
      html.removeAttribute("data-scene-covered");
      syncRef.current = null;
      const cam = camRefRef.current;
      if (cam) cam.current = null;
      stopMood?.();
      provideClawdRect(null);
      worldRef.current = null;
      world?.dispose();
    };
  }, [reduce]);

  useEffect(() => {
    worldRef.current?.setClawdPresent(present);
  }, [present]);

  // El escritorio o una ventana tapan la escena: se deja de dibujar hasta que se vayan.
  useEffect(() => {
    syncRef.current?.();
  }, [paused]);

  // Antes de pintar (layout): quien eligió la noche no ve un destello del fondo de día.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.toggleAttribute("data-scene-night", night);
    return () => html.removeAttribute("data-scene-night");
  }, [night]);

  useEffect(() => {
    worldRef.current?.setNight(night);
  }, [night]);

  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setGone(true), 900);
    return () => window.clearTimeout(id);
  }, [ready]);

  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  useEffect(() => {
    if (gone) onSettledRef.current?.();
  }, [gone]);

  return (
    <div
      ref={rootRef}
      className="scene-stage"
      data-ready={ready ? "1" : undefined}
      // Hasta que la pantalla de carga se va no asoma nada encima (los puntos de las pantallas esperan a la escena).
      data-settled={gone ? "" : undefined}
      role="group"
      aria-label={sceneCopy.stageAria}
    >
      <canvas ref={canvasRef} className="scene-canvas" aria-hidden="true" />
      {!gone && (
        <div className="scene-loading" role="status" data-done={ready ? "" : undefined}>
          <img src={CLAWD_LOADING} alt="" draggable={false} className="scene-loading-clawd" />
          <p className="scene-loading-title">{sceneCopy.loading}</p>
          <div className="scene-loading-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress.p})` }} />
          </div>
          <p className="scene-loading-step">{sceneCopy.loadingSteps[progress.stage]}</p>
        </div>
      )}
      {SPOTS.map((s) => (
        <button
          key={s.id}
          ref={(el) => {
            spotRefs.current[s.id] = el;
          }}
          type="button"
          className="scene-spot"
          data-spot={s.id}
          aria-label={s.label}
          data-tip={s.tip}
          disabled={!ready}
          onClick={(e) => onOpen(s.id, e.currentTarget)}
          onPointerEnter={() => {
            preloadEscritorio();
            worldRef.current?.hover(s.id);
          }}
          onPointerLeave={() => worldRef.current?.hover(null)}
          onFocus={() => {
            preloadEscritorio();
            worldRef.current?.hover(s.id);
          }}
          onBlur={() => worldRef.current?.hover(null)}
        >
          <span className="scene-spot-dot" aria-hidden="true" />
        </button>
      ))}
      {ready && !present && <p className="scene-away">{sceneCopy.away}</p>}
      {ready && present && <p className="scene-hint">{sceneCopy.hint}</p>}
    </div>
  );
});
