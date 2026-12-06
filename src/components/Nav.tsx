/**
 * Navegación principal. Cada enlace es una parada de la ruta de Buddy (mismo
 * número que en la ruta, en naranja cuando ya se visitó). En escritorio: pill
 * de hover que sigue al cursor, pill de sección activa y modo compacto al hacer
 * scroll. El progreso de lectura es el borde inferior del pill, que se llena;
 * un mini Clawd viaja colgado de él, como en una tirolesa, y se balancea con la
 * velocidad del scroll. Al llegar al final de la página, Clawd se suelta de la
 * vía, desciende en paracaídas hasta posarse sobre el footer (o sobre la barra
 * o la burbuja de Buddy en móvil), saluda y se va caminando (`NavParachute`).
 */
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotionConfig,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";
import { Check, Download, FolderGit2, Layers, Mail, Menu, Route, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { useBuddy, useBuddyActions, useBuddyNav } from "@/buddy/BuddyProvider";
import { SANTA_HAT_STYLE } from "@/buddy/santa-hat";
import { useHatStyle } from "@/lib/western";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { langSwitch, navCopy, stationLabels } from "@/data/ui";
import { lang, switchLang } from "@/i18n/lang";
import { stationNumber } from "@/buddy/stations";
import { GitHubIcon } from "@/components/icons";
import { NavParachute } from "@/components/NavParachute";
import type { SectionId } from "@/lib/types";

const LINKS: readonly { id: SectionId; icon: LucideIcon }[] = [
  { id: "sobre-mi", icon: UserRound },
  { id: "stack", icon: Layers },
  { id: "proyectos", icon: FolderGit2 },
  { id: "contacto", icon: Mail },
];

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
/** Clawd con los brazos arriba: las manos (12 % superior del PNG) se agarran al borde del pill. */
const RIDER_SRC = `${import.meta.env.BASE_URL}clawd/clawd-hands-up.png`;

export function Nav() {
  const hat = useHatStyle(SANTA_HAT_STYLE);
  const { activeSection, visited } = useBuddyNav();
  const { startTour } = useBuddyActions();
  const { mood } = useBuddy();
  const reduce = useReducedMotionConfig();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<SectionId | null>(null);
  const [compact, setCompact] = useState(false);
  // Paracaídas: `bailed` = se soltó de la vía (histéresis 0.985 / 0.9); `falling` = hay una caída en pantalla.
  const [bailed, setBailed] = useState(false);
  const [falling, setFalling] = useState(false);
  // Punto del viewport donde colgaba al soltarse: la caída se pinta en su propia capa (portal) y arranca justo ahí.
  const [fallFrom, setFallFrom] = useState({ x: 0, y: 0 });
  const trackRef = useRef<HTMLDivElement>(null);
  const [fallKey, setFallKey] = useState(0);
  // Copias síncronas para el handler de scroll, que dispara varias veces antes del siguiente render.
  const fallingRef = useRef(false);
  const bailedRef = useRef(false);

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  // El envoltorio mide lo mismo que la vía: trasladarlo un % de su propio ancho lo lleva a ese % de la vía.
  const riderX = useTransform(progress, (v) => `${v * 100}%`);
  // En los extremos el mini Clawd taparía el logo o el botón de CV: aparece solo mientras avanza.
  // Con reduced motion conserva el fundido al final; con paracaídas solo funde en la entrada.
  const riderOpacityStandard = useTransform(progress, [0, 0.03], [0, 1]);
  const riderOpacityReduced = useTransform(progress, [0, 0.03, 0.97, 1], [0, 1, 1, 0]);
  const riderOpacity = reduce ? riderOpacityReduced : riderOpacityStandard;
  // Péndulo: al avanzar, el cuerpo se queda atrás; al frenar oscila hasta parar (resorte poco amortiguado).
  const velocity = useVelocity(scrollY);
  const swing = useSpring(useTransform(velocity, [-2400, 0, 2400], [-16, 0, 16]), { stiffness: 140, damping: 7 });

  useMotionValueEvent(scrollY, "change", (v) => setCompact(v > 24));

  useMotionValueEvent(progress, "change", (v) => {
    if (reduce) return;
    if (v >= 0.985) {
      if (!bailedRef.current) {
        bailedRef.current = true;
        setBailed(true);
        if (!fallingRef.current) {
          fallingRef.current = true;
          setFalling(true);
          const r = trackRef.current?.getBoundingClientRect();
          setFallFrom(r ? { x: r.left + v * r.width, y: r.top } : { x: window.innerWidth - 40, y: 64 });
          setFallKey((k) => k + 1);
        }
      }
    } else if (v < 0.9) {
      if (bailedRef.current) {
        bailedRef.current = false;
        setBailed(false);
      }
    }
  });

  const handleParachuteDone = useCallback(() => {
    fallingRef.current = false;
    setFalling(false);
  }, []);

  // Si el visitante pide movimiento reducido a mitad de una caída, NavParachute se desmonta sin
  // llamar a onDone: se cierra aquí para que no reaparezca al reactivar las animaciones.
  useEffect(() => {
    if (!reduce) return;
    fallingRef.current = false;
    bailedRef.current = false;
    setFalling(false);
    setBailed(false);
  }, [reduce]);

  const isRiderHidden = !reduce && (bailed || falling);

  return (
    <header className="fixed inset-x-0 top-0 z-40 overflow-x-clip px-3 pt-3 sm:px-6 sm:pt-4">
      <nav
        aria-label={navCopy.mainNavAria}
        className={`glass glass-dense relative mx-auto flex max-w-6xl items-center gap-2 rounded-full pr-2 pl-2.5 transition-[padding,background-color] duration-300 sm:pl-3 ${
          compact ? "bg-ink/50 py-1.5" : "py-2"
        }`}
      >
        {/* Sin aria-label: el nombre accesible es el texto visible (nombre y «Dev») más la pista; así siempre lo contiene. */}
        <a href="#inicio" className="logo group flex items-center gap-2.5 rounded-full pr-2 sm:gap-3">
          {/* La marca es Clawd mismo (con el gorro de la temporada o el sombrero de «arthur») y copia el ánimo de Buddy. */}
          <span className="logo-mark relative block size-9 shrink-0" aria-hidden="true">
            <span className="logo-tile pixel-corners absolute inset-0 bg-claude/15 ring-1 ring-claude/40 ring-inset" />
            <BuddyAvatar mood={mood} bare className="logo-clawd absolute -top-1 -left-0.5 size-10" />
          </span>
          <span className="min-w-0 leading-none">
            <span className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-display text-[0.95rem] font-extrabold tracking-tight sm:text-base lg:text-[1.0625rem]">{navCopy.brandName}</span>
              <span className="logo-tag font-pixel text-[0.7rem] tracking-[0.1em] text-claude-light uppercase sm:text-xs">
                <span aria-hidden="true" className="text-stone">{"</"}</span>
                {navCopy.brandTag}
                <span aria-hidden="true" className="text-stone">{">"}</span>
              </span>
            </span>
            <span className="mt-1 hidden text-xs text-subtle lg:block">{profile.role}</span>
          </span>
          <span className="sr-only">{navCopy.goToStartAria}</span>
        </a>

        <ul className="mx-auto hidden items-center gap-0.5 md:flex" onMouseLeave={() => setHovered(null)}>
          {LINKS.map(({ id }) => {
            const label = stationLabels[id];
            const active = activeSection === id;
            const done = visited.includes(id);
            return (
              <li key={id} className="relative">
                <a
                  href={`#${id}`}
                  onMouseEnter={() => setHovered(id)}
                  onFocus={() => setHovered(id)}
                  onBlur={() => setHovered(null)}
                  aria-current={active ? "true" : undefined}
                  className={`relative z-10 flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${active ? "text-fg" : "text-muted hover:text-fg"}`}
                >
                  <span className={`font-pixel text-[0.8rem] leading-none transition-colors ${done ? "text-claude-light" : "text-stone"}`} aria-hidden="true">
                    {stationNumber(id)}
                  </span>
                  {label}
                </a>
                {hovered === id && <motion.span layoutId="nav-hover" className="absolute inset-0 rounded-full bg-white/[0.06]" transition={SPRING} />}
                {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full border border-claude/40 bg-claude/12" transition={SPRING} />}
              </li>
            );
          })}
        </ul>

        {/* En móvil el centro quedaba vacío: dos accesos a lo que más busca quien visita, siempre a la vista. */}
        <div className="mx-auto hidden items-center gap-1 min-[480px]:flex md:hidden">
          <button
            type="button"
            onClick={startTour}
            className="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg"
            aria-label={navCopy.tourAria}
            title={navCopy.tourAria}
          >
            <Route className="size-[1.125rem]" aria-hidden="true" />
          </button>
          <a
            href="#contacto"
            className="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg"
            aria-label={stationLabels.contacto}
            title={stationLabels.contacto}
          >
            <Mail className="size-[1.125rem]" aria-hidden="true" />
          </a>
        </div>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          {/* Recarga en la misma sección con ?lang=: el enlace en el otro idioma se puede compartir. */}
          <button
            type="button"
            onClick={() => switchLang(lang === "es" ? "en" : "es", activeSection)}
            className="grid h-10 min-w-10 place-items-center rounded-full px-2 font-pixel text-xs text-muted transition-colors hover:bg-white/10 hover:text-fg"
            title={langSwitch.aria}
          >
            <span lang={lang === "es" ? "en" : "es"}>{langSwitch.label}</span>
            <span className="sr-only"> · {langSwitch.aria}</span>
          </button>
          <a
            href={profile.github}
            target="_blank"
            rel="noreferrer"
            className="hidden size-10 place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg sm:grid"
            aria-label={navCopy.githubAria}
          >
            <GitHubIcon className="size-[1.125rem]" />
          </a>
          <a href={profile.cv} download className="btn btn-primary !min-h-10 !px-4 !text-sm">
            <Download className="size-4" aria-hidden="true" />
            <span>{navCopy.cv}</span>
          </a>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-fg hover:bg-white/10 md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? navCopy.closeNavAria : navCopy.openNavAria}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>

        {/* Progreso de lectura: la vía es el tramo recto del borde inferior del pill (el radio mide la mitad del alto). */}
        <div ref={trackRef} className="pointer-events-none absolute inset-x-7 -bottom-px h-0.5" aria-hidden="true">
          <span className="absolute inset-0 rounded-full bg-white/10" />
          <motion.span className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-claude-light via-claude to-sky" style={{ scaleX: progress }} />
          <motion.div className="absolute top-0 left-0 w-full" style={{ x: riderX, opacity: riderOpacity }}>
            <motion.div
              animate={isRiderHidden ? { opacity: 0, scale: 0.4 } : { opacity: 1, scale: 1 }}
              transition={
                isRiderHidden
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 26 }
              }
              className="absolute -top-[3px] left-0 size-6 -translate-x-1/2"
            >
              <motion.img
                src={RIDER_SRC}
                alt=""
                draggable={false}
                className="nav-rider block size-full max-w-none select-none"
                style={{ ...hat, rotate: reduce ? 0 : swing, transformOrigin: "50% 12%" }}
              />
            </motion.div>
          </motion.div>
          {!reduce && falling && (
            <NavParachute key={fallKey} from={fallFrom} onDone={handleParachuteDone} />
          )}
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            id="mobile-nav"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="glass glass-dense mx-auto mt-2 grid max-w-6xl gap-1 rounded-3xl p-2 md:hidden"
          >
            {LINKS.map(({ id, icon: Icon }) => {
              const label = stationLabels[id];
              const done = visited.includes(id);
              return (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    onClick={() => setOpen(false)}
                    aria-current={activeSection === id ? "true" : undefined}
                    className="flex items-center gap-3 rounded-2xl px-4 py-3 font-medium text-muted hover:bg-white/10 hover:text-fg aria-[current=true]:bg-claude/12 aria-[current=true]:text-fg"
                  >
                    <span className={`font-pixel text-xs ${done ? "text-claude-light" : "text-stone"}`}>{stationNumber(id)}</span>
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                    {done && <Check className="ml-auto size-4 text-claude-light" aria-label={navCopy.visitedAria} />}
                  </a>
                </li>
              );
            })}
            <li className="mt-1 border-t border-white/8 pt-1">
              <a href={profile.github} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl px-4 py-3 font-medium text-muted hover:bg-white/10 hover:text-fg">
                <GitHubIcon className="size-4" /> {navCopy.githubMobile}
              </a>
            </li>
          </motion.ul>
        )}
      </AnimatePresence>
    </header>
  );
}
