/**
 * Estado global de Buddy. Un único dueño para todo lo que la mascota hace:
 *
 *  - stage     "hero" (grande, en el hero) → "hud" (en su ruta).
 *  - routeMode "lanes": camina por carriles laterales (escritorio ≥ 1280 px con
 *              movimiento) · "rail": carril vertical a la izquierda (móvil) ·
 *              "track": barra de ruta inferior (tablet o escritorio con movimiento reducido).
 *  - view      qué muestra la burbuja: texto, menú, FAQ, proyecto, tour…
 *  - mood      expresión derivada de la vista + "ambiente" de la sección activa.
 *  - visited   paradas de la ruta alcanzadas; compartido por ruta, menú y nav.
 *  - muted     silencia los comentarios automáticos; lo pedido por el usuario
 *              (clic en un botón) siempre se muestra.
 *  - minimized Buddy duerme en una píldora; no habla solo.
 *  - intro     intro de escritorio a pantalla completa: "play" (telón arriba),
 *              "reveal" (Clawd vuela al hero y el contenido aparece), "done".
 *
 * Los componentes solo llaman acciones; el texto sale de `data/buddy-script`.
 */
import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useActiveSection, useMediaQuery } from "@/lib/hooks";
import { animateScroll, jumpTo, scrollTopFor } from "@/lib/scroll";
import { readPref, writePref } from "@/lib/storage";
import type { BuddyMood, SectionId } from "@/lib/types";
import { completion, idleQuips, sectionLines, tour } from "@/data/buddy-script";
import { nextLineDue, readWait } from "@/buddy/narration";
import { buddyUiCopy } from "@/data/ui";
import { skipIntro } from "@/i18n/lang";

export const SECTION_IDS: readonly SectionId[] = ["inicio", "sobre-mi", "stack", "proyectos", "contacto"];

export type BuddyAction = { label: string; run: () => void; primary?: boolean };

export type BuddyView =
  | { type: "text"; text: string; mood: BuddyMood; title?: string; auto?: boolean; actions?: readonly BuddyAction[] }
  | { type: "project"; projectId: string }
  | { type: "menu" }
  | { type: "faq" }
  | { type: "projects" }
  | { type: "contact" }
  | { type: "tour"; index: number };

type Stage = "hero" | "hud";
export type RouteMode = "lanes" | "track" | "rail";
export type IntroPhase = "play" | "reveal" | "done";
/** Rectángulo (viewport) del Clawd del hero en el momento de saltar a la ruta. */
export type LaunchRect = { x: number; y: number; w: number; h: number };
/** Lleva al visitante hasta `top` (px de scroll) con Clawd caminando y la cámara siguiéndole. */
export type Guide = (top: number) => void;

/** Intro a pantalla completa: escritorio con ratón (el hero va a dos columnas desde lg). */
const DESKTOP_INTRO = "(min-width: 1024px) and (pointer: fine)";

export type BuddyActions = {
  say: (view: BuddyView) => void;
  close: () => void;
  toggleMenu: () => void;
  dock: (from?: LaunchRect | null) => void;
  /** Entrega (una sola vez) el rectángulo desde el que Clawd salta a la ruta. */
  consumeLaunch: () => LaunchRect | null;
  startTour: () => void;
  goTour: (index: number) => void;
  endTour: () => void;
  setMuted: (v: boolean) => void;
  setMinimized: (v: boolean) => void;
  scrollTo: (id: string) => void;
  setIntro: (phase: IntroPhase) => void;
  /** La ruta de carriles registra aquí su guiado; sin él, `scrollTo` usa un scroll con easing. */
  registerGuide: (guide: Guide | null) => void;
  setFullMotion: (v: boolean) => void;
  /** Marca una parada como alcanzada. Devuelve `true` si es la primera vez. */
  visit: (id: SectionId) => boolean;
};

export type BuddyNav = {
  activeSection: SectionId | null;
  visited: readonly SectionId[];
  completed: boolean;
};

