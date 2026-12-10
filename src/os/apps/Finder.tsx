/**
 * Proyectos (el Finder del escritorio): la carpeta de proyectos con una barra lateral de favoritos, un buscador y una
 * cuadrícula de miniaturas. Un clic selecciona, el doble clic (o Intro, o un toque) abre la ficha del proyecto en otra
 * ventana. Todo sale de `projects.ts`: nada de lo que se ve aquí está escrito a mano.
 */
import { BookOpen, FolderOpen, Globe, Search, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { finderCopy, termCopy } from "@/data/os-copy";
import { projects } from "@/data/projects";
import type { Project } from "@/lib/types";
import { norm, useActivate } from "../hooks";
import { FolderGlyph } from "../icons";
import type { OsApi } from "../types";

type FilterId = "all" | "demo" | "team" | "cases";

const FILTERS: readonly { id: FilterId; label: string; Icon: LucideIcon; test: (p: Project) => boolean }[] = [
  { id: "all", label: finderCopy.all, Icon: FolderOpen, test: () => true },
  { id: "demo", label: finderCopy.demo, Icon: Globe, test: (p) => Boolean(p.demoUrl) },
  { id: "team", label: finderCopy.team, Icon: Users, test: (p) => Boolean(p.role) },
  { id: "cases", label: finderCopy.cases, Icon: BookOpen, test: (p) => Boolean(p.caseStudy) },
];

function Tile({ p, selected, onSelect, onOpen }: { p: Project; selected: boolean; onSelect: () => void; onOpen: () => void }) {
  const act = useActivate(onSelect, onOpen);
  return (
    <li>
      <button type="button" className="os-tile" aria-pressed={selected} {...act}>
        <span className="os-tile-thumb">
          {p.image ? <img src={p.image} alt="" loading="lazy" decoding="async" draggable={false} /> : <FolderGlyph />}
        </span>
        <span className="os-tile-name">{p.title}</span>
        <span className="os-tile-cat">{p.category}</span>
      </button>
    </li>
  );
}

export function Finder({ api }: { api: OsApi }) {
  const [filter, setFilter] = useState<FilterId>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const searchId = useId();

  const list = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)?.test ?? (() => true);
    const q = norm(query.trim());
    return projects.filter((p) => test(p) && (!q || norm(`${p.title} ${p.category} ${p.repo} ${p.summary} ${p.stack.join(" ")}`).includes(q)));
  }, [filter, query]);

  const open = (id: string) => api.open("ficha", id);
  const current = list.find((p) => p.id === selected);

  return (
    <div className="os-finder">
      <nav className="os-side" aria-label={finderCopy.sidebarTitle}>
        <p className="os-side-title">{finderCopy.sidebarTitle}</p>
        <ul>
          {FILTERS.map(({ id, label, Icon }) => (
            <li key={id}>
              <button type="button" className="os-side-item" aria-current={filter === id ? "true" : undefined} onClick={() => setFilter(id)}>
                <Icon aria-hidden="true" /> {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="os-main">
        <div className="os-toolbar">
          <p className="os-path">{finderCopy.path}</p>
          <label className="os-search" htmlFor={searchId}>
            <Search aria-hidden="true" />
            <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={finderCopy.search} aria-label={finderCopy.search} autoComplete="off" spellCheck={false} />
          </label>
        </div>

        {list.length ? (
          <ul className="os-grid" aria-label={finderCopy.gridAria}>
            {list.map((p) => (
              <Tile key={p.id} p={p} selected={selected === p.id} onSelect={() => setSelected(p.id)} onOpen={() => open(p.id)} />
            ))}
          </ul>
        ) : (
          <p className="os-empty">{finderCopy.empty}</p>
        )}

        <div className="os-statusbar">
          <span>{finderCopy.count(list.length)}</span>
          {current ? (
            <span className="os-status-actions">
              <button type="button" onClick={() => open(current.id)}>
                {finderCopy.open}
              </button>
              <button type="button" onClick={() => api.runInTerminal(`cat ${termCopy.files.projects}/${current.id}/${termCopy.files.projectReadme}`)}>
                {finderCopy.openTerminal}
              </button>
            </span>
          ) : (
            <span className="os-status-hint">{api.narrow ? finderCopy.hint : finderCopy.hintDesktop}</span>
          )}
        </div>
      </div>
    </div>
  );
}
