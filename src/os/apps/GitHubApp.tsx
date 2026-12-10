/**
 * GitHub: el perfil de Eidan con las dos cifras que el CI actualiza en cada build (repositorios públicos y
 * contribuciones del último año, de `github-stats.json`) y la lista de los repositorios destacados, que salen de los
 * proyectos. No dibuja gráficos de actividad: no hay datos por día y no se inventan.
 */
import { ArrowUpRight, Users } from "lucide-react";
import { GitHubIcon } from "@/components/icons";
import { ghCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import { projects } from "@/data/projects";
import { formatIsoDay } from "../hooks";
import { githubNumbers } from "../data";

export function GitHubApp() {
  return (
    <div className="os-gh">
      <header className="os-gh-head">
        <span className="os-gh-avatar" aria-hidden="true">
          <GitHubIcon className="os-gh-mark" />
        </span>
        <div>
          <h2 className="os-gh-name">{profile.githubUser}</h2>
          <p className="os-dim">{ghCopy.handle}</p>
        </div>
        <a className="os-btn" href={profile.github} target="_blank" rel="noreferrer">
          {ghCopy.viewProfile} <ArrowUpRight className="os-btn-icon" aria-hidden="true" />
        </a>
      </header>

      <dl className="os-gh-stats">
        <div>
          <dd>{githubNumbers.repos}</dd>
          <dt>{ghCopy.repos}</dt>
        </div>
        <div>
          <dd>{githubNumbers.contributions}</dd>
          <dt>{ghCopy.contributions}</dt>
        </div>
      </dl>
      <p className="os-dim os-gh-updated">{ghCopy.updated(formatIsoDay(githubNumbers.updatedAt))}</p>

      <h3 className="os-h3">{ghCopy.featured}</h3>
      <ul className="os-gh-repos">
        {projects.map((p) => (
          <li key={p.id}>
            <a href={p.repoUrl} target="_blank" rel="noreferrer" aria-label={ghCopy.openRepo(p.title)}>
              <span className="os-gh-repo">
                {profile.githubUser}/<strong>{p.repo}</strong>
              </span>
              <span className="os-gh-meta">
                <span>{p.category}</span>
                {p.role && (
                  <span className="os-gh-team">
                    <Users aria-hidden="true" /> {ghCopy.team}
                  </span>
                )}
              </span>
              <ArrowUpRight className="os-gh-go" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
