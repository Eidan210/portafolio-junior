/**
 * Lo que muestra el sitio, tomado de `src/data` (el único lugar donde se edita el contenido). El sitio está en español:
 * `data-idioma` en index.html fija el idioma de `pick`. `iconos.json` son los trazos de `TechIcon.tsx`.
 */
import { principles, profile, profileCode, timeline } from "@/data/profile";
import { projects } from "@/data/projects";
import { capacities, categories, learning, projectsFor, techs } from "@/data/skills";
import iconos from "./iconos.json";

export const datos = {
  profile,
  principles,
  timeline,
  ficha: profileCode,
  projects: projects.map((p) => ({ ...p, image: p.image?.split("/").pop() })),
  skills: { techs, categories, capacities, learning },
};

export const extra = {
  iconos,
  term: Object.fromEntries(projects.filter((p) => p.terminal).map((p) => [p.id, p.terminal])),
  usos: Object.fromEntries(techs.map((t) => [t.id, projectsFor(t).map((p) => p.id)])),
  cap: Object.fromEntries(techs.filter((t) => t.capacities).map((t) => [t.id, t.capacities])),
};
