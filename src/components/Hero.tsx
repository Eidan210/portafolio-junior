import { motion, useReducedMotionConfig } from "motion/react";
import { AppWindow, ArrowUpRight, Download, Mail, Timer } from "lucide-react";
import { Suspense, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { profile } from "@/data/profile";
import { heroCopy, quickViewCopy, sceneCopy } from "@/data/ui";
import { HeroBuddy } from "@/buddy/HeroBuddy";
import { useBuddyActions, useBuddyStage } from "@/buddy/BuddyProvider";
import type { IntroPhase } from "@/buddy/BuddyProvider";
import { GitHubIcon } from "@/components/icons";
import { Magnetic } from "@/components/interactive";
import { ProfileCode } from "@/components/ProfileCode";
import { QuickView } from "@/components/QuickView";
import { HeroSnow } from "@/components/SnowCanvas";
import { escritorioReady, escritorioView, preloadEscritorio, prepaintEscritorio } from "@/os/lazy";
import type { EscritorioView } from "@/os/lazy";
import type { Portal } from "@/os/types";
import type { AppId } from "@/os/wm";
import { SceneDock } from "@/scene/SceneDock";
import { ScenePanel } from "@/scene/ScenePanel";
import { SceneStage } from "@/scene/SceneStage";
import type { SceneCamera, ViewportBox } from "@/scene/SceneStage";
import { useSceneMode } from "@/scene/mode";
import { readNight, writeNight } from "@/scene/night";
import { centerOf } from "@/scene/panels";
import type { Origin, PanelId } from "@/scene/panels";
import type { HotspotId } from "@/scene/world";

const ease = [0.16, 1, 0.3, 1] as const;

/** Con qué app se abre el escritorio al «entrar» a cada pantalla de la escena (y desde cada ventana de resumen). */
const DESKTOP_START: Record<PanelId, AppId> = { monitor: "proyectos", laptop: "terminal", tablet: "notas", contact: "correo" };

/**
 * El escritorio abierto: la app con que empieza, de dónde sale el zoom, si se entró volando por qué pantalla y qué se pinta
 * (`escritorioView()` al abrir; no cambia mientras siga abierto, o se volvería a montar).
 */
type OsState = { app: AppId; origin: Origin | null; at?: HotspotId; view: EscritorioView };

/** Entrada del texto: con la intro de escritorio en pantalla espera, y aparece mientras Clawd vuela hacia aquí. */
function riseFrom(intro: IntroPhase, reduce: boolean | null) {
  const hidden = { opacity: 0, y: reduce ? 0 : 24 };
  return (delay: number) => ({
    initial: hidden,
    animate: intro === "play" ? hidden : { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay, ease },
  });
}

/**
 * El cuerpo de la ficha del hero con escena. Memorizado: lo que cambia en la escena (la cámara que vuela, el escritorio que
 * se abre, el día y la noche, las ventanas) vuelve a pintar el hero, pero esta ficha solo depende de la intro.
 */
const SceneCardBody = memo(function SceneCardBody({ intro, reduce, actions }: { intro: IntroPhase; reduce: boolean | null; actions: ReactNode }) {
  const rise = riseFrom(intro, reduce);
  return (
    <div className="scene-card-body">
      <motion.p {...rise(0.1)} className="scene-pill mb-3 inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1 text-xs font-medium text-muted max-md:hidden">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-olive-light opacity-70" />
          <span className="relative inline-flex size-2 rounded-full bg-olive-light" />
        </span>
        {profile.availability}
      </motion.p>
      <motion.p {...rise(0.2)} className="font-display text-lg font-semibold tracking-tight text-subtle max-md:text-sm">
        {profile.name}
      </motion.p>
      <motion.h1
        {...rise(0.3)}
        id="hero-title"
        className="mt-1 font-display text-[2rem] leading-[1.05] font-extrabold tracking-tight text-balance max-md:text-[1.7rem] sm:text-4xl"
      >
        {profile.headline} <span className="text-gradient">{profile.headlineAccent}</span>
      </motion.h1>
      <motion.p {...rise(0.45)} className="scene-tagline mt-3 text-sm leading-relaxed text-muted max-md:mt-2 max-md:text-[0.8125rem] sm:text-base">
        <strong className="font-semibold text-fg">{profile.tagline}.</strong>
      </motion.p>
      <motion.div {...rise(0.6)} className="scene-actions mt-5 flex flex-wrap items-center gap-2 max-md:mt-3">
        {actions}
      </motion.div>
    </div>
  );
});

export function Hero() {
  const { stage, intro } = useBuddyStage();
  const { setIntro } = useBuddyActions();
  const reduce = useReducedMotionConfig();
  const [quick, setQuick] = useState(false);
  // Hero con escena 3D (`@/scene`): si no hay WebGL, el visitante la apagó o falló, se muestra el hero de siempre.
  const scene = useSceneMode();
  // Ventanas de la escena: la abierta, de dónde nace (icono del dock o pantalla pulsada), la minimizada y si la ficha del
  // inicio está oculta (el semáforo de la ficha la manda al dock).
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [minimized, setMinimized] = useState<PanelId | null>(null);
  const [cardHidden, setCardHidden] = useState(false);
  // Hay una ventana de la escena delante (abierta o todavía yéndose): la escena se queda quieta detrás, como tras el
  // escritorio. Bajo la ventana queda velada y desenfocada, y redibujarla en cada cuadro solo encarecía el vidrio: sin GPU,
  // la ventana tardaba segundos en abrirse y en irse. Vuelve a dibujar cuando la ventana ya no se ve.
  const [covered, setCovered] = useState(false);
  // El escritorio del computador (un sistema tipo macOS): abierto con la app con que empieza y de dónde sale el zoom.
  const [os, setOs] = useState<OsState | null>(null);
  const osRef = useRef(os);
  osRef.current = os;
  // La cámara de la escena (cuando está lista) y si anda fuera de casa: mientras vuela o está dentro de una pantalla, la
  // ficha, la burbuja y el dock se apartan.
  const camRef = useRef<SceneCamera | null>(null);
  const [away, setAway] = useState(false);
  const flying = useRef(false);
  // La pantalla de carga ya se fue: la burbuja de Buddy puede saludar sin taparla.
  const [settled, setSettled] = useState(false);
  const onSettled = useCallback(() => setSettled(true), []);
  // Día o noche en la escena: se recuerda entre visitas (el interruptor está en el dock).
  const [night, setNight] = useState(readNight);
  const nightRef = useRef(night);
  nightRef.current = night;
  const toggleNight = useCallback(() => {
    setNight((n) => !n);
  }, []);
  useEffect(() => {
    if (readNight() !== night) writeNight(night);
  }, [night]);
  const cardRef = useRef<HTMLDivElement>(null);
  const openPanel = useCallback((id: PanelId, from?: Element | null) => {
    setOrigin(centerOf(from));
    setMinimized(null);
    setPanel(id);
    setCovered(true);
  }, []);
  /**
   * Entrar al computador. Con la escena (y sin movimiento reducido) la cámara vuela hasta ponerse de frente a esa pantalla
   * (el correo, a la del monitor) y el escritorio nace dentro de ella mientras la atraviesa; si no, se abre con su zoom
   * desde el punto pulsado.
   */
  const enterOs = useCallback(
    (id: PanelId, from?: Element | null) => {
      setPanel(null);
      const cam = camRef.current;
      // Las ventanas sin pantalla propia en la escena (Cómo trabajo, Contacto) entran por el monitor principal.
      const at: HotspotId = id === "tablet" ? "tablet" : "monitor";
      if (cam && !reduce) {
        if (flying.current || osRef.current) return;
        flying.current = true;
        setAway(true);
        preloadEscritorio();
        prepaintEscritorio(nightRef.current);
        // El hero entero a la vista: así la pantalla queda centrada en la ventana y, al atravesarla, la llena.
        const hero = document.getElementById("inicio");
        if (hero) {
          const top = hero.getBoundingClientRect().top;
          if (Math.abs(top) > 2) window.scrollBy({ top, behavior: "smooth" });
        }
        cam.hover(at);
        // El escritorio nace en el cuadro en que la cámara llega: para entonces su código ya está (se pinta sin suspender,
        // ver `@/os/lazy`) y la escena sigue dibujando sin pausa hasta que la cámara atraviesa la pantalla.
        void Promise.all([cam.fly({ id: at }, 1400), escritorioReady()]).then(() => {
          flying.current = false;
          setOs({ app: DESKTOP_START[id], origin: centerOf(from), at, view: escritorioView() });
        });
        return;
      }
      setOs({ app: DESKTOP_START[id], origin: centerOf(from), view: escritorioView() });
    },
    [reduce],
  );
  /** El escritorio ya volvió a ser la imagen de la pantalla: la cámara regresa a casa y la interfaz del hero con ella. */
  const leaveOs = useCallback(() => {
    const at = osRef.current?.at;
    setOs(null);
    const cam = camRef.current;
    if (!at || !cam) {
      setAway(false);
      return;
    }
    cam.hover(null);
    void cam.fly(null, 1250).then(() => setAway(false));
  }, []);
  // La puerta entre la escena y el escritorio (ver `Portal`): dónde se ve la pantalla y los dos vuelos que la atraviesan.
  const portal = useMemo<Portal>(() => {
    const fly = (inside: boolean, ms: number, frame: (r: ViewportBox, elapsed: number) => void) => {
      const at = osRef.current?.at;
      const cam = camRef.current;
      return at && cam ? cam.fly({ id: at, inside }, ms, frame) : Promise.resolve();
    };
    return {
      rect: () => {
        const at = osRef.current?.at;
        return at ? (camRef.current?.rectOf(at) ?? null) : null;
      },
      enter: (ms, frame) => fly(true, ms, frame),
      leave: (ms, frame) => fly(false, ms, frame),
    };
  }, []);
  const minimizePanel = useCallback((id: PanelId) => {
    // La ventana vuela hacia su icono del dock, que deja un puntito hasta que se vuelva a abrir.
    setOrigin(centerOf(document.querySelector(`[data-dock="${id}"]`)));
    setMinimized(id);
    setPanel(null);
  }, []);
  const hideCard = useCallback(() => {
    // La ficha se encoge hacia el centro del dock; su sitio queda reservado y su icono aparece en la barra.
    const card = cardRef.current;
    const to = centerOf(document.querySelector(".dock-bar"));
    const from = centerOf(card);
    if (card && to && from) {
      card.style.setProperty("--tx", `${Math.round(to.x - from.x)}px`);
      card.style.setProperty("--ty", `${Math.round(to.y - from.y)}px`);
    }
    setCardHidden(true);
  }, []);
  const showCard = useCallback(() => setCardHidden(false), []);
  // Estables, para que la ventana de resumen (memorizada) no se vuelva a pintar con cada cambio del hero.
  const closePanel = useCallback(() => setPanel(null), []);
  const uncover = useCallback(() => setCovered(false), []);
  const enterFromPanel = useCallback((id: PanelId) => enterOs(id, document.querySelector(`[data-spot="${id}"]`)), [enterOs]);
  // Al ocultar la ficha, el foco pasa a su icono del dock (que acaba de aparecer); al traerla de vuelta, a la ficha.
  const cardMoved = useRef(false);
  useEffect(() => {
    if (!cardMoved.current) {
      cardMoved.current = true;
      return;
    }
    const id = window.requestAnimationFrame(() => {
      if (cardHidden) document.querySelector<HTMLElement>('[data-dock="card"]')?.focus();
      else cardRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [cardHidden]);
  // La escena ya trae a Clawd sentado: no hay intro de pantalla completa que esperar.
  useEffect(() => {
    if (scene) setIntro("done");
  }, [scene, setIntro]);
  // Mientras la cámara anda dentro de una pantalla, lo fijo de la página (la isla) también se aparta.
  useEffect(() => {
    const html = document.documentElement;
    html.toggleAttribute("data-scene-cam", away);
    return () => html.removeAttribute("data-scene-cam");
  }, [away]);
  const rise = riseFrom(intro, reduce);

  // Los botones de la ficha no dependen de nada que cambie: una sola vez (así la ficha memorizada no se vuelve a pintar).
  const actions = useMemo(
    () => (
    <>
      <Magnetic>
        <a href={profile.cv} download className="btn btn-primary">
          <Download className="size-4" aria-hidden="true" /> {heroCopy.downloadCv}
        </a>
      </Magnetic>
      <Magnetic>
        <button type="button" onClick={() => setQuick(true)} aria-haspopup="dialog" className="btn btn-ghost">
          <Timer className="size-4" aria-hidden="true" /> {quickViewCopy.open}
        </button>
      </Magnetic>
      <Magnetic>
        <a href="#contacto" className="btn btn-ghost">
          <Mail className="size-4" aria-hidden="true" /> {heroCopy.contact}
        </a>
      </Magnetic>
      <Magnetic>
        <a href={profile.github} target="_blank" rel="noreferrer" className="btn btn-ghost">
          <GitHubIcon className="size-4" /> {heroCopy.github}
          <ArrowUpRight className="size-3.5 text-subtle" aria-hidden="true" />
        </a>
      </Magnetic>
    </>
    ),
    [],
  );

  if (scene) {
    return (
      <section id="inicio" aria-labelledby="hero-title" className="scene-hero" data-cam={away ? "" : undefined}>
        <HeroSnow />
        <SceneStage present={stage === "hero"} night={night} paused={os !== null || covered} onOpen={enterOs} camRef={camRef} onSettled={onSettled} />

        {/* Columna izquierda: la presentación en una ventana de vidrio (mismos textos y botones del hero) y, debajo,
            la burbuja de Buddy. Si falta altura, la ventana se encoge y hace scroll en vez de taparse. */}
        <div className="scene-left">
        <div ref={cardRef} className="scene-card" tabIndex={-1} data-hidden={cardHidden ? "" : undefined} inert={cardHidden}>
          <div className="scene-card-bar">
            <span className="scene-lights">
              <button type="button" className="scene-light" data-c="r" onClick={hideCard} aria-label={sceneCopy.hideCardAria}>
                <span aria-hidden="true">×</span>
              </button>
              <button type="button" className="scene-light" data-c="y" onClick={hideCard} aria-label={sceneCopy.minimizeCardAria}>
                <span aria-hidden="true">−</span>
              </button>
              <i className="scene-light" data-c="g" data-inert="" aria-hidden="true" />
            </span>
            <span className="scene-card-title">{sceneCopy.cardName}</span>
          </div>
          <SceneCardBody intro={intro} reduce={reduce} actions={actions} />
        </div>

        {stage === "hero" && (
          <div className="scene-bubble">
            <HeroBuddy scene hold={!settled} />
          </div>
        )}
        </div>
        <SceneDock open={panel} minimized={minimized} cardHidden={cardHidden} night={night} onOpen={openPanel} onShowCard={showCard} onToggleNight={toggleNight} />
        <ScenePanel open={panel} origin={origin} onClose={closePanel} onExited={uncover} onMinimize={minimizePanel} onEnter={enterFromPanel} />
        {os && (
          <Suspense fallback={null}>
            <os.view
              initialApp={os.app}
              origin={os.origin}
              {...(os.at ? { portal } : {})}
              night={night}
              onNight={setNight}
              onLeave={leaveOs}
            />
          </Suspense>
        )}
        <QuickView open={quick} onClose={() => setQuick(false)} />
      </section>
    );
  }

  return (
    <section id="inicio" aria-labelledby="hero-title" className="shell relative grid min-h-[100dvh] grid-cols-1 items-center gap-10 px-4 pt-28 pb-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-6">
      <HeroSnow />
      <div className="order-2 lg:order-1">
        <motion.p {...rise(0.1)} className="glass mb-6 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-muted sm:text-sm">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-olive-light opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-olive-light" />
          </span>
          {profile.availability}
        </motion.p>

        <motion.p {...rise(0.2)} className="eyebrow mb-2">
          {profile.role}
        </motion.p>

        <motion.p {...rise(0.25)} className="mb-4 font-display text-2xl font-bold tracking-tight sm:text-3xl">
          {profile.name}
        </motion.p>

        <motion.h1 {...rise(0.35)} id="hero-title" className="font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl">
          {profile.headline} <span className="text-gradient">{profile.headlineAccent}</span>
        </motion.h1>

        <motion.p {...rise(0.5)} className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          <strong className="font-semibold text-fg">{profile.tagline}.</strong> {profile.valueProp}
        </motion.p>

        <motion.div {...rise(0.65)} className="mt-8 flex flex-wrap items-center gap-3">
          <Magnetic>
            <a href={profile.cv} download className="btn btn-primary">
              <Download className="size-4" aria-hidden="true" /> {heroCopy.downloadCv}
            </a>
          </Magnetic>
          <Magnetic>
            <button type="button" onClick={() => setQuick(true)} aria-haspopup="dialog" className="btn btn-ghost">
              <Timer className="size-4" aria-hidden="true" /> {quickViewCopy.open}
            </button>
          </Magnetic>
          <Magnetic>
            <a href="#contacto" className="btn btn-ghost">
              <Mail className="size-4" aria-hidden="true" /> {heroCopy.contact}
            </a>
          </Magnetic>
          <Magnetic>
            <a href={profile.github} target="_blank" rel="noreferrer" className="btn btn-ghost">
              <GitHubIcon className="size-4" /> {heroCopy.github}
              <ArrowUpRight className="size-3.5 text-subtle" aria-hidden="true" />
            </a>
          </Magnetic>
        </motion.div>
        {/* Sin la escena 3D (no hay WebGL, el equipo va justo o el visitante la apagó) el computador no está: el escritorio
            se abre desde aquí, discreto, para que nadie se quede sin él. */}
        <motion.p {...rise(0.8)} className="mt-5">
          <button
            type="button"
            onClick={(e) => enterOs("monitor", e.currentTarget)}
            onPointerEnter={preloadEscritorio}
            onFocus={preloadEscritorio}
            className="inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-subtle transition-colors hover:text-fg"
          >
            <span className="grid size-7 place-items-center rounded-full bg-white/[0.07]">
              <AppWindow className="size-4" aria-hidden="true" />
            </span>
            {heroCopy.openDesktop}
          </button>
        </motion.p>
        <QuickView open={quick} onClose={() => setQuick(false)} />
      </div>

      <div className="order-1 flex justify-center lg:order-2">{stage === "hero" ? <HeroBuddy /> : <ProfileCode />}</div>

      {os && (
        <Suspense fallback={null}>
          <os.view initialApp={os.app} origin={os.origin} night={night} onNight={setNight} onLeave={leaveOs} />
        </Suspense>
      )}
    </section>
  );
}
