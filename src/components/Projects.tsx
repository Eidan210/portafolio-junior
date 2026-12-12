import { lazy, memo, Suspense, useState } from "react";
import { motion, useReducedMotionConfig } from "motion/react";
import { ArrowUpRight, BookOpen, SquareTerminal, UserRound } from "lucide-react";
import { projects } from "@/data/projects";
import { caseStudyCopy, liveCopy, projectsCopy } from "@/data/ui";
import { BuddyAvatar } from "@/buddy/BuddyAvatar";
import { useBuddyActions } from "@/buddy/BuddyProvider";
import { GitHubIcon } from "@/components/icons";
import { CaseStudyDialog } from "@/components/CaseStudyDialog";
import { CountUp } from "@/components/CountUp";
import { Reveal, TiltCard } from "@/components/interactive";
import { TerminalPreview } from "@/components/TerminalPreview";
import { SectionHeading } from "@/components/SectionHeading";
import { ComingSoon } from "@/components/ComingSoon";
import { XmasCardDecor } from "@/components/XmasCardDecor";
import { XmasTree } from "@/components/XmasTree";
import type { CSSProperties } from "react";
import type { Project } from "@/lib/types";

type LiveModule = typeof import("@/components/LiveTerminalDialog");

/**
 * La terminal en vivo solo se descarga al pasar por su botón o al abrirla (Pyodide o el JS compilado de cada programa,
 * aún después: al ejecutarlo). Ya descargada se pinta directa: `React.lazy` suspende siempre en su primer render y React 19
 * retiene 300 ms lo que sustituye a un `fallback` recién mostrado (ver `@/os/lazy`), así que el diálogo tardaba en
 * aparecer tras el clic. Se elige al abrir y se guarda en el estado: cambiar de una a otra con el diálogo abierto lo
 * volvería a montar.
 */
let liveLoaded: LiveModule["default"] | null = null;
let liveLoading: Promise<LiveModule> | null = null;
const loadLive = (): Promise<LiveModule> =>
  (liveLoading ??= import("@/components/LiveTerminalDialog").then(
    (m) => {
      liveLoaded = m.default;
      return m;
    },
    (error: unknown) => {
      liveLoading = null;
      throw error;
    },
  ));
const LazyLiveTerminal = lazy(loadLive);
type LiveView = LiveModule["default"] | typeof LazyLiveTerminal;
const preloadLive = () => {
  loadLive().catch(() => undefined);
};

const FEATURED_TAG = { "--tag-fg": "var(--color-claude-light)", "--tag-bg": "rgb(217 119 87 / 0.14)" } as CSSProperties;

/** Pares de color de la paleta de Anthropic para las vistas previas generativas. */
const PALETTE = [
  ["#d97757", "#6a9bcc"],
  ["#6a9bcc", "#788c5d"],
  ["#788c5d", "#d4a27f"],
  ["#d4a27f", "#d97757"],
  ["#eba487", "#6a9bcc"],
  ["#9cc0e4", "#d97757"],
] as const;

/**
 * Bento sin huecos para 14 proyectos, sin celdas que crezcan en vacío.
 * lg (3 col): destacado a todo el ancho y después 2+1 · 1+2 · 1+1+1 · 1+1+1 · 1+1+1 = 15 celdas.
 * md (2 col): destacado · el segundo y el quinto a lo ancho (cada uno tras un número par de tarjetas sueltas) ·
 * 8 tarjetas sueltas, 4 filas de 2, y el último a lo ancho.
 * Una celda ancha lleva una captura más apaisada (16/7) para no estirar la tarjeta.
 * Al añadir o quitar un proyecto hay que rehacer esta tabla: cada span de md también cuenta en lg.
 */
const LAYOUT: readonly { span: string; media: string }[] = [
  { span: "md:col-span-2 lg:col-span-3", media: "aspect-[16/9] lg:aspect-auto lg:w-[54%] lg:shrink-0 lg:border-r lg:border-b-0" },
  { span: "md:col-span-2", media: "aspect-[16/7]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "md:col-span-2", media: "aspect-[16/7]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "", media: "aspect-[16/9]" },
  { span: "md:col-span-2 lg:col-span-1", media: "aspect-[16/9] md:aspect-[16/7] lg:aspect-[16/9]" },
];