export type BuddyStage = {
  stage: Stage;
  intro: IntroPhase;
  routeMode: RouteMode;
};

export type BuddyMotion = {
  systemReduced: boolean;
  reducedMotion: boolean;
  setFullMotion: (v: boolean) => void;
};

type BuddyContextValue = BuddyActions &
  BuddyNav &
  BuddyStage & {
    mood: BuddyMood;
    view: BuddyView | null;
    muted: boolean;
    minimized: boolean;
    systemReduced: boolean;
    reducedMotion: boolean;
    toggleMenu: () => void;
  };

const BuddyContext = createContext<BuddyContextValue | null>(null);
const BuddyActionsContext = createContext<BuddyActions | null>(null);
const BuddyNavContext = createContext<BuddyNav | null>(null);
const BuddyStageContext = createContext<BuddyStage | null>(null);
const BuddyMotionContext = createContext<BuddyMotion | null>(null);

export function useBuddy(): BuddyContextValue {
  const ctx = useContext(BuddyContext);
  if (!ctx) throw new Error("useBuddy debe usarse dentro de <BuddyProvider>");
  return ctx;
}

export function useBuddyActions(): BuddyActions {
  const ctx = useContext(BuddyActionsContext);
  if (!ctx) throw new Error("useBuddyActions debe usarse dentro de <BuddyProvider>");
  return ctx;
}

export function useBuddyNav(): BuddyNav {
  const ctx = useContext(BuddyNavContext);
  if (!ctx) throw new Error("useBuddyNav debe usarse dentro de <BuddyProvider>");
  return ctx;
}

export function useBuddyStage(): BuddyStage {
  const ctx = useContext(BuddyStageContext);
  if (!ctx) throw new Error("useBuddyStage debe usarse dentro de <BuddyProvider>");
  return ctx;
}

export function useBuddyMotion(): BuddyMotion {
  const ctx = useContext(BuddyMotionContext);
  if (!ctx) throw new Error("useBuddyMotion debe usarse dentro de <BuddyProvider>");
  return ctx;
}

/** Tiempo que Buddy "mueve la boca": proporcional al texto, con techo. */
const talkTime = (chars: number) => Math.min(3600, 400 + chars * 22);

function viewMood(view: BuddyView): BuddyMood {
  switch (view.type) {
    case "text":
      return view.mood;
    case "tour":
      return tour[view.index]?.mood ?? "happy";
    case "faq":
    case "projects":
      return "think";
    case "contact":
      return "love";
    case "menu":
      return "happy";
    case "project":
      return "cool";
  }
}

function viewLength(view: BuddyView): number {
  if (view.type === "text") return view.text.length;
  if (view.type === "tour") return tour[view.index]?.text.length ?? 0;
  if (view.type === "project") return 160;
  return 0;
}

