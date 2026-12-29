import type { LiveKind } from "@/live/types";

/**
 * Contratos de datos. `src/data/` los implementa; los componentes solo
 * consumen estos tipos, nunca literales de contenido.
 */

export type Metric = { value: string; label: string };

export type Project = {
  /** Clave estable (slug) usada por Buddy y por el selector de proyectos. */
  id: string;
  title: string;
  /** Nombre real del repositorio en GitHub. */
  repo: string;
  summary: string;
  stack: readonly string[];
  metrics: readonly Metric[];
  repoUrl: string;
  /** Demo desplegada, o la app del repo servida en `public/demos/` (ver `tools/demos/sync.sh`); si falta, la tarjeta no muestra ese CTA. */
  demoUrl?: string;
  /** Captura en /public/proyectos: de los `docs/` del repo o de la app real corriendo en local. */
  image?: string;
  /** Sesión real de consola para proyectos sin captura; sin ninguna de las dos, vista previa generativa. */
  terminal?: TerminalSession;
  /** Terminal en vivo: el programa del repo corre en el navegador (ver `src/live/programs.ts`). */
  live?: LiveKind;
  /** Etiqueta corta del badge. */
  category: string;
  /** Solo en proyectos de equipo: la parte que hizo Eidan, en una línea. Sin ella la tarjeta no muestra el rol. */
  role?: string;
  /** Lo que Buddy cuenta al pulsar "¿Qué dice Buddy?". */
  buddy: ProjectBreakdown;
  /** Caso de estudio verificable contra el README del repo; sin él, la tarjeta no ofrece ese botón. */
  caseStudy?: CaseStudy;
};

/** Problema → solución → decisiones → resultados → aprendizajes, en primera persona y sin cifras inventadas. */
export type CaseStudy = {
  problem: string;
  solution: string;
  decisions: readonly string[];
  results: readonly string[];
  learnings: readonly string[];
};

/** Una línea de consola: la salida del programa y, si la hay, lo que teclea el usuario tras ella. */
export type TerminalLine = { out: string; input?: string };

/** Sesión grabada ejecutando el programa real, línea a línea. */
export type TerminalSession = { title: string; lines: readonly TerminalLine[] };

export type ProjectBreakdown = {
  challenge: string;
  architecture: string;
  takeaway: string;
};

export type TechIconId =
  | "python"
  | "javascript"
  | "react"
  | "java"
  | "html5"
  | "css3"
  | "sql"
  | "postgresql"
  | "nodejs"
  | "api"
  | "json"
  | "n8n"
  | "gemini"
  | "git"
  | "github"
  | "vscode"
  | "intellij"
  | "claude"
  | "go"
  | "typescript"
  | "spring"
  | "mysql"
  | "jpa";

export type TechCategory = "lenguajes" | "datos" | "automatizacion" | "workflow";

export type Tech = {
  id: string;
  name: string;
  icon: TechIconId;
  category: TechCategory;
  /** Para qué la uso, en una línea. */
  role: string;
  /** Color de marca: logo y brillo al pasar el cursor. Ajustado para fondo oscuro. */
  brand: string;
  /** Nombres en `Project.stack` que cuentan como uso real (evidencia). */
  match?: readonly string[];
  /** Evidencia fuera de los proyectos destacados, o su ausencia dicha con honestidad. */
  note?: string;
  /** Capacidades concretas que acompañan a la tecnología. */
  capacities?: readonly string[];
  /** `next`: todavía sin proyectos, es de lo próximo por aprender. No cuenta como stack en uso ni tiene evidencia. */
  status?: "next";
};

export type Principle = { area: string; claim: string; detail: string };

export type Milestone = { period: string; title: string; org: string; detail: string };

export type SectionId = "inicio" | "sobre-mi" | "stack" | "proyectos" | "contacto";

/** Estados de ánimo de Buddy. Cada uno se mapea a una secuencia de fotogramas de Clawd. */
export type BuddyMood =
  | "idle"
  | "wave"
  | "talk"
  | "think"
  | "happy"
  | "surprised"
  | "sleep"
  | "coding"
  | "love"
  | "cool"
  | "dizzy"
  | "sad"
  /** Colgado con los brazos arriba (paracaídas). */
  | "hang";

/** Una propiedad de la ficha `const eidan = {…}` del hero. */
export type CodeEntry = {
  key: string;
  /** Versión legible para lectores de pantalla (el código es decorativo). */
  label: string;
  value: string | number | boolean;
  comment?: string;
  /** Punto verde latiendo junto al valor: algo que está "en vivo". */
  live?: boolean;
};

export type FaqEntry = { q: string; a: string };