/** Vista previa generativa para repos sin captura: decorativa, no simula una UI que no existe. */
function GenerativePreview({ project, index }: { project: Project; index: number }) {
  const [a, b] = PALETTE[index % PALETTE.length] ?? PALETTE[0];
  return (
    <div
      className="relative flex h-full flex-col justify-end overflow-hidden p-5"
      style={{
        background: `radial-gradient(120% 90% at 0% 0%, ${a}66, transparent 60%), radial-gradient(90% 80% at 100% 100%, ${b}55, transparent 60%), #1c1b19`,
      }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(rgb(232_230_220/0.5)_1px,transparent_1.5px)] [background-size:16px_16px]" />
      <p className="relative font-mono text-[0.7rem] text-sand/70">$ git clone github.com/Eidan210/{project.repo}</p>
      <p className="relative mt-1 font-display text-2xl font-extrabold tracking-tight text-fg/90">{project.repo}</p>
    </div>
  );
}

const ProjectCard = memo(function ProjectCard({ project, index }: { project: Project; index: number }) {
  const { say, setMinimized } = useBuddyActions();
  const reduce = useReducedMotionConfig();
  // El destacado es horizontal en escritorio: captura a la izquierda, contenido a la derecha.
  const featured = index === 0;

  const [studyOpen, setStudyOpen] = useState(false);
  const [Live, setLive] = useState<LiveView | null>(null);

  const askBuddy = () => {
    setMinimized(false);
    say({ type: "project", projectId: project.id });
  };

  // El diálogo va fuera de la TiltCard: dentro, el puntero sobre el diálogo seguiría inclinando la tarjeta.
  return (
    <>
      <TiltCard max={featured ? 2 : 5} className={`group flex h-full flex-col overflow-hidden rounded-3xl ${featured ? "lg:flex-row" : ""}`}>
        <div className={`project-media relative overflow-hidden border-b border-white/10 ${LAYOUT[index]?.media ?? "aspect-[16/9]"}`}>
          {project.image ? (
            <img
              src={project.image}
              alt={projectsCopy.screenshotAlt(project.title)}
              loading="lazy"
              decoding="async"
              // En el destacado de escritorio el recuadro es más estrecho que la captura: se recorta por la derecha, no el menú lateral.
              className={`size-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04] ${featured ? "lg:object-left-top" : ""}`}
            />
          ) : project.terminal ? (
            <TerminalPreview session={project.terminal} />
          ) : (
            <GenerativePreview project={project} index={index} />
          )}
          {/* Fondo casi opaco: sobre capturas claras el vidrio al 5 % no da contraste AA. */}
          <span className="absolute top-3 left-3 rounded-full border border-white/15 bg-ink/80 px-3 py-1 text-xs font-semibold text-fg backdrop-blur-md">
            {project.category}
          </span>
        </div>

        <div className={`flex flex-1 flex-col p-5 sm:p-6 ${featured ? "lg:justify-center lg:p-8" : ""}`}>
          {featured && <p className="pixel-tag mb-3 self-start" style={FEATURED_TAG}>{projectsCopy.featuredTag}</p>}
          <div className="flex items-start justify-between gap-3">
            <h3 className={`font-display font-bold ${featured ? "text-2xl" : "text-xl"}`}>{project.title}</h3>
            <span className="project-index" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">{project.summary}</p>
          {project.role && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-olive/30 bg-olive/10 px-3 py-2 text-xs leading-relaxed text-muted">
              <UserRound className="mt-0.5 size-3.5 shrink-0 text-olive-light" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-olive-light">{projectsCopy.roleLabel}:</strong> {project.role}
              </span>
            </p>
          )}

          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {project.metrics.map((m) => (
              <div key={m.label} className="flex items-baseline gap-1.5">
                <dt className="sr-only">{m.label}</dt>
                <dd className="font-display text-lg font-extrabold text-claude-light tabular-nums">
                  <CountUp value={m.value} />
                </dd>
                <span className="text-xs text-subtle" aria-hidden="true">
                  {m.label}
                </span>
              </div>
            ))}
          </dl>

          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={projectsCopy.techListAria}>
            {project.stack.map((t) => (
              <li key={t} className="chip !px-2.5 !py-0.5 !text-xs">
                {t}
              </li>
            ))}
          </ul>

          <div className={`flex flex-wrap items-center gap-2 pt-6 ${featured ? "lg:mt-2" : "mt-auto"}`}>
            <motion.button
              type="button"
              onClick={askBuddy}
              whileHover={reduce ? undefined : { scale: 1.03 }}
              whileTap={reduce ? undefined : { scale: 0.97 }}
              className="btn btn-ghost !min-h-10 !border-claude/40 !bg-claude/10 !py-1.5 !pr-4 !pl-1.5 !text-sm hover:!bg-claude/20"
            >
              <BuddyAvatar mood="happy" bare className="size-8" />
              {projectsCopy.whatBuddySays}
            </motion.button>
            {project.live && (
              <button
                type="button"
                onClick={() => setLive(() => liveLoaded ?? LazyLiveTerminal)}
                onPointerEnter={preloadLive}
                onFocus={preloadLive}
                aria-haspopup="dialog"
                aria-label={liveCopy.openAria(project.title)}
                className="btn btn-ghost !min-h-10 !border-olive/50 !bg-olive/15 !px-3.5 !text-sm hover:!bg-olive/25"
              >
                <SquareTerminal className="size-4" aria-hidden="true" /> {liveCopy.open}
              </button>
            )}
            {project.caseStudy && (
              <button type="button" onClick={() => setStudyOpen(true)} aria-haspopup="dialog" className="btn btn-ghost !min-h-10 !px-3.5 !text-sm">
                <BookOpen className="size-4" aria-hidden="true" /> {caseStudyCopy.open}
              </button>
            )}
            <a href={project.repoUrl} target="_blank" rel="noreferrer" className="btn btn-ghost !min-h-10 !px-3.5 !text-sm" aria-label={projectsCopy.repoAria(project.title)}>
              <GitHubIcon className="size-4" /> {projectsCopy.repoLabel}
            </a>
            {project.demoUrl && (
              <a href={project.demoUrl} target="_blank" rel="noreferrer" className="btn btn-ghost !min-h-10 !px-3.5 !text-sm" aria-label={projectsCopy.demoAria(project.title)}>
                <ArrowUpRight className="size-4" aria-hidden="true" /> {projectsCopy.demoLabel}
              </a>
            )}
          </div>
        </div>
      </TiltCard>
      <CaseStudyDialog project={project} open={studyOpen} onClose={() => setStudyOpen(false)} />
      {Live && (
        <Suspense fallback={null}>
          <Live project={project} onClose={() => setLive(null)} />
        </Suspense>
      )}
    </>
  );
});

