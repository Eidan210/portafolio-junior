/**
 * Stack técnico. Fuente: lista de tecnologías del portafolio original de Eidan
 * (`Portafolio Eidan/index.html`, sección "Stack técnico"), adaptada a este
 * portafolio: cada tecnología declara para qué se usa y su evidencia se cruza
 * con `projects.ts` (`match`), así no se duplica ni se desincroniza.
 *
 * Las cifras de GitHub salen de `github-stats.json`, que el CI actualiza con
 * su API en cada build (repos públicos y contribuciones del último año). Los 8 repos de sitios
 * HTML/CSS salen del snapshot `Portafolio v3/data/github.json` (2026-09-23).
 * Java tiene su evidencia en el taller `Cajero`, la cafetería con patrones y la
 * condición de carrera; Node.js, en CampusControl (`projects.ts`). React no está:
 * Eidan pidió quitarlo del stack (2026-12-28); sigue en la ficha de los proyectos que lo usan.
 */
import githubStats from "@/data/github-stats.json" with { type: "json" };
import { projects } from "@/data/projects";
import { pick } from "@/i18n/lang";
import { en } from "@/data/en/skills";
import type { Project, Tech, TechCategory } from "@/lib/types";

const es = {
  categories: [
    { id: "lenguajes", label: "Lenguajes & Frontend", tag: "Lenguaje" },
    { id: "datos", label: "Datos & APIs", tag: "Datos" },
    { id: "automatizacion", label: "Automatización & IA", tag: "IA" },
    { id: "workflow", label: "Workflow", tag: "Workflow" },
  ] as readonly { id: TechCategory; label: string; tag: string }[],

  techs: [
    {
      id: "python",
      name: "Python",
      icon: "python",
      category: "lenguajes",
      role: "Aplicaciones modulares de responsabilidad única",
      brand: "#4B8BBE",
      match: ["Python"],
      capacities: ["Estructuras de datos: listas y diccionarios", "Validación y errores con try / except"],
    },
    {
      id: "javascript",
      name: "JavaScript",
      icon: "javascript",
      category: "lenguajes",
      role: "Interactividad, DOM y consumo de APIs",
      brand: "#F0DB4F",
      match: ["JavaScript", "JavaScript ES6+", "React", "Node.js"],
      capacities: ["Módulos ES6+ y async/await", "Render dinámico del DOM sin frameworks"],
    },
    {
      id: "java",
      name: "Java",
      icon: "java",
      category: "lenguajes",
      role: "POO, patrones de diseño y concurrencia",
      brand: "#E8544A",
      match: ["Java"],
      capacities: [
        "Herencia y clases abstractas",
        "Patrones Decorator, Strategy y Observer",
        "Hilos con synchronized y AtomicInteger",
        "Excepciones con try-catch y colecciones con ArrayList",
      ],
    },
    {
      id: "html5",
      name: "HTML5",
      icon: "html5",
      category: "lenguajes",
      role: "Estructura semántica y accesible",
      brand: "#F06529",
      match: ["HTML5"],
      note: "+8 sitios HTML/CSS en GitHub",
    },
    {
      id: "css3",
      name: "CSS3",
      icon: "css3",
      category: "lenguajes",
      role: "Layout con Flexbox y Grid, y sistemas visuales",
      brand: "#4C93FF",
      match: ["CSS3"],
      note: "+8 sitios HTML/CSS en GitHub",
      capacities: ["Diseño responsive mobile-first", "Animaciones con transform y opacity"],
    },
    // Lo próximo por aprender: sin `match`, sin evidencia y sin contar como stack en uso.
    {
      id: "go",
      name: "Go",
      icon: "go",
      category: "lenguajes",
      status: "next",
      role: "Aún sin proyectos: es de lo próximo que voy a aprender",
      brand: "#00ADD8",
    },
    {
      id: "typescript",
      name: "TypeScript",
      icon: "typescript",
      category: "lenguajes",
      status: "next",
      role: "Aún sin proyectos propios: es de lo próximo que voy a aprender",
      brand: "#5B9BE6",
    },
    {
      id: "sql",
      name: "SQL",
      icon: "sql",
      category: "datos",
      role: "Consultas y modelado relacional",
      brand: "#E0AF68",
      match: ["PostgreSQL", "MySQL"],
    },
    {
      id: "postgresql",
      name: "PostgreSQL",
      icon: "postgresql",
      category: "datos",
      role: "Base de datos de mis APIs y de los registros de una tienda en n8n",
      brand: "#7FA9DB",
      match: ["PostgreSQL"],
    },
    {
      id: "mysql",
      name: "MySQL",
      icon: "mysql",
      category: "datos",
      role: "Inventarios y bibliotecas, desde JDBC y desde Spring Boot",
      brand: "#5B9BB8",
      match: ["MySQL"],
    },
    {
      id: "spring",
      name: "Spring Boot",
      icon: "spring",
      category: "datos",
      role: "APIs REST por capas, con transacciones y reglas de negocio",
      brand: "#6DB33F",
      match: ["Spring Boot"],
    },
    {
      id: "jpa",
      name: "JPA",
      icon: "jpa",
      category: "datos",
      role: "Entidades, relaciones y consultas propias con Spring Data",
      brand: "#B9A06A",
      match: ["JPA", "Spring Data JPA"],
    },
    {
      id: "nodejs",
      name: "Node.js",
      icon: "nodejs",
      category: "datos",
      role: "El servidor de CampusControl: reglas, validación y permisos por rol",
      brand: "#8CC84B",
      match: ["Node.js", "Express"],
      capacities: ["Validación de entrada con Zod", "Pruebas con node:test"],
    },
    {
      id: "api",
      name: "APIs REST",
      icon: "api",
      category: "datos",
      role: "APIs propias en Spring Boot y Node.js, y consumo con Fetch, con control de errores",
      brand: "#9ECE6A",
      match: ["APIs REST", "Express", "Spring Boot"],
      capacities: ["Validar el estado HTTP, no solo la petición"],
    },
    {
      id: "json",
      name: "JSON",
      icon: "json",
      category: "datos",
      role: "Persistencia local e intercambio de datos",
      brand: "#C3CAD9",
      match: ["JSON"],
    },
    {
      id: "n8n",
      name: "n8n",
      icon: "n8n",
      category: "automatizacion",
      role: "Orquestación de flujos multi-servicio",
      brand: "#EA4B71",
      match: ["n8n"],
      capacities: ["Sheets, Gmail y Telegram en un mismo flujo"],
    },
    {
      id: "gemini",
      name: "Google Gemini",
      icon: "gemini",
      category: "automatizacion",
      role: "IA que evalúa documentos dentro del flujo",
      brand: "#9B8AFB",
      match: ["Google Gemini"],
      capacities: ["Human-in-the-loop: la IA propone, la persona decide"],
    },
    {
      id: "claude",
      name: "Claude",
      icon: "claude",
      category: "automatizacion",
      role: "Asistente de IA para programar, depurar y documentar; yo reviso y decido",
      brand: "#D97757",
      note: "La IA propone, yo verifico",
    },
    {
      id: "git",
      name: "Git",
      icon: "git",
      category: "workflow",
      role: "Ramas, commits atómicos e historial limpio",
      brand: "#F05033",
      note: "Conventional Commits",
    },
    {
      id: "github",
      name: "GitHub",
      icon: "github",
      category: "workflow",
      role: "Publicación y revisión",
      brand: "#E4E7EE",
      note: `${githubStats.repos} repos públicos · ${githubStats.contributions} contribuciones`,
    },
    {
      id: "vscode",
      name: "VS Code",
      icon: "vscode",
      category: "workflow",
      role: "Entorno de desarrollo diario",
      brand: "#3B9EEA",
      note: "Herramienta de cada día",
    },
    {
      id: "intellij",
      name: "IntelliJ IDEA",
      icon: "intellij",
      category: "workflow",
      role: "IDE de mis proyectos en Java: ejecución y depuración con Maven y Gradle",
      brand: "#FE315D",
      note: "Mi IDE para Java",
    },
  ] as readonly Tech[],

  /** Capacidades transversales (antes repartidas en tarjetas sueltas del portafolio original). */
  capacities: [
    "Manipulación del DOM",
    "Diseño responsive mobile-first",
    "Estructuras de datos",
    "Validación y manejo de errores",
    "Algoritmia",
    "Arquitectura modular",
    "Patrones de diseño",
  ] as readonly string[],

  /** En consolidación: se declara aparte para no venderlo como dominio. */
  learning: ["Bases de datos relacionales", "Testing automatizado", "Inglés C1"] as readonly string[],
};

/** Forma común del stack: la versión inglesa debe tener exactamente las mismas claves. */
export type SkillsCopy = typeof es;

export const { categories, techs, capacities, learning } = pick({ es, en });

/** Tecnologías en uso (las que están «próximas a aprender» no cuentan como stack). */
export const techsInUse = techs.filter((t) => t.status !== "next");
/** Las que quedan por aprender, aparte del stack en uso. */
export const techsNext = techs.filter((t) => t.status === "next");

/** Proyectos destacados donde se usó la tecnología: es su evidencia. */
export function projectsFor(tech: Tech): Project[] {
  const keys = new Set((tech.match ?? []).map((m) => m.toLowerCase()));
  return projects.filter((p) => p.stack.some((s) => keys.has(s.toLowerCase())));
}
