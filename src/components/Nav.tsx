/**
 * Navegación principal y voz de Buddy: una «isla dinámica» como la del iPhone. Una sola cápsula negra y opaca, arriba al
 * centro, que cambia de forma con un muelle. Dos ejes (atributos de `.island`, ver `island.css`):
 *
 *  - `data-nav`, la navegación: regular (arriba del todo: marca, las cuatro paradas de la ruta, idioma y CV), compact (al
 *    hacer scroll: marca y una «actividad en vivo» con la sección o el paso del tour) y expanded (cursor encima o foco de
 *    teclado: lo de regular más una fila de accesos con la hora de Floridablanca, GitHub, LinkedIn, Gmail y el tour). En
 *    teléfono la cápsula es estrecha y se abre como una hoja con las secciones.
 *  - `data-shape`, qué cara enseña: nav, pill (el chevron o «Explorar libremente» la encogen a una píldora mínima con Clawd
 *    y la sección, que deja ver la escena; el cursor la asoma y un clic la despliega) o notify (un aviso de Buddy dentro de
 *    la isla, `IslandNote`, que vuelve a la forma anterior al cerrarse o caducar).
 *
 * La forma anima su ancho y su alto; cada cara tiene ya su tamaño final dentro de un recorte y se releva con un fundido
 * y una escala (sin desenfoque, que se repinta en cada fotograma), así el texto no se corta ni se reacomoda mientras la
 * cápsula crece o se encoge. Pulsarla la
 * comprime un poco y al cambiar de sección late (sin nada de esto con movimiento reducido).
 *
 * Conserva lo que ya tenía el menú: cada enlace es una parada de la ruta de Buddy (número en naranja si ya se visitó),
 * el progreso de lectura es el borde inferior de la cápsula (se llena) y un mini Clawd cuelga de él como en una tirolesa,
 * balanceándose con la velocidad del scroll. Al llegar al final de la página se suelta, baja en paracaídas hasta posarse
 * sobre el footer (o sobre la barra o la burbuja de Buddy en móvil), saluda y se va caminando (`NavParachute`).
 *
 * Es opaca a propósito (como la de verdad): un `backdrop-filter` en un elemento fijo cuyo tamaño se anima es caro.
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
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Download, FolderGit2, Layers, Mail, Menu, Route, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Ref } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { profile } from "@/data/profile";
import { tour } from "@/data/buddy-script";
import { useBuddy, useBuddyActions, useBuddyNav, useBuddyStage } from "@/buddy/BuddyProvider";
import { SANTA_HAT_STYLE } from "@/buddy/santa-hat";
import { useHatStyle } from "@/lib/western";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { islandCopy, langSwitch, navCopy, stationLabels } from "@/data/ui";
import { lang, switchLang } from "@/i18n/lang";
import { stationNumber } from "@/buddy/stations";
import { NavParachute } from "@/components/NavParachute";
import { IslandNote } from "@/components/IslandNote";
import { ThemePicker } from "@/components/ThemePicker";
import type { NoteShape } from "@/components/IslandNote";
import { socialAria, useSocialLinks } from "@/components/social";
import type { SocialLink } from "@/components/social";
import { useMediaQuery } from "@/lib/hooks";
import { onIslandCollapse, useSceneCam } from "@/lib/island";
import type { SectionId } from "@/lib/types";

const LINKS: readonly { id: SectionId; icon: LucideIcon }[] = [
  { id: "sobre-mi", icon: UserRound },
  { id: "stack", icon: Layers },
  { id: "proyectos", icon: FolderGit2 },
  { id: "contacto", icon: Mail },
];

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
/** El relevo de la «actividad en vivo»: un muelle corto, con un rebote apenas visible. */
const CHIP_SPRING = { type: "spring", stiffness: 520, damping: 32, mass: 0.8 } as const;
/** Clawd con los brazos arriba: las manos (12 % superior del PNG) se agarran al borde de la cápsula. */
const RIDER_SRC = `${import.meta.env.BASE_URL}clawd/clawd-hands-up.png`;
/** Floridablanca no cambia de hora (UTC−5 todo el año): la hora de la isla es la de Eidan, no la del visitante. */
const TIME_ZONE = "America/Bogota";

/** La marca es Clawd mismo (con el gorro de la temporada o el sombrero de «arthur») y copia el ánimo de Buddy. */
function NavClawd() {
  // Solo este hijo escucha el contexto completo de Buddy: la isla no se vuelve a pintar con cada cambio de ánimo.
  const { mood } = useBuddy();
  return <BuddyAvatar mood={mood} bare className="logo-clawd absolute -top-1 -left-0.5 size-10" />;
}

