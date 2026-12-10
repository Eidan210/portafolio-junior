/**
 * Ventanas de la escena: cada pantalla del escritorio (y el icono de Contacto del dock) abre una ventana de vidrio al
 * estilo macOS con un resumen de una sección real y un enlace que lleva a ella. Se apoyan en `Dialog` (foco atrapado,
 * Esc, bloqueo de scroll); en escritorio flotan sobre la escena y nacen del icono o la pantalla que se pulsó, y en móvil
 * suben como una hoja desde abajo (`scene.css`).
 *
 * El semáforo funciona: rojo cierra, amarillo minimiza (la ventana vuela al dock, que deja un puntito en su icono) y
 * verde la agranda para ver más filas.
 */
import { ArrowRight, ArrowUpRight, AppWindow, Check, Copy, Download, Laptop, MessageSquareText, Monitor, Tablet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { memo, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Dialog } from "@/components/Dialog";
import { socialAria, useSocialLinks } from "@/components/social";
import { principles, profile } from "@/data/profile";
import { projects } from "@/data/projects";
import { sceneCopy } from "@/data/ui";
import type { Origin, PanelId } from "@/scene/panels";

type Props = {
  open: PanelId | null;
  /** De dónde nace la ventana (el icono del dock o la pantalla pulsada) y adónde vuelve al minimizarse. */
  origin: Origin | null;
  onClose: () => void;
  /** La ventana cerrada ya no se ve (terminó de irse o de volar al dock): la escena puede volver a dibujar. */
  onExited: () => void;
  onMinimize: (id: PanelId) => void;
  /** Entra al escritorio del computador con la app que corresponde a esta ventana. */
  onEnter: (id: PanelId) => void;
};

const META: Record<PanelId, { title: string; icon: LucideIcon }> = {
  monitor: { title: sceneCopy.monitorTitle, icon: Monitor },
  laptop: { title: sceneCopy.laptopTitle, icon: Laptop },
  tablet: { title: sceneCopy.tabletTitle, icon: Tablet },
  contact: { title: sceneCopy.contactTitle, icon: MessageSquareText },
};

/** Filas visibles por ventana: las cinco de siempre y, con la ventana agrandada, todas las que caben con sentido. */
const ROWS = 5;
const ROWS_MAX = 8;

function goTo(hash: string, close: () => void) {
  close();
  // Tras cerrar el diálogo se libera el scroll; entonces se navega a la sección.
  window.setTimeout(() => {
    location.hash = hash;
  }, 60);
}

function SeeMore({ hash, label, onClose, ghost }: { hash: string; label: string; onClose: () => void; ghost?: boolean }) {
  return (
    <a
      href={`#${hash}`}
      onClick={(e) => {
        e.preventDefault();
        goTo(hash, onClose);
      }}
      className={`btn ${ghost ? "btn-ghost" : "btn-primary"} !min-h-10 !px-4 !text-sm`}
    >
      {label} <ArrowRight className="size-4" aria-hidden="true" />
    </a>
  );
}

function ProjectsBody({ max }: { max: boolean }) {
  const count = Math.min(max ? ROWS_MAX : ROWS, projects.length);
  const rest = projects.length - count;
  return (
    <>
      <p className="scene-intro">{sceneCopy.projectsIntro}</p>
      <ul className="grid gap-3">
        {projects.slice(0, count).map((p) => (
          <li key={p.id} className="scene-row">
            <p className="scene-row-tag">{p.category}</p>
            <p className="scene-row-title">{p.title}</p>
            <p className="scene-row-text line-clamp-2">{p.summary}</p>
            <div className="scene-row-meta">
              <ul className="scene-chips" aria-label={p.title}>
                {p.stack.slice(0, 3).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <span className="scene-row-links">
                <a href={p.repoUrl} target="_blank" rel="noreferrer" aria-label={`${sceneCopy.repo}: ${p.title}`}>
                  {sceneCopy.repo} <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
                {p.demoUrl && (
                  <a href={p.demoUrl} target="_blank" rel="noreferrer" aria-label={`${sceneCopy.demo}: ${p.title}`}>
                    {sceneCopy.demo} <ArrowUpRight className="size-3" aria-hidden="true" />
                  </a>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {rest > 0 && <p className="scene-more">{sceneCopy.moreProjects(rest)}</p>}
    </>
  );
}

function WorkBody({ max }: { max: boolean }) {
  return (
    <>
      <p className="scene-intro">{sceneCopy.workIntro}</p>
      <ul className="grid gap-3">
        {principles.slice(0, max ? ROWS_MAX : ROWS).map((p) => (
          <li key={p.claim} className="scene-row">
            <p className="scene-row-tag">{p.area}</p>
            <p className="scene-row-title">{p.claim}</p>
            <p className="scene-row-text line-clamp-2">{p.detail}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

function AboutBody({ max }: { max: boolean }) {
  return (
    <>
      <p className="scene-intro">{sceneCopy.aboutIntro}</p>
      <p className="scene-row-tag">{profile.role}</p>
      <p className="scene-row-title !text-xl">{profile.name}</p>
      <p className="scene-row-text mt-2">{profile.bio[0]}</p>
      {max && profile.bio[1] && <p className="scene-row-text mt-2">{profile.bio[1]}</p>}
      <dl className="scene-facts mt-4">
        <div className="scene-fact">
          <dt>{sceneCopy.locationLabel}</dt>
          <dd>{profile.location}</dd>
        </div>
      </dl>
      <p className="scene-status">{profile.availability}</p>
    </>
  );
}

function ContactBody() {
  const links = useSocialLinks().filter((l) => l.id !== "cv");
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
    } catch {
      // Sin permiso para el portapapeles: se selecciona el correo para que se copie con Ctrl+C.
      const el = document.getElementById("scene-email");
      if (el) window.getSelection()?.selectAllChildren(el);
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <>
      <p className="scene-intro">{sceneCopy.contactIntro}</p>
      <dl className="scene-facts">
        <div className="scene-fact">
          <dt>{sceneCopy.emailLabel}</dt>
          <dd>
            <span id="scene-email" className="scene-mono">
              {profile.email}
            </span>
            <button type="button" className="scene-mini" onClick={copy}>
              {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {copied ? sceneCopy.copied : sceneCopy.copyEmail}
            </button>
          </dd>
        </div>
        <div className="scene-fact">
          <dt>{sceneCopy.locationLabel}</dt>
          <dd>{profile.location}</dd>
        </div>
      </dl>
      <ul className="scene-links">
        {links.map((l) => (
          <li key={l.id}>
            <a href={l.href} className="scene-link" data-social={l.id} aria-label={socialAria(l)} {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}>
              {l.icon("size-4")} {l.label}
            </a>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">
        {copied ? sceneCopy.copied : ""}
      </p>
    </>
  );
}

/** Memorizada: solo se vuelve a pintar cuando cambia su ventana o su origen (el hero le pasa funciones estables). */
export const ScenePanel = memo(function ScenePanel({ open, origin, onClose, onExited, onMinimize, onEnter }: Props) {
  const titleId = useId();
  // Con la ventana ya cerrándose (animación de salida) sigue enseñando su contenido: no salta a otra.
  const [last, setLast] = useState<PanelId>("monitor");
  const [max, setMax] = useState(false);
  if (open && open !== last) setLast(open);
  const id = open ?? last;
  const { title, icon: Icon } = META[id];

  useEffect(() => {
    if (open) setMax(false);
  }, [open]);

  // La ventana está centrada: el desplazamiento desde el centro al origen es lo que anima la entrada y la salida.
  const style = (
    origin
      ? { "--dx": `${Math.round(origin.x - window.innerWidth / 2)}px`, "--dy": `${Math.round(origin.y - window.innerHeight / 2)}px` }
      : undefined
  ) as CSSProperties | undefined;

  const gmail = useSocialLinks().find((l) => l.id === "gmail");

  return (
    <Dialog open={open !== null} onClose={onClose} onExited={onExited} labelledBy={titleId} variant="window" style={style}>
      <div className={`scene-window ${max ? "is-max" : ""}`}>
        <div className="scene-window-bar">
          <span className="scene-lights">
            <button type="button" className="scene-light" data-c="r" onClick={onClose} aria-label={sceneCopy.close}>
              <span aria-hidden="true">×</span>
            </button>
            <button type="button" className="scene-light" data-c="y" onClick={() => onMinimize(id)} aria-label={sceneCopy.minimize}>
              <span aria-hidden="true">−</span>
            </button>
            <button
              type="button"
              className="scene-light"
              data-c="g"
              onClick={() => setMax((m) => !m)}
              aria-pressed={max}
              aria-label={max ? sceneCopy.restore : sceneCopy.maximize}
            >
              <span aria-hidden="true">{max ? "↙" : "↗"}</span>
            </button>
          </span>
          <h2 id={titleId} className="scene-window-title">
            <Icon className="size-3.5" aria-hidden="true" /> {title}
          </h2>
          {/* En móvil el semáforo es pequeño para el dedo: la hoja lleva además una equis grande. */}
          <button type="button" className="scene-window-close" onClick={onClose} aria-label={sceneCopy.close}>
            ×
          </button>
        </div>
        <div className="scene-window-body">
          {id === "monitor" && <ProjectsBody max={max} />}
          {id === "laptop" && <WorkBody max={max} />}
          {id === "tablet" && <AboutBody max={max} />}
          {id === "contact" && <ContactBody />}
        </div>
        <div className="scene-window-foot">
          {id === "contact" ? (
            <>
              {gmail && (
                <a href={gmail.href} className="btn btn-primary !min-h-10 !px-4 !text-sm" aria-label={socialAria(gmail)} {...(gmail.external ? { target: "_blank", rel: "noreferrer" } : {})}>
                  {sceneCopy.writeGmail} <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
              )}
              <SeeMore hash="contacto" label={sceneCopy.goForm} onClose={onClose} ghost />
            </>
          ) : (
            <SeeMore hash={id === "monitor" ? "proyectos" : "sobre-mi"} label={id === "monitor" ? sceneCopy.seeAllProjects : sceneCopy.seeAbout} onClose={onClose} />
          )}
          <button type="button" onClick={() => onEnter(id)} className="btn btn-ghost !min-h-10 !px-4 !text-sm">
            <AppWindow className="size-4" aria-hidden="true" /> {sceneCopy.openDesktop}
          </button>
          {id === "tablet" && (
            <a href={profile.cv} download className="btn btn-ghost !min-h-10 !px-4 !text-sm">
              <Download className="size-4" aria-hidden="true" /> {sceneCopy.cvLabel}
            </a>
          )}
        </div>
      </div>
    </Dialog>
  );
});