export function BuddyProvider({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState<Stage>("hero");
  const [view, setView] = useState<BuddyView | null>(null);
  const [talking, setTalking] = useState(false);
  const [ambient, setAmbient] = useState<BuddyMood | null>(null);
  const [muted, setMutedState] = useState(() => readPref("buddy.muted", false));
  const [minimized, setMinimizedState] = useState(() => readPref("buddy.minimized", false));
  const [visited, setVisited] = useState<readonly SectionId[]>([]);
  const activeSection = useActiveSection(SECTION_IDS);

  // Movimiento: se respeta prefers-reduced-motion por defecto, pero el visitante puede
  // optar explícitamente por las animaciones completas desde el menú de Buddy.
  const systemReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [fullMotion, setFullMotionState] = useState(() => readPref("buddy.fullMotion", false));
  const reducedMotion = systemReduced && !fullMotion;
  // Se decide una vez al cargar. Con #seccion en la URL el navegador salta allí y el hero ni se ve.
  const [intro, setIntro] = useState<IntroPhase>(() =>
    // Tras cambiar de idioma la página se recarga: la intro ya se vio en esta sesión.
    !reducedMotion && !skipIntro && window.matchMedia(DESKTOP_INTRO).matches && (!location.hash || location.hash === "#inicio") ? "play" : "done",
  );
  const wide = useMediaQuery("(min-width: 1280px)");
  // Móvil: carril vertical a la izquierda (también con movimiento reducido: ahí Clawd salta de parada sin caminar).
  const phone = useMediaQuery("(max-width: 767px)");
  const routeMode: RouteMode = wide && !reducedMotion ? "lanes" : phone ? "rail" : "track";
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  // Clases en <html>: `motion-ok` levanta el freno CSS global y `route-lanes` abre los carriles de `.shell`.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("motion-ok", !reducedMotion);
    root.classList.toggle("route-lanes", routeMode === "lanes");
    root.classList.toggle("route-rail", routeMode === "rail");
  }, [reducedMotion, routeMode]);

  const setFullMotion = useCallback((v: boolean) => {
    setFullMotionState(v);
    writePref("buddy.fullMotion", v);
  }, []);

  // Refs espejo: los efectos de scroll/timers leen el valor vigente sin re-suscribirse.
  const viewRef = useRef(view);
  viewRef.current = view;
  const visitedRef = useRef(visited);
  visitedRef.current = visited;
  const talkTimer = useRef<number>(0);
  const ambientTimer = useRef<number>(0);
  const launchRef = useRef<LaunchRect | null>(null);
  const guideRef = useRef<Guide | null>(null);

  const registerGuide = useCallback((guide: Guide | null) => {
    guideRef.current = guide;
  }, []);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = scrollTopFor(el);
    if (reducedRef.current) jumpTo(top);
    // En carriles Clawd camina hasta allí y la cámara le sigue; en la barra, scroll con easing.
    else if (guideRef.current) guideRef.current(top);
    else animateScroll(top);
  }, []);

  // Cuándo salió el último comentario automático (ver `readWait`).
  const autoShownAt = useRef(-Infinity);
  const autoLength = useRef(0);
  const say = useCallback((next: BuddyView) => {
    if (next.type === "text" && next.auto) {
      autoShownAt.current = performance.now();
      autoLength.current = next.text.length;
    }
    setView(next);
    window.clearTimeout(talkTimer.current);
    const length = viewLength(next);
    if (length > 0) {
      setTalking(true);
      talkTimer.current = window.setTimeout(() => setTalking(false), talkTime(length));
    } else {
      setTalking(false);
    }
  }, []);

  const close = useCallback(() => {
    window.clearTimeout(talkTimer.current);
    setTalking(false);
    setView(null);
  }, []);

  const toggleMenu = useCallback(() => {
    if (viewRef.current?.type === "menu") close();
    else say({ type: "menu" });
  }, [close, say]);

  const dock = useCallback((from?: LaunchRect | null) => {
    launchRef.current = from ?? null;
    setStage("hud");
    // Acoplarse siempre cierra la intro (p. ej. el navegador restauró el scroll a mitad de página).
    setIntro("done");
  }, []);

  const consumeLaunch = useCallback(() => {
    const r = launchRef.current;
    launchRef.current = null;
    return r;
  }, []);

  const visit = useCallback((id: SectionId) => {
    if (visitedRef.current.includes(id)) return false;
    const next = [...visitedRef.current, id];
    visitedRef.current = next; // dos visitas en el mismo frame no deben duplicarse
    setVisited(next);
    return true;
  }, []);

  const goTour = useCallback(
    (index: number) => {
      const step = tour[index];
      if (!step) return;
      say({ type: "tour", index });
      scrollTo(step.section);
    },
    [say, scrollTo],
  );

  const startTour = useCallback(() => {
    setMinimizedState(false);
    goTour(0);
  }, [goTour]);

  const endTour = useCallback(() => {
    close();
    setAmbient("happy");
  }, [close]);

  const setMuted = useCallback((v: boolean) => {
    setMutedState(v);
    writePref("buddy.muted", v);
  }, []);

  const setMinimized = useCallback(
    (v: boolean) => {
      setMinimizedState(v);
      writePref("buddy.minimized", v);
      if (v) close();
    },
    [close],
  );

  // Narración por scroll: pose de la sección siempre; texto solo si no está silenciado.
  const seen = useRef(new Map<SectionId, number>());
  // Dónde estaba el visitante (scrollY) cuando Buddy dijo la última frase de una sección.
  const lineAt = useRef(0);
  const dockedIn = useRef<SectionId | null | undefined>(undefined);
  useEffect(() => {
    if (!activeSection || stage === "hero") return;
    // La sección donde Buddy se acopla no se narra: el visitante acaba de leer la bienvenida.
    if (dockedIn.current === undefined) {
      dockedIn.current = activeSection;
      return;
    }
    if (viewRef.current?.type === "tour") return;

    const script = sectionLines[activeSection];
    setAmbient(script.mood);
    window.clearTimeout(ambientTimer.current);
    ambientTimer.current = window.setTimeout(() => setAmbient(null), 3200);

    if (muted || minimized) return;
    const count = seen.current.get(activeSection) ?? 0;
    const line = script.lines[count];
    if (!line) return; // cada frase se dice una vez por visita

    // Debounce: con scroll rápido solo habla la sección donde el visitante se detiene.
    let t = window.setTimeout(function attempt() {
      // Se valida al disparar, no al programar: en 650 ms pudo empezar un tour o abrirse el menú.
      const current = viewRef.current;
      if (current && !(current.type === "text" && current.auto)) return;
      // Un comentario automático recién salido se deja leer antes de relevarlo.
      const wait = current ? readWait(autoShownAt.current, performance.now(), autoLength.current) : 0;
      if (wait > 0) {
        t = window.setTimeout(attempt, wait);
        return;
      }
      seen.current.set(activeSection, count + 1);
      lineAt.current = window.scrollY;
      say({ type: "text", text: line, mood: script.mood, auto: true });
    }, 650);
    return () => window.clearTimeout(t);
  }, [activeSection, stage, muted, minimized, say]);

  // Las demás frases de la sección, mientras el visitante sigue bajando por ella (ver `nextLineDue`): en cuanto avanzó casi
  // una pantalla más y el comentario anterior ya se pudo leer (o se cerró). Se mira cada cuarto de segundo mientras hay scroll,
  // sin esperar a que se detenga: en el teléfono se baja con el dedo casi sin pausas.
  useEffect(() => {
    if (!activeSection || stage === "hero" || muted || minimized) return;
    let t = 0;
    const onScroll = () => {
      if (t) return;
      t = window.setTimeout(() => {
        t = 0;
        // Encima de otra cosa que no sea un comentario automático (el menú, un tour), nada; uno automático se releva en
        // cuanto se pudo leer.
        const current = viewRef.current;
        if (current && !(current.type === "text" && current.auto)) return;
        if (current && readWait(autoShownAt.current, performance.now(), autoLength.current) > 0) return;
        const script = sectionLines[activeSection];
        const said = seen.current.get(activeSection) ?? 0;
        const line = script.lines[said];
        if (!line || !nextLineDue(said, script.lines.length, window.scrollY - lineAt.current, window.innerHeight)) return;
        seen.current.set(activeSection, said + 1);
        lineAt.current = window.scrollY;
        say({ type: "text", text: line, mood: script.mood, auto: true });
      }, 250);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", onScroll);
    };
  }, [activeSection, stage, muted, minimized, say]);

  // Ruta completada (5/5): una sola vez por visita. Lo pedido por el usuario no se pisa.
  const completed = visited.length === SECTION_IDS.length;
  useEffect(() => {
    if (!completed) return;
    setAmbient("happy");
    window.clearTimeout(ambientTimer.current);
    ambientTimer.current = window.setTimeout(() => setAmbient(null), 2600);
    if (muted || minimized) return;
    let t = window.setTimeout(function attempt() {
      const current = viewRef.current;
      if (current && !(current.type === "text" && current.auto)) return;
      const wait = current ? readWait(autoShownAt.current, performance.now(), autoLength.current) : 0;
      if (wait > 0) {
        t = window.setTimeout(attempt, wait);
        return;
      }
      say({ ...completion, type: "text", auto: true, actions: [{ label: buddyUiCopy.writeToHim, run: () => scrollTo("contacto") }] });
    }, 900);
    return () => window.clearTimeout(t);
    // Solo al completar: cambios posteriores de muted/minimized no deben repetir el mensaje.
  }, [completed]);

  // Visitante inactivo 40 s: una frase suelta, como mucho una vez por cada quip.
  const quipIndex = useRef(0);
  useEffect(() => {
    if (stage === "hero" || muted || minimized) return;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const quip = idleQuips[quipIndex.current];
        if (!quip || viewRef.current) return;
        quipIndex.current += 1;
        say({ type: "text", text: quip, mood: "idle", auto: true });
      }, 40_000);
    };
    arm();
    const events = ["pointermove", "scroll", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, arm));
    };
  }, [stage, muted, minimized, say]);

  // Escape cierra la burbuja desde cualquier punto de la página.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && viewRef.current) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(
    () => () => {
      window.clearTimeout(talkTimer.current);
      window.clearTimeout(ambientTimer.current);
    },
    [],
  );

  const mood: BuddyMood = minimized ? "sleep" : talking ? "talk" : view ? viewMood(view) : (ambient ?? "idle");

  const actionsValue = useMemo<BuddyActions>(
    () => ({
      say,
      close,
      toggleMenu,
      dock,
      consumeLaunch,
      startTour,
      goTour,
      endTour,
      setMuted,
      setMinimized,
      scrollTo,
      setIntro,
      registerGuide,
      setFullMotion,
      visit,
    }),
    [
      say,
      close,
      toggleMenu,
      dock,
      consumeLaunch,
      startTour,
      goTour,
      endTour,
      setMuted,
      setMinimized,
      scrollTo,
      setIntro,
      registerGuide,
      setFullMotion,
      visit,
    ],
  );

  const navValue = useMemo<BuddyNav>(
    () => ({
      activeSection,
      visited,
      completed,
    }),
    [activeSection, visited, completed],
  );

  const stageValue = useMemo<BuddyStage>(
    () => ({
      stage,
      intro,
      routeMode,
    }),
    [stage, intro, routeMode],
  );

  const motionValue = useMemo<BuddyMotion>(
    () => ({
      systemReduced,
      reducedMotion,
      setFullMotion,
    }),
    [systemReduced, reducedMotion, setFullMotion],
  );

  const value = useMemo<BuddyContextValue>(
    () => ({
      ...actionsValue,
      ...navValue,
      ...stageValue,
      ...motionValue,
      mood,
      view,
      muted,
      minimized,
    }),
    [
      actionsValue,
      navValue,
      stageValue,
      motionValue,
      mood,
      view,
      muted,
      minimized,
    ],
  );

  return (
    <BuddyActionsContext.Provider value={actionsValue}>
      <BuddyMotionContext.Provider value={motionValue}>
        <BuddyStageContext.Provider value={stageValue}>
          <BuddyNavContext.Provider value={navValue}>
            <BuddyContext.Provider value={value}>
              {/* Motion sigue la preferencia efectiva, no solo la del sistema. */}
              <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>{children}</MotionConfig>
            </BuddyContext.Provider>
          </BuddyNavContext.Provider>
        </BuddyStageContext.Provider>
      </BuddyMotionContext.Provider>
    </BuddyActionsContext.Provider>
  );
}