/**
 * «Actividad en vivo» de la cápsula compacta: la sección donde estás, que se relee con un deslizamiento al cambiar, o
 * el paso del tour mientras Buddy guía.
 */
function IslandChip({ activeSection }: { activeSection: SectionId | null }) {
  const { view } = useBuddy();
  const id = activeSection ?? "inicio";
  const step = view?.type === "tour" ? view.index + 1 : null;
  const key = step !== null ? "tour" : id;
  return (
    <span className="island-chip">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={key}
          className="island-chip-body"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8, transition: { duration: 0.14, ease: "easeOut" } }}
          transition={{ opacity: { duration: 0.2, ease: "easeOut" }, y: CHIP_SPRING }}
        >
          <span className="island-dot" aria-hidden="true" />
          {step !== null ? (
            <>
              <Route className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="island-chip-label" aria-label={`${navCopy.tourAria} ${step}/${tour.length}`}>
                {step}/{tour.length}
              </span>
            </>
          ) : (
            <>
              <span className="island-chip-num" aria-hidden="true">
                {stationNumber(id)}
              </span>
              <span className="island-chip-label">{stationLabels[id]}</span>
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Hora en Floridablanca, al minuto. Solo se monta con el panel abierto: no hay reloj corriendo cuando nadie lo ve. */
function IslandClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  const time = new Intl.DateTimeFormat(lang === "es" ? "es-CO" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: lang === "en",
    timeZone: TIME_ZONE,
  }).format(now);
  return (
    <p className="island-clock" aria-label={islandCopy.timeAria(time)}>
      <span className="island-dot" aria-hidden="true" />
      <span aria-hidden="true">
        {islandCopy.place} · <time className="tabular-nums">{time}</time>
      </span>
    </p>
  );
}

