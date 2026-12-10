/**
 * Une los datos del portafolio (perfil, proyectos, stack, cifras de GitHub) con el motor de la terminal. Todo sale de
 * los módulos de `@/data`: la terminal no sabe nada que el resto del sitio no diga.
 */
import githubStats from "@/data/github-stats.json" with { type: "json" };
import { osApps, termCopy } from "@/data/os-copy";
import { principles, profile } from "@/data/profile";
import { projects } from "@/data/projects";
import { categories, learning, techsInUse, techsNext } from "@/data/skills";
import { formatFull } from "./hooks";
import type { TermContext } from "./terminal.ts";

export const githubNumbers = githubStats;

export function buildTermContext(opts: { mode: () => "light" | "dark"; startedAt: number; cols?: () => number }): TermContext {
  return {
    copy: termCopy,
    appNames: osApps,
    profile: {
      name: profile.name,
      role: profile.role,
      location: profile.location,
      availability: profile.availability,
      email: profile.email,
      github: profile.github,
      linkedin: profile.linkedin,
      bio: profile.bio,
    },
    projects: projects.map((p) => ({
      id: p.id,
      title: p.title,
      repo: p.repo,
      category: p.category,
      summary: p.summary,
      stack: p.stack,
      metrics: p.metrics,
      repoUrl: p.repoUrl,
      ...(p.demoUrl ? { demoUrl: p.demoUrl } : {}),
      ...(p.role ? { role: p.role } : {}),
      ...(p.caseStudy ? { caseStudy: p.caseStudy } : {}),
    })),
    skills: {
      categories: categories.map((c) => ({ id: c.id, label: c.label, techs: techsInUse.filter((t) => t.category === c.id).map((t) => t.name) })),
      learning,
      next: techsNext.map((t) => t.name),
      languages: techsInUse.filter((t) => t.category === "lenguajes").map((t) => t.name),
    },
    principles,
    stats: { repos: githubStats.repos, contributions: githubStats.contributions, updatedAt: githubStats.updatedAt },
    now: () => new Date(),
    startedAt: opts.startedAt,
    mode: opts.mode,
    formatDate: formatFull,
    ...(opts.cols ? { cols: opts.cols } : {}),
  };
}
