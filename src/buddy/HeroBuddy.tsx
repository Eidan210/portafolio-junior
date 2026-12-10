/**
 * Bienvenida de Clawd en el hero.
 *
 * La entrada la pinta `ClawdEntrance` (cinco coreografías que rotan por visita).
 * En escritorio ocurre a pantalla completa dentro de `IntroStage` y aquí solo
 * se recibe a Clawd cuando vuela a su hueco; en móvil y tablet, en el hueco.
 *
 * Todas acaban en ráfaga pixel + saludo + burbuja. Al elegir tour o explorar,
 * se mide su rectángulo y se pasa a `dock`: la ruta lo hace saltar en arco
 * desde aquí. Si el visitante hace scroll sin elegir, se acopla sin salto.
 */
import { motion, useAnimate, useReducedMotionConfig } from "motion/react";
import { Compass, Route } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { welcome } from "@/data/buddy-script";
import { heroCopy } from "@/data/ui";
import type { BuddyMood } from "@/lib/types";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { Clawd3DToggle, MotionToggle } from "@/buddy/BuddyPanel";
import { useBuddyActions, useBuddyStage } from "@/buddy/BuddyProvider";
import { ClawdEntrance, nextEntrance } from "@/buddy/ClawdEntrance";
import type { EntranceKind } from "@/buddy/ClawdEntrance";
import { IntroStage } from "@/buddy/IntroStage";
import { PixelBurst } from "@/buddy/pixel-props";
import { Typewriter } from "@/buddy/Typewriter";
import { requestIslandCollapse } from "@/lib/island";
import { getClawdRect, setSceneMood } from "@/scene/bus";

/**
 * `scene`: el hero lleva la escena 3D (`@/scene`). Clawd ya está sentado en su escritorio, así que aquí no hay intro ni
 * entrada ni avatar: solo la burbuja (el ánimo se lo pasa a la escena) y, al elegir, el salto en arco sale de donde
 * está Clawd en pantalla.
 *
 * `hold`: la escena aún carga. La burbuja guarda su sitio, invisible, y saluda cuando la pantalla de carga se va (en
 * móvil caía encima de la escena a medio montar).
 */