function SocialPills({ links }: { links: readonly SocialLink[] }) {
  return (
    <ul className="island-socials">
      {links.map((l) => (
        <li key={l.id}>
          <a
            href={l.href}
            className="island-pill"
            data-social={l.id}
            aria-label={socialAria(l)}
            {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}
            {...(l.download ? { download: true } : {})}
          >
            {l.icon("size-4")}
            <span>{l.label}</span>
            {l.external && <ArrowUpRight className="island-pill-arrow" aria-hidden="true" />}
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * Cara «píldora»: Clawd (con su ánimo) y la actividad en vivo, en un único botón que despliega la isla. Está siempre
 * montada (oculta e inerte cuando no toca) para que su ancho ya esté medido cuando la isla se encoge hacia ella.
 */
function PillFace({
  ref,
  active,
  activeSection,
  onExpand,
  onFocus,
  onBlur,
}: {
  ref: Ref<HTMLButtonElement>;
  active: boolean;
  activeSection: SectionId | null;
  onExpand: () => void;
  onFocus: (e: React.FocusEvent) => void;
  onBlur: (e: React.FocusEvent) => void;
}) {
  const { mood } = useBuddy();
  // Clawd se queda mientras la píldora se funde al irse; oculta del todo, no anima (cada fotograma es un render).
  const [live, setLive] = useState(active);
  useEffect(() => {
    if (active) return setLive(true);
    const t = window.setTimeout(() => setLive(false), 400);
    return () => window.clearTimeout(t);
  }, [active]);
  return (
    <button
      ref={ref}
      type="button"
      className="island-layer island-face island-pill-face"
      data-active={active ? "" : undefined}
      inert={!active}
      aria-label={islandCopy.expandAria(stationLabels[activeSection ?? "inicio"])}
      onClick={onExpand}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {live ? <BuddyAvatar mood={mood} bare className="island-pill-avatar" /> : <span className="island-pill-avatar" aria-hidden="true" />}
      <IslandChip activeSection={activeSection} />
      <ChevronDown className="island-pill-chevron" aria-hidden="true" />
    </button>
  );
}

export function Nav() {
  const hat = useHatStyle(SANTA_HAT_STYLE);
  const { activeSection, visited } = useBuddyNav();
  const { startTour } = useBuddyActions();
  // Con la intro a pantalla completa en marcha la isla espera: nace cuando Clawd revela el hero.
  const born = useBuddyStage().intro !== "play";
  const reduce = useReducedMotionConfig();
  // Debajo de 900 px las cuatro paradas ya no caben en la cápsula: pasan a la hoja que se abre con el botón.
  const narrow = useMediaQuery("(max-width: 899px)");
  const socials = useSocialLinks();
  // La cámara de la escena está dentro de una pantalla: la isla se aparta y un aviso que llegue espera a que vuelva.
  const sceneCam = useSceneCam();
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState<SectionId | null>(null);
  const [compact, setCompact] = useState(false);
  // Píldora: la pidió el visitante (chevron, hasta que la despliegue) o «Explorar libremente» (hasta salir del hero).
  const [collapsed, setCollapsed] = useState<"user" | "explore" | null>(null);
  // Aviso de Buddy dentro de la isla (lo decide IslandNote) y foco de teclado en la navegación o la píldora.
  const [note, setNote] = useState<NoteShape>(null);
  const [keyFocus, setKeyFocus] = useState(false);
  // Paracaídas: `bailed` = se soltó de la vía (histéresis 0.985 / 0.9); `falling` = hay una caída en pantalla.
  const [bailed, setBailed] = useState(false);
  const [falling, setFalling] = useState(false);
  // Punto del viewport donde colgaba al soltarse: la caída se pinta en su propia capa (portal) y arranca justo ahí.
  const [fallFrom, setFallFrom] = useState({ x: 0, y: 0 });
  const trackRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [fallKey, setFallKey] = useState(0);
  // Copias síncronas para el handler de scroll, que dispara varias veces antes del siguiente render.
  const fallingRef = useRef(false);
  const bailedRef = useRef(false);
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;
  // Cómo se abrió la isla: el cursor la cierra al salir, el foco al salir el foco, y un toque o clic solo la cierran ellos.
  const openedBy = useRef<"hover" | "focus" | "pin" | null>(null);
  const timer = useRef(0);
  const openedAtScroll = useRef(0);
  // Control que recibe el foco de teclado cuando su cara se oculta (chevron ↔ píldora, o el aviso al irse).
  const refocus = useRef<"toggle" | "pill" | null>(null);
  // Mientras se devuelve el foco por código: no es «entrar con Tab», así que no abre la isla.
  const quietFocus = useRef(false);
  // La píldora se asoma con el cursor justo debajo: un clic en ese primer instante es «desplegar», no el enlace que
  // acaba de aparecer bajo el puntero.
  const peekUntil = useRef(0);

  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  // El envoltorio mide lo mismo que la vía: trasladarlo un % de su propio ancho lo lleva a ese % de la vía.
  const riderX = useTransform(progress, (v) => `${v * 100}%`);
  /* El relleno de la línea se desliza (no se estira): así su punta queda redonda y brillante, nunca un corte achatado. */
  const fillX = useTransform(progress, (v) => `${(v - 1) * 100}%`);
  // En los extremos el mini Clawd taparía el logo o el botón de CV: aparece solo mientras avanza.
  // Con reduced motion conserva el fundido al final; con paracaídas solo funde en la entrada.
  const riderOpacityStandard = useTransform(progress, [0, 0.03], [0, 1]);
  const riderOpacityReduced = useTransform(progress, [0, 0.03, 0.97, 1], [0, 1, 1, 0]);
  const riderOpacity = reduce ? riderOpacityReduced : riderOpacityStandard;
  // Péndulo: al avanzar, el cuerpo se queda atrás; al frenar oscila hasta parar (resorte poco amortiguado).
  const velocity = useVelocity(scrollY);
  const swing = useSpring(useTransform(velocity, [-2400, 0, 2400], [-16, 0, 16]), { stiffness: 140, damping: 7 });

  const close = useCallback((returnFocus = false) => {
    window.clearTimeout(timer.current);
    openedBy.current = null;
    setExpanded(false);
    // El foco vuelve al control de la cara que queda: el chevron o, si se estaba asomando, la píldora.
    if (returnFocus) refocus.current = collapsedRef.current ? "pill" : "toggle";
  }, []);

  const open = useCallback((by: "hover" | "focus" | "pin") => {
    window.clearTimeout(timer.current);
    openedBy.current = by;
    openedAtScroll.current = window.scrollY;
    if (by === "hover" && collapsedRef.current) peekUntil.current = performance.now() + 320;
    setExpanded(true);
  }, []);

  /** Chevron: encoge la isla a la píldora (con teclado, el foco pasa a la píldora). */
  const collapse = () => {
    refocus.current = toggleRef.current?.matches(":focus-visible") ? "pill" : null;
    close();
    setCollapsed("user");
  };

  /** Píldora (o chevron mientras se asoma): la isla vuelve a quedarse desplegada. */
  const unfold = () => {
    if (pillRef.current?.matches(":focus-visible")) refocus.current = "toggle";
    peekUntil.current = 0;
    setCollapsed(null);
  };

  useMotionValueEvent(scrollY, "change", (v) => {
    setCompact(v > 24);
    // Una isla abierta que se queda atrás al hacer scroll estorba más de lo que sirve.
    if (openedBy.current && Math.abs(v - openedAtScroll.current) > 90) close();
  });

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

  // Abierta: Esc la cierra (y devuelve el foco al botón) y tocar fuera también.
  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: PointerEvent) => {
      if (!islandRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded, close]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Al pasar a pantalla estrecha (o volver) la isla parte cerrada: el panel cambia por completo de forma.
  useEffect(() => close(), [narrow, close]);

  // «Explorar libremente»: la isla se encoge para dejar ver la escena y vuelve sola al salir del hero.
  useEffect(
    () =>
      onIslandCollapse(() => {
        close();
        setCollapsed((c) => c ?? "explore");
      }),
    [close],
  );
  useEffect(() => {
    if (collapsed === "explore" && activeSection !== null && activeSection !== "inicio") setCollapsed(null);
  }, [collapsed, activeSection]);

  // Cambio de sección: la isla late una vez (se comprime y rebota), como cuando se actualiza una actividad en vivo.
  const lastSection = useRef(activeSection);
  useEffect(() => {
    const prev = lastSection.current;
    lastSection.current = activeSection;
    const el = islandRef.current;
    if (prev === null || prev === activeSection || reduce || !el?.animate) return;
    el.animate([{ scale: "1" }, { scale: "0.97", offset: 0.3 }, { scale: "1.012", offset: 0.66 }, { scale: "1" }], {
      duration: 620,
      easing: "cubic-bezier(0.32, 0.72, 0, 1)",
    });
  }, [activeSection, reduce]);

  // Medidas que la forma necesita y que CSS no sabe: el ancho de la píldora y el alto del panel abierto. Se escriben
  // como variables sobre la forma, sin pasar por React (el aviso mide el suyo).
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const box = islandRef.current;
    if (!pill || !box) return;
    const write = () => box.style.setProperty("--pill-w", `${Math.ceil(pill.offsetWidth)}px`);
    write();
    const ro = new ResizeObserver(write);
    ro.observe(pill);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const box = islandRef.current;
    if (!expanded || !panel || !box) return;
    const write = () => box.style.setProperty("--panel-h", `${Math.ceil(panel.offsetHeight)}px`);
    write();
    const ro = new ResizeObserver(write);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [expanded, narrow]);

  // El foco de teclado sigue al control equivalente cuando su cara se oculta (ya sin `inert` en la nueva).
  useLayoutEffect(() => {
    const want = refocus.current;
    if (!want) return;
    const el = want === "pill" ? pillRef.current : toggleRef.current;
    if (!el || el.closest("[inert]")) return;
    refocus.current = null;
    quietFocus.current = true;
    el.focus();
    quietFocus.current = false;
  });

  const onNoteFocusOut = useCallback(() => {
    refocus.current = collapsedRef.current ? "pill" : "toggle";
  }, []);

  const onFaceFocus = (e: React.FocusEvent) => {
    const key = (e.target as Element).matches(":focus-visible");
    setKeyFocus(key);
    // Teclado: al entrar con Tab la isla se abre para mostrar adónde se puede ir.
    if (key && !quietFocus.current && !expanded && !narrow && navRef.current?.contains(e.target as Node)) open("focus");
  };
  const onFaceBlur = (e: React.FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (navRef.current?.contains(next) || pillRef.current?.contains(next)) return;
    setKeyFocus(false);
    if (openedBy.current === "focus") close();
  };

  const isRiderHidden = !reduce && (bailed || falling);
  const navState = expanded ? "expanded" : compact ? "compact" : "regular";
  const shape = note ? "notify" : collapsed && !expanded ? "pill" : "nav";
  // En uso: abierta o con el foco de teclado dentro (o apartada por la cámara). Un aviso espera en vez de quitarle el sitio.
  const busy = expanded || keyFocus || sceneCam;
  const rowLinks = socials.filter((l) => l.id !== "cv");

  return (
    <header className="island-wrap">
      <div
        ref={islandRef}
        className="island"
        data-shape={shape}
        data-nav={navState}
        data-note={note === "note-wide" ? "wide" : note === "note-panel" ? "panel" : undefined}
        data-born={born ? "" : undefined}
        onPointerMove={(e) => {
          // Foco del cursor (island.css): solo con ratón y sin pasar por React, para no pintar el menú en cada movimiento.
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
          e.currentTarget.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
        }}
        onPointerEnter={(e) => {
          // El cursor abre la isla con una pequeña espera (para no abrirla al pasar de largo); un toque no cuenta como
          // «encima». Con un aviso dentro el cursor solo pausa su cuenta (IslandNote).
          if (e.pointerType !== "mouse" || narrow || openedBy.current || note) return;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => open("hover"), collapsed ? 110 : 70);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse") return;
          window.clearTimeout(timer.current);
          if (openedBy.current === "hover") timer.current = window.setTimeout(() => close(), 200);
        }}
        onPointerDown={(e) => {
          // Pulsar la píldora es desplegarla: que no se asome a mitad del clic (cambiaría lo que hay bajo el puntero).
          if (pillRef.current?.contains(e.target as Node)) window.clearTimeout(timer.current);
        }}
      >
        <div className="island-clip">
          <nav
            ref={navRef}
            aria-label={navCopy.mainNavAria}
            className="island-layer island-face island-nav"
            data-state={navState}
            data-active={shape === "nav" ? "" : undefined}
            inert={shape !== "nav"}
            onFocus={onFaceFocus}
            onBlur={onFaceBlur}
            onClickCapture={(e) => {
              if (performance.now() >= peekUntil.current) return;
              e.preventDefault();
              e.stopPropagation();
              unfold();
            }}
          >
            <div className="island-row">
              {/* Sin aria-label: el nombre accesible es el texto visible (nombre y «Dev») más la pista; así siempre lo contiene. */}
              <a href="#inicio" className="logo island-logo group" onClick={() => close()}>
                <span className="logo-mark relative block size-9 shrink-0" aria-hidden="true">
                  <span className="logo-tile pixel-corners absolute inset-0 bg-claude/15 ring-1 ring-claude/40 ring-inset" />
                  <NavClawd />
                </span>
                <span className="island-brand">
                  <span className="island-name">{navCopy.brandName}</span>
                  <span className="logo-tag island-tag">
                    <span aria-hidden="true" className="text-stone">{"</"}</span>
                    {navCopy.brandTag}
                    <span aria-hidden="true" className="text-stone">{">"}</span>
                  </span>
                </span>
                <span className="sr-only">{navCopy.goToStartAria}</span>
              </a>

              {/* Zona central: las paradas (arriba del todo y con la isla abierta) y la «actividad en vivo» (al hacer scroll)
                  ocupan la misma celda y se relevan con un fundido: el ancho de la cápsula es lo único que cambia de sitio. */}
              <div className="island-mid">
                <ul className="island-links" onMouseLeave={() => setHovered(null)}>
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
                          onClick={() => close()}
                          aria-current={active ? "true" : undefined}
                          className="island-link"
                        >
                          <span className={`island-link-num ${done ? "is-done" : ""}`} aria-hidden="true">
                            {stationNumber(id)}
                          </span>
                          <span className="island-link-label">{label}</span>
                        </a>
                        {hovered === id && <motion.span layoutId="nav-hover" className="island-hover" transition={reduce ? { duration: 0 } : SPRING} />}
                        {active && <motion.span layoutId="nav-active" className="island-active" transition={reduce ? { duration: 0 } : SPRING} />}
                      </li>
                    );
                  })}
                </ul>
                <IslandChip activeSection={activeSection} />
              </div>

              <div className="island-tools">
                {/* Recarga en la misma sección con ?lang=: el enlace en el otro idioma se puede compartir. */}
                <button
                  type="button"
                  onClick={() => switchLang(lang === "es" ? "en" : "es", activeSection)}
                  className="island-btn island-lang"
                  title={langSwitch.aria}
                >
                  <span lang={lang === "es" ? "en" : "es"}>{langSwitch.label}</span>
                  <span className="sr-only"> · {langSwitch.aria}</span>
                </button>
                <a href={profile.cv} download className="island-cv">
                  <Download className="size-4" aria-hidden="true" />
                  <span className="island-cv-label">{navCopy.cv}</span>
                </a>
                {narrow ? (
                  // Teléfono: el botón abre la hoja con las secciones.
                  <button
                    ref={toggleRef}
                    type="button"
                    className="island-btn island-toggle"
                    aria-expanded={expanded}
                    aria-controls={expanded ? "island-panel" : undefined}
                    aria-label={expanded ? navCopy.closeNavAria : navCopy.openNavAria}
                    onClick={() => (expanded ? close() : open("pin"))}
                  >
                    {expanded ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
                  </button>
                ) : (
                  // Escritorio: el chevron encoge la isla a la píldora; mientras la píldora se asoma, la deja desplegada.
                  <button
                    ref={toggleRef}
                    type="button"
                    className="island-btn island-toggle"
                    aria-label={collapsed ? islandCopy.keepOpenAria : islandCopy.collapseAria}
                    title={collapsed ? islandCopy.keepOpenAria : islandCopy.collapseAria}
                    onClick={() => (collapsed ? unfold() : collapse())}
                  >
                    {collapsed ? (
                      <ChevronDown className="island-chevron size-[1.125rem]" aria-hidden="true" />
                    ) : (
                      <ChevronUp className="island-chevron size-[1.125rem]" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  ref={panelRef}
                  id="island-panel"
                  role="group"
                  aria-label={islandCopy.panelAria}
                  className="island-panel"
                  // El alto lo pone la forma (muelle): el panel ya tiene su tamaño final y la cápsula lo descubre al crecer.
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }}
                  transition={reduce ? { duration: 0 } : { duration: 0.14, ease: "easeOut" }}
                >
                  <motion.div
                    className="island-panel-inner"
                    initial={reduce ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.26, delay: 0.03, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {narrow ? (
                      <>
                        <ul className="island-tiles">
                          {LINKS.map(({ id, icon: Icon }) => {
                            const done = visited.includes(id);
                            return (
                              <li key={id}>
                                <a
                                  href={`#${id}`}
                                  onClick={() => close()}
                                  aria-current={activeSection === id ? "true" : undefined}
                                  className="island-tile"
                                >
                                  <Icon className="size-[1.125rem]" aria-hidden="true" />
                                  <span className="island-tile-text">
                                    <span className={`island-tile-num ${done ? "is-done" : ""}`}>{stationNumber(id)}</span>
                                    {stationLabels[id]}
                                  </span>
                                  {done && <Check className="ml-auto size-4 text-claude-light" aria-label={navCopy.visitedAria} />}
                                </a>
                              </li>
                            );
                          })}
                        </ul>
                        <div className="island-actions">
                          <button
                            type="button"
                            className="island-action island-action-tour"
                            onClick={() => {
                              close();
                              startTour();
                            }}
                          >
                            <Route className="size-4" aria-hidden="true" /> {navCopy.tourAria}
                          </button>
                          <a href={profile.cv} download className="island-action island-action-cv" onClick={() => close()}>
                            <Download className="size-4" aria-hidden="true" /> {navCopy.cv}
                          </a>
                        </div>
                        <ThemePicker section={activeSection} onPick={() => close()} />
                        <div className="island-foot">
                          <SocialPills links={rowLinks} />
                          <IslandClock />
                        </div>
                      </>
                    ) : (
                      <div className="island-panel-row">
                        <IslandClock />
                        <SocialPills links={rowLinks} />
                        <button
                          type="button"
                          className="island-action island-action-tour"
                          onClick={() => {
                            close();
                            startTour();
                          }}
                        >
                          <Route className="size-4" aria-hidden="true" /> {navCopy.tourAria}
                        </button>
                        <ThemePicker section={activeSection} onPick={() => close()} />
                      </div>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </nav>

          <PillFace ref={pillRef} active={shape === "pill"} activeSection={activeSection} onExpand={unfold} onFocus={onFaceFocus} onBlur={onFaceBlur} />

          <IslandNote host={islandRef} busy={busy} onShape={setNote} onFocusOut={onNoteFocusOut} />
        </div>

        {/* Progreso de lectura: la vía es el tramo recto del borde inferior de la cápsula (fuera del recorte: el mini Clawd
            cuelga por debajo). Sigue a la forma en todos sus estados. */}
        <div ref={trackRef} className="island-track pointer-events-none absolute inset-x-7 -bottom-px h-0.5" aria-hidden="true">
          <span className="island-rail absolute inset-0">
            <motion.span className="island-rail-fill absolute inset-0" style={{ x: fillX }} />
          </span>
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
      </div>
    </header>
  );
}
