/**
 * Búsqueda del escritorio (Ctrl K, el icono de la lupa o «Buscar…» del menú de ayuda): encuentra aplicaciones, proyectos
 * y acciones (descargar el CV, escribirme, abrir GitHub o LinkedIn, cambiar de apariencia). Es un combobox con lista:
 * flechas para moverse, Intro para elegir, Esc para cerrar (solo la búsqueda, no el escritorio).
 */
import { Download, Mail, MoonStar, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { GitHubIcon, LinkedInIcon } from "@/components/icons";
import { osApps, osCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import { projects } from "@/data/projects";
import { AppIcon } from "./icons";
import { norm } from "./hooks";
import type { OsApi } from "./types.ts";
import { DOCK_APPS } from "./types.ts";

type Group = "apps" | "projects" | "actions";
type Result = { id: string; group: Group; label: string; hint?: string; icon: ReactNode; keywords: string; run: () => void };

const GROUPS: readonly { id: Group; label: string }[] = [
  { id: "apps", label: osCopy.spotlightApps },
  { id: "projects", label: osCopy.spotlightProjects },
  { id: "actions", label: osCopy.spotlightActions },
];

/** Cuántos resultados por grupo se enseñan sin escribir nada. */
const IDLE = 5;

function download() {
  const a = document.createElement("a");
  a.href = profile.cv;
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function Spotlight({ api, onClose }: { api: OsApi; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const all = useMemo<Result[]>(() => {
    const out: Result[] = [];
    for (const app of DOCK_APPS) {
      out.push({ id: `app-${app}`, group: "apps", label: osApps[app], icon: <AppIcon app={app} />, keywords: app, run: () => api.open(app) });
    }
    for (const p of projects) {
      out.push({
        id: `project-${p.id}`,
        group: "projects",
        label: p.title,
        hint: p.category,
        icon: <AppIcon app="ficha" />,
        keywords: `${p.repo} ${p.stack.join(" ")} ${p.summary}`,
        run: () => api.open("ficha", p.id),
      });
    }
    const action = (id: string, label: string, icon: ReactNode, run: () => void, keywords = ""): void => {
      out.push({ id: `action-${id}`, group: "actions", label, icon: <span className="os-spot-glyph">{icon}</span>, keywords, run });
    };
    action("cv", osCopy.actionCv, <Download aria-hidden="true" />, download, "pdf curriculum resume cv");
    action("mail", osCopy.actionMail, <Mail aria-hidden="true" />, () => api.open("correo"), "correo email gmail contacto");
    action("github", osCopy.actionGithub, <GitHubIcon className="os-spot-brand" />, () => window.open(profile.github, "_blank", "noreferrer"), "repos codigo");
    if (profile.linkedin) {
      action("linkedin", osCopy.actionLinkedin, <LinkedInIcon className="os-spot-brand" />, () => window.open(profile.linkedin, "_blank", "noreferrer"), "perfil profesional");
    }
    action("theme", osCopy.actionTheme, <MoonStar aria-hidden="true" />, () => api.setNight(!api.night), "tema oscuro claro noche dia dark light");
    return out;
  }, [api]);

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (!q) {
      return GROUPS.flatMap((g) => all.filter((r) => r.group === g.id).slice(0, IDLE));
    }
    return all.filter((r) => norm(`${r.label} ${r.hint ?? ""} ${r.keywords}`).includes(q));
  }, [all, query]);

  const safe = Math.min(index, Math.max(0, results.length - 1));
  const choose = (r: Result | undefined) => {
    if (!r) return;
    onClose();
    r.run();
  };

  useEffect(() => {
    document.getElementById(`${listId}-${safe}`)?.scrollIntoView({ block: "nearest" });
  }, [safe, listId]);

  return (
    <div className="os-spot-layer" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="os-spot"
        role="dialog"
        aria-label={osCopy.spotlightAria}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setIndex(results.length ? (safe + 1) % results.length : 0);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setIndex(results.length ? (safe - 1 + results.length) % results.length : 0);
          } else if (e.key === "Enter") {
            e.preventDefault();
            choose(results[safe]);
          }
        }}
      >
        <label className="os-spot-field">
          <Search aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results.length ? `${listId}-${safe}` : undefined}
            aria-autocomplete="list"
            aria-label={osCopy.spotlightAria}
            placeholder={osCopy.spotlightPlaceholder}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </label>

        <div className="os-spot-results" id={listId} role="listbox" aria-label={osCopy.spotlightAria}>
          {results.length === 0 && <p className="os-spot-empty">{osCopy.spotlightEmpty}</p>}
          {GROUPS.map((g) => {
            const rows = results.filter((r) => r.group === g.id);
            if (!rows.length) return null;
            return (
              <div key={g.id} role="presentation">
                <p className="os-spot-group" role="presentation">
                  {g.label}
                </p>
                {rows.map((r) => {
                  const i = results.indexOf(r);
                  return (
                    <div key={r.id} id={`${listId}-${i}`} role="option" aria-selected={i === safe} className="os-spot-row" data-on={i === safe ? "" : undefined} onPointerMove={() => setIndex(i)} onClick={() => choose(r)}>
                      <span className="os-spot-icon">{r.icon}</span>
                      <span className="os-spot-label">{r.label}</span>
                      {r.hint && <span className="os-spot-hint">{r.hint}</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className="os-spot-foot">{osCopy.spotlightHint}</p>
      </div>
    </div>
  );
}