export function HeroBuddy({ scene = false, hold = false }: { scene?: boolean; hold?: boolean } = {}) {
  // Solo acciones y fase: el mood y la vista cambian a menudo y no afectan al hero.
  const { dock, startTour, say, setIntro } = useBuddyActions();
  const { routeMode, intro } = useBuddyStage();
  const reduce = useReducedMotionConfig();
  // Con la intro de escritorio la entrada ocurre allí (y no consume el turno del ciclo de móvil).
  const [withIntro] = useState(() => !scene && intro === "play");
  const [kind] = useState<EntranceKind | null>(() => (scene || withIntro ? null : nextEntrance("buddy.entrance")));
  const [arrived, setLanded] = useState(scene);
  const landed = arrived && !hold;
  const [mood, setMood] = useState<BuddyMood>("idle");
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const avatarRef = useRef<HTMLDivElement>(null);

  const land = useCallback(() => setLanded(true), []);
  const shake = useCallback(() => {
    if (scope.current) void animate(scope.current, { x: [0, -7, 7, -4, 3, 0] }, { duration: 0.35 });
  }, [animate, scope]);
  const revealHero = useCallback(() => setIntro("reveal"), [setIntro]);
  const endIntro = useCallback(() => {
    setLanded(true);
    setIntro("done");
  }, [setIntro]);

  // Saluda, habla mientras se escribe la bienvenida y se queda contento.
  useEffect(() => {
    if (!landed) return;
    setMood("wave");
    const t1 = window.setTimeout(() => setMood("talk"), 1400);
    const t2 = window.setTimeout(() => setMood("happy"), 1400 + welcome.body.length * 20);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [landed]);

  // En la escena, el ánimo de la burbuja es el fotograma de Clawd sentado en su silla.
  useEffect(() => {
    if (scene) setSceneMood(mood);
  }, [scene, mood]);

  // Si el escenario sale de pantalla sin que el visitante elija, Buddy se acopla a su ruta. En la escena el escenario es
  // todo el hero: en pantallas bajas la burbuja queda bajo el pliegue desde el primer pintado y eso no es «salir».
  useEffect(() => {
    const el = scene ? (scope.current?.closest("section") ?? scope.current) : scope.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) dock(null);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [dock, scene, scope]);

  const choose = (tour: boolean) => {
    const r = scene ? getClawdRect() : avatarRef.current?.getBoundingClientRect();
    dock(r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null);
    // Explorar por libre: la isla se encoge a su píldora y deja ver la escena (vuelve sola al salir del hero).
    if (!tour) requestIslandCollapse();
    // Espera al salto en arco antes de hablar desde la ruta.
    window.setTimeout(
      () => {
        if (tour) startTour();
        else
          say({
            type: "text",
            text:
              routeMode === "lanes"
                ? heroCopy.lanesPrompt
                : routeMode === "rail"
                  ? heroCopy.railPrompt
                  : heroCopy.trackPrompt,
            mood: "happy",
            auto: true,
          });
      },
      reduce ? 0 : 1150,
    );
  };

  return (
    <div ref={scope} className="relative flex w-full flex-col items-center gap-5">
      {withIntro && intro !== "done" && <IntroStage target={avatarRef} onReveal={revealHero} onDone={endIntro} />}
      {!scene && (
        <div ref={avatarRef} className="relative grid size-40 place-items-center sm:size-60">
          {kind ? (
            <ClawdEntrance kind={kind} mood={mood} onLanded={land} onImpact={shake} />
          ) : (
            // Escritorio: el Clawd de la intro vuela hasta este rectángulo y el relevo es instantáneo.
            <div className={`size-full ${landed ? "" : "opacity-0"}`}>
              <BuddyAvatar mood={mood} className="size-full" solid={14} />
            </div>
          )}
          {landed && !reduce && <PixelBurst />}
        </div>
      )}

      {/* La burbuja ocupa su sitio desde el primer render, invisible e inerte hasta que Clawd aterriza:
          montarla al aterrizar empujaba el texto del hero en móvil (unos 245 px; CLS 0,17 en Lighthouse). */}
      <motion.div
        initial={false}
        animate={landed ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: reduce ? 0 : 16, scale: reduce ? 1 : 0.95 }}
        transition={landed ? { delay: reduce ? 0 : 0.25, type: "spring", stiffness: 260, damping: 24 } : { duration: 0 }}
        className={`glass buddy-bubble relative w-full max-w-sm rounded-3xl text-left ${scene ? "p-4" : "p-5"}`}
        role="region"
        aria-label={heroCopy.welcomeAria}
        aria-hidden={landed ? undefined : true}
        inert={!landed}
      >
        {/* Pico de la burbuja apuntando a Buddy (en la escena, Clawd está en el escritorio y no hay pico). */}
        {!scene && (
          <span className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 border-t border-l border-white/10 bg-[rgb(42_40_37)]" aria-hidden="true" />
        )}
        <p className={`font-display text-lg font-bold ${scene ? "mb-1.5 max-md:mb-0 max-md:text-base" : "mb-1.5"}`}>{welcome.title}</p>
        <p className="sr-only">{welcome.body}</p>
        <p className={`text-sm leading-relaxed text-muted ${scene ? "scene-bubble-text max-md:hidden" : ""}`}>
          {/* Hasta aterrizar, el texto invisible reserva la altura exacta; el tecleo empieza al verse. */}
          {landed ? <Typewriter text={welcome.body} speed={20} /> : <span className="invisible">{welcome.body}</span>}
        </p>
        <div className={`flex flex-wrap gap-2 ${scene ? "mt-4 max-md:mt-2" : "mt-4"}`}>
          <button type="button" className={`btn btn-primary !min-h-10 !px-4 !text-sm ${scene ? "max-md:!px-3 max-md:!text-[0.8125rem]" : ""}`} onClick={() => choose(true)}>
            <Route className="size-4" aria-hidden="true" /> {heroCopy.guidedTour}
          </button>
          <button type="button" className={`btn btn-ghost !min-h-10 !px-4 !text-sm ${scene ? "max-md:!px-3 max-md:!text-[0.8125rem]" : ""}`} onClick={() => choose(false)}>
            <Compass className="size-4" aria-hidden="true" /> {heroCopy.exploreFreely}
          </button>
        </div>
        <div className={scene ? "scene-toggles max-md:hidden" : undefined}>
          <Clawd3DToggle className="-mx-3 mt-3 !px-3" />
          <MotionToggle className="-mx-3 !px-3" />
        </div>
      </motion.div>
    </div>
  );
}
