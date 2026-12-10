/**
 * Ficha de un proyecto (la ventana que abre la carpeta Proyectos): captura o sesión de consola, resumen, cifras,
 * tecnologías, mi parte (si fue de equipo), enlaces al repositorio y a la demo, y el caso de estudio completo. Los datos
 * son los de `projects.ts`; «Verlo en la Terminal» ejecuta `cat` sobre su README en la Terminal del escritorio.
 */
import { ArrowUpRight, SquareTerminal } from "lucide-react";
import { Fragment } from "react";
import { GitHubIcon } from "@/components/icons";
import { sheetCopy, termCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import { projectById } from "@/data/projects";
import { projectsCopy } from "@/data/ui";
import type { OsApi } from "../types";

export function Sheet({ id, api }: { id: string | undefined; api: OsApi }) {
  const p = id ? projectById(id) : undefined;
  if (!p) return <p className="os-empty">{sheetCopy.noProject}</p>;
  const c = p.caseStudy;

  return (
    <article className="os-sheet">
      {p.image ? (
        <img className="os-sheet-shot" src={p.image} alt={projectsCopy.screenshotAlt(p.title)} decoding="async" />
      ) : p.terminal ? (
        <figure className="os-sheet-session">
          <figcaption>{sheetCopy.session}</figcaption>
          <pre>
            {p.terminal.lines.map((l, i) => (
              <Fragment key={i}>
                {l.out}
                {l.input !== undefined && <span className="os-t-cmd">{l.input}</span>}
                {"\n"}
              </Fragment>
            ))}
          </pre>
        </figure>
      ) : null}

      <div className="os-sheet-body">
        <p className="os-kicker">{p.category}</p>
        <h2 className="os-sheet-title">{p.title}</h2>
        <p className="os-mono os-dim">
          {profile.githubUser}/{p.repo}
        </p>
        <p className="os-sheet-summary">{p.summary}</p>
        {p.role && (
          <p className="os-callout">
            <strong>{sheetCopy.role}:</strong> {p.role}
          </p>
        )}

        <dl className="os-metrics" aria-label={sheetCopy.metrics}>
          {p.metrics.map((m) => (
            <div key={m.label}>
              <dd>{m.value}</dd>
              <dt>{m.label}</dt>
            </div>
          ))}
        </dl>

        <h3 className="os-h3">{sheetCopy.stack}</h3>
        <ul className="os-chips" aria-label={sheetCopy.stack}>
          {p.stack.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>

        <div className="os-actions">
          <a className="os-btn" data-kind="primary" href={p.repoUrl} target="_blank" rel="noreferrer" aria-label={projectsCopy.repoAria(p.title)}>
            <GitHubIcon className="os-btn-icon" /> {sheetCopy.repo} <ArrowUpRight className="os-btn-icon" aria-hidden="true" />
          </a>
          {p.demoUrl && (
            <a className="os-btn" href={p.demoUrl} target="_blank" rel="noreferrer" aria-label={projectsCopy.demoAria(p.title)}>
              {sheetCopy.demo} <ArrowUpRight className="os-btn-icon" aria-hidden="true" />
            </a>
          )}
          <button type="button" className="os-btn" onClick={() => api.runInTerminal(`cat ${termCopy.files.projects}/${p.id}/${termCopy.files.projectReadme}`)}>
            <SquareTerminal className="os-btn-icon" aria-hidden="true" /> {sheetCopy.terminalHint}
          </button>
        </div>

        {c && (
          <section className="os-case" aria-label={sheetCopy.caseStudy}>
            <h3 className="os-h3">{sheetCopy.caseStudy}</h3>
            <h4>{sheetCopy.problem}</h4>
            <p>{c.problem}</p>
            <h4>{sheetCopy.solution}</h4>
            <p>{c.solution}</p>
            <h4>{sheetCopy.decisions}</h4>
            <ul>
              {c.decisions.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <h4>{sheetCopy.results}</h4>
            <ul>
              {c.results.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <h4>{sheetCopy.learnings}</h4>
            <ul>
              {c.learnings.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