export function Projects() {
  return (
    <section id="proyectos" aria-labelledby="projects-title" className="shell px-4 py-24 sm:px-6">
      {/* De fondo, detrás de las tarjetas (z-index negativo dentro de la sección); solo en noviembre y diciembre. */}
      <XmasTree />
      <SectionHeading
        section="proyectos"
        id="projects-title"
        eyebrow={projectsCopy.eyebrow}
        title={
          <>
            {projectsCopy.titleLead}
            <span className="text-gradient">{projectsCopy.titleAccent}</span>
            {projectsCopy.titleEnd}
          </>
        }
      >
        {projectsCopy.description(projects.length)}
      </SectionHeading>

      {/* Lo primero de la sección: un proyecto propio, grande, en camino. Sin nombre ni datos inventados. */}
      <Reveal>
        <ComingSoon />
      </Reveal>

      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project, i) => (
          <li key={project.id} id={`proyecto-${project.id}`} className={`scroll-mt-28 ${LAYOUT[i]?.span ?? ""}`}>
            <Reveal delay={(i % 3) * 0.08} className="relative h-full">
              <ProjectCard project={project} index={i} />
              {/* Detalle navideño propio de cada proyecto, en el borde de la tarjeta; solo en temporada. */}
              <XmasCardDecor id={project.id} index={i} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
