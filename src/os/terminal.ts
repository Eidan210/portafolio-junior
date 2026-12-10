/**
 * Motor de la terminal del escritorio: solo lógica (sin DOM ni React) para poder probarla con `node --test`. Recibe los
 * datos de Eidan y los textos ya elegidos por idioma en un contexto, y devuelve líneas «de datos» (segmentos con un tono
 * y, si toca, un enlace o una orden) más los efectos que la interfaz debe ejecutar (abrir una app, descargar el CV,
 * cambiar la apariencia, cerrar). La interfaz (`Terminal.tsx`) solo pinta y ejecuta.
 *
 * La carpeta personal es un sistema de archivos virtual construido con los mismos datos del portafolio: no hay nada
 * que no esté ya en el sitio, y todo lo que se lee con `cat` se puede verificar en su sección.
 */
import type { OsCopy } from "../data/os-copy.ts";
import type { AppId } from "./wm.ts";

export type TermCopy = OsCopy["termCopy"];

export type Tone = "dim" | "err" | "ok" | "key" | "acc" | "cmd" | "link" | "b" | "art";
/** Un trozo de línea: `href` lo vuelve un enlace y `run` una orden que se ejecuta al pulsarlo. */
export type Seg = { s: string; t?: Tone; href?: string; run?: string };
export type Line = readonly Seg[];

export type Effect =
  | { type: "open"; app: AppId; arg?: string }
  | { type: "download" }
  | { type: "link"; href: string }
  | { type: "theme"; mode: "light" | "dark" | "toggle" }
  | { type: "exit" };

export type Result = {
  lines: readonly Line[];
  effects: readonly Effect[];
  /** Vaciar la pantalla antes de pintar `lines`. */
  clear?: boolean;
  /** Nueva carpeta actual (solo `cd`). */
  cwd?: readonly string[];
};

export type TermProject = {
  id: string;
  title: string;
  /** Nombre del repositorio en GitHub (también vale para `open`). */
  repo?: string;
  category: string;
  summary: string;
  stack: readonly string[];
  metrics: readonly { value: string; label: string }[];
  repoUrl: string;
  demoUrl?: string;
  role?: string;
  caseStudy?: {
    problem: string;
    solution: string;
    decisions: readonly string[];
    results: readonly string[];
    learnings: readonly string[];
  };
};

export type TermContext = {
  copy: TermCopy;
  /** Nombres que reconoce `open` para cada app (id → rótulos en este idioma). */
  appNames: Readonly<Record<string, string>>;
  profile: {
    name: string;
    role: string;
    location: string;
    availability: string;
    email: string;
    github: string;
    /** Vacío = no hay LinkedIn: no se muestra ni se ofrece. */
    linkedin: string;
    bio: readonly string[];
  };
  projects: readonly TermProject[];
  skills: {
    categories: readonly { id: string; label: string; techs: readonly string[] }[];
    learning: readonly string[];
    next: readonly string[];
    languages: readonly string[];
  };
  principles: readonly { area: string; claim: string; detail: string }[];
  stats: { repos: number; contributions: number; updatedAt: string };
  now: () => Date;
  /** Marca de tiempo (ms) de la entrada al escritorio, para `uptime` y `neofetch`. */
  startedAt: number;
  mode: () => "light" | "dark";
  formatDate: (d: Date) => string;
  /** Columnas visibles ahora mismo: la salida se adapta (tablas en pantallas anchas, listas en las estrechas). 80 por defecto. */
  cols?: () => number;
};

/* ---------- líneas ---------- */

const seg = (s: string, t?: Tone, extra?: { href?: string; run?: string }): Seg => ({ s, ...(t ? { t } : {}), ...extra });
const line = (...segs: Seg[]): Line => segs;
const text = (s: string, t?: Tone): Line => [seg(s, t)];
const BLANK: Line = [seg("")];
const pad = (s: string, n: number) => (s.length >= n ? s : s + " ".repeat(n - s.length));
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, Math.max(0, n - 1))}…`);
const lineWidth = (l: Line) => l.reduce((n, g) => n + g.s.length, 0);

/** Recorta una línea a `n` caracteres (con «…»), conservando el color y el enlace de cada trozo. */
function clipLine(l: Line, n: number): Line {
  if (lineWidth(l) <= n) return l;
  const out: Seg[] = [];
  let left = n - 1;
  for (const g of l) {
    if (left <= 0) break;
    out.push(g.s.length <= left ? g : { ...g, s: g.s.slice(0, left) });
    left -= g.s.length;
  }
  return [...out, seg("…", "dim")];
}

/** Elige tantos elementos como quepan en `n` caracteres, separados por «, ». Siempre devuelve al menos el primero. */
function fitList(items: readonly string[], n: number): string {
  let out = "";
  for (const it of items) {
    const next = out ? `${out}, ${it}` : it;
    if (next.length > n && out) break;
    out = next;
  }
  return out;
}

/* ---------- sistema de archivos virtual ---------- */

type FileNode = { kind: "file"; lines: () => readonly Line[]; pdf?: true };
type DirNode = { kind: "dir"; children: Map<string, Node>; project?: string };
type Node = FileNode | DirNode;

const dir = (entries: [string, Node][] = [], project?: string): DirNode => ({ kind: "dir", children: new Map(entries), ...(project ? { project } : {}) });
const file = (lines: () => readonly Line[], pdf?: true): FileNode => ({ kind: "file", lines, ...(pdf ? { pdf } : {}) });

const paragraphs = (parts: readonly string[]): Line[] => parts.flatMap((p, i) => (i === 0 ? [text(p)] : [BLANK, text(p)]));

function buildFs(ctx: TermContext): DirNode {
  const { copy, profile } = ctx;
  const f = copy.files;
  const projects = dir();
  for (const p of ctx.projects) {
    const entries: [string, Node][] = [
      [
        f.projectReadme,
        file(() => [
          line(seg(p.title, "b"), seg(`  ${p.category}`, "dim")),
          BLANK,
          text(p.summary),
          ...(p.role ? [BLANK, line(seg(`${copy.projectLabels.role}: `, "key"), seg(p.role))] : []),
          BLANK,
          ...p.metrics.map((m) => line(seg(pad(m.value, 6), "acc"), seg(m.label, "dim"))),
        ]),
      ],
      [f.projectStack, file(() => p.stack.map((s) => text(s)))],
      [
        f.projectLinks,
        file(() => [
          line(seg(pad(copy.projectLabels.repo, 12), "key"), seg(p.repoUrl, "link", { href: p.repoUrl })),
          ...(p.demoUrl ? [line(seg(pad(copy.projectLabels.demo, 12), "key"), seg(p.demoUrl, "link", { href: p.demoUrl }))] : []),
        ]),
      ],
    ];
    const c = p.caseStudy;
    if (c) {
      const l = copy.caseLabels;
      entries.push([
        f.projectCase,
        file(() => [
          line(seg(`# ${p.title}`, "b")),
          BLANK,
          line(seg(l.problem, "acc")),
          text(c.problem),
          BLANK,
          line(seg(l.solution, "acc")),
          text(c.solution),
          BLANK,
          line(seg(l.decisions, "acc")),
          ...c.decisions.map((d) => text(`- ${d}`)),
          BLANK,
          line(seg(l.results, "acc")),
          ...c.results.map((d) => text(`- ${d}`)),
          BLANK,
          line(seg(l.learnings, "acc")),
          ...c.learnings.map((d) => text(`- ${d}`)),
        ]),
      ]);
    }
    projects.children.set(p.id, dir(entries, p.id));
  }
  const stack = dir(
    ctx.skills.categories.map((c): [string, Node] => [`${c.id}.txt`, file(() => [line(seg(c.label, "b")), BLANK, ...c.techs.map((t) => text(t))])]),
  );
  return dir([
    [f.readme, file(() => copy.readmeBody.map((l) => text(l)))],
    [
      f.about,
      file(() => [
        line(seg(profile.name, "b")),
        line(seg(profile.role, "dim")),
        BLANK,
        ...paragraphs(profile.bio),
      ]),
    ],
    [
      f.contact,
      file(() => [
        line(seg(pad(copy.contactLabels.mail, 12), "key"), seg(profile.email, "link", { href: `mailto:${profile.email}` })),
        line(seg(pad(copy.contactLabels.github, 12), "key"), seg(profile.github, "link", { href: profile.github })),
        ...(profile.linkedin ? [line(seg(pad(copy.contactLabels.linkedin, 12), "key"), seg(profile.linkedin, "link", { href: profile.linkedin }))] : []),
        line(seg(pad(copy.contactLabels.place, 12), "key"), seg(profile.location)),
      ]),
    ],
    [
      f.principles,
      file(() => ctx.principles.flatMap((p, i) => [...(i ? [BLANK] : []), line(seg(`## ${p.claim}`, "b"), seg(`  ${p.area}`, "dim")), text(p.detail)])),
    ],
    [f.cv, file(() => [text(copy.pdfNote, "dim")], true)],
    [f.projects, projects],
    [f.stack, stack],
  ]);
}

/** Ruta pedida por el visitante → segmentos limpios desde la carpeta personal (`~`, `/`, `.` y `..` incluidos). */
export function resolvePath(cwd: readonly string[], input: string): string[] | null {
  let parts: string[];
  let raw = input.trim();
  if (raw === "") return [...cwd];
  if (raw === "~") return [];
  if (raw.startsWith("~/")) raw = raw.slice(2);
  else if (raw.startsWith("/home/eidan")) raw = raw.slice("/home/eidan".length);
  if (raw.startsWith("/") || input.startsWith("~")) parts = [];
  else parts = [...cwd];
  for (const piece of raw.split("/")) {
    if (piece === "" || piece === ".") continue;
    if (piece === "..") {
      parts.pop();
      continue;
    }
    parts.push(piece);
  }
  return parts;
}

const nodeAt = (root: DirNode, path: readonly string[]): Node | null => {
  let cur: Node = root;
  for (const p of path) {
    if (cur.kind !== "dir") return null;
    const next: Node | undefined = cur.children.get(p) ?? [...cur.children].find(([k]) => k.toLowerCase() === p.toLowerCase())?.[1];
    if (!next) return null;
    cur = next;
  }
  return cur;
};

/** Para mostrar: `~`, `~/proyectos`, … */
export const cwdLabel = (cwd: readonly string[]): string => (cwd.length ? `~/${cwd.join("/")}` : "~");

const ART = [
  "    ██████████    ",
  "    ██  ██  ██    ",
  "    ██  ██  ██    ",
  "██████████████████",
  "    ██████████    ",
  "    ██      ██    ",
  "    ██      ██    ",
] as const;

const sorted = (d: DirNode) =>
  [...d.children].sort(([an, a], [bn, b]) => (a.kind === b.kind ? an.localeCompare(bn) : a.kind === "dir" ? -1 : 1));

/** Los nombres que reconoce la terminal como orden (para completar con Tab y para las pruebas). */
export const COMMANDS = [
  "help",
  "about",
  "whoami",
  "projects",
  "skills",
  "contact",
  "ls",
  "cd",
  "pwd",
  "cat",
  "tree",
  "open",
  "github",
  "cv",
  "neofetch",
  "theme",
  "clawd",
  "date",
  "uptime",
  "history",
  "echo",
  "clear",
  "exit",
  "sudo",
  "rm",
  "uname",
] as const;

const ALIASES: Record<string, string> = { ayuda: "help", proyectos: "projects", stack: "skills", contacto: "contact", abrir: "open", tema: "theme", quien: "about" };

export type Completion = { value: string; options: string[] };

const commonPrefix = (words: readonly string[]): string => {
  const first = words[0];
  if (!first) return "";
  let n = first.length;
  for (const w of words) while (n > 0 && !w.toLowerCase().startsWith(first.slice(0, n).toLowerCase())) n--;
  return first.slice(0, n);
};

export function tokenize(input: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) out.push(m[1] ?? m[2] ?? m[3] ?? "");
  return out;
}

export type Terminal = {
  run: (input: string, cwd: readonly string[], history: readonly string[]) => Result;
  complete: (input: string, cwd: readonly string[]) => Completion;
  /** Lo que se pinta al abrir la terminal. */
  banner: () => readonly Line[];
};

export function createTerminal(ctx: TermContext): Terminal {
  const { copy, profile } = ctx;
  const root = buildFs(ctx);
  const projectBy = (q: string) => {
    const k = q.trim().toLowerCase();
    return ctx.projects.find((p) => p.id.toLowerCase() === k || p.title.toLowerCase() === k || p.repo?.toLowerCase() === k);
  };
  const done = (lines: readonly Line[] = [], effects: readonly Effect[] = []): Result => ({ lines, effects });
  const cols = () => Math.max(20, Math.floor(ctx.cols?.() ?? 80));

  const helpLines = (): Line[] => {
    const w = Math.max(...copy.help.map(([c]) => c.length)) + 2;
    const wide = w + Math.max(...copy.help.map(([, d]) => d.length)) <= cols();
    return [
      line(seg(copy.helpTitle, "b")),
      ...(wide
        ? copy.help.map(([c, d]) => line(seg(pad(c, w), "cmd"), seg(d, "dim")))
        : copy.help.flatMap(([c, d]): Line[] => [line(seg(c, "cmd")), line(seg(`  ${d}`, "dim"))])),
      BLANK,
      text(copy.helpFooter, "dim"),
    ];
  };

  const aboutLines = (): Line[] => [
    line(seg(profile.name, "b"), seg(`  ${profile.role}`, "dim")),
    text(profile.location, "dim"),
    line(seg("● ", "ok"), seg(profile.availability)),
    BLANK,
    ...paragraphs(profile.bio),
  ];

  const projectsLines = (): Line[] => {
    const [h1, h2, h3] = copy.projectsHeader;
    const w1 = Math.max(h1?.length ?? 0, ...ctx.projects.map((p) => p.id.length)) + 2;
    const w2 = Math.max(h2?.length ?? 0, ...ctx.projects.map((p) => p.category.length)) + 2;
    const room = cols() - w1 - w2;
    const footer = [BLANK, text(copy.projectsFooter, "dim")];
    // Pantalla ancha: tabla de tres columnas, con tanto stack como quepa. Estrecha: nombre y, debajo, categoría y stack.
    if (room >= 18) {
      return [
        line(seg(pad(h1 ?? "", w1), "dim"), seg(pad(h2 ?? "", w2), "dim"), seg(h3 ?? "", "dim")),
        ...ctx.projects.map((p) => line(seg(pad(p.id, w1), "cmd", { run: `open ${p.id}` }), seg(pad(p.category, w2), "key"), seg(fitList(p.stack, room)))),
        ...footer,
      ];
    }
    return [
      ...ctx.projects.flatMap((p): Line[] => {
        const rest = clip(`${p.category} · ${p.stack.slice(0, 3).join(", ")}`, cols() - 2);
        return [line(seg(p.id, "cmd", { run: `open ${p.id}` })), line(seg(`  ${rest}`, "dim"))];
      }),
      ...footer,
    ];
  };

  const skillsLines = (): Line[] => [
    ...ctx.skills.categories.flatMap((c, i): Line[] => [...(i ? [BLANK] : []), line(seg(c.label, "acc")), text(c.techs.join(" · "))]),
    BLANK,
    line(seg(`${copy.skillsLearning}: `, "key"), seg(ctx.skills.learning.join(" · "))),
    ...(ctx.skills.next.length ? [line(seg(`${copy.skillsNext}: `, "key"), seg(ctx.skills.next.join(" · ")))] : []),
  ];

  const contactLines = (): Line[] => {
    const l = copy.contactLabels;
    return [
      line(seg(pad(l.mail, 11), "key"), seg(profile.email, "link", { href: `mailto:${profile.email}` })),
      line(seg(pad(l.github, 11), "key"), seg(profile.github.replace(/^https:\/\//, ""), "link", { href: profile.github })),
      ...(profile.linkedin ? [line(seg(pad(l.linkedin, 11), "key"), seg(profile.linkedin.replace(/^https:\/\//, ""), "link", { href: profile.linkedin }))] : []),
      line(seg(pad(l.place, 11), "key"), seg(profile.location)),
      line(seg(pad(l.cv, 11), "key"), seg("cv", "cmd", { run: "cv" })),
      BLANK,
      text(copy.contactFooter, "dim"),
    ];
  };

  const githubLines = (): Line[] => [
    line(seg(profile.github.replace(/^https:\/\//, ""), "link", { href: profile.github })),
    line(seg(String(ctx.stats.repos), "acc"), seg(` ${copy.githubRepos(ctx.stats.repos).replace(/^\d+\s*/, "")}`)),
    line(seg(String(ctx.stats.contributions), "acc"), seg(` ${copy.githubContributions(ctx.stats.contributions).replace(/^\d+\s*/, "")}`)),
    text(copy.githubUpdated(ctx.stats.updatedAt), "dim"),
  ];

  const neofetchLines = (): Line[] => {
    const n = copy.neofetch;
    const mins = Math.floor((ctx.now().getTime() - ctx.startedAt) / 60000);
    const rows: Line[] = [
      line(seg(copy.user, "acc"), seg("@", "dim"), seg(copy.host, "acc")),
      line(seg("-".repeat(copy.user.length + copy.host.length + 1), "dim")),
      line(seg(`${n.os}: `, "key"), seg(n.osValue)),
      line(seg(`${n.host}: `, "key"), seg(n.hostValue)),
      line(seg(`${n.kernel}: `, "key"), seg(n.kernelValue)),
      line(seg(`${n.shell}: `, "key"), seg(n.shellValue)),
      line(seg(`${n.languages}: `, "key"), seg(ctx.skills.languages.join(", "))),
      line(seg(`${n.uptime}: `, "key"), seg(copy.uptime(mins))),
      line(seg(`${n.theme}: `, "key"), seg(ctx.mode() === "dark" ? copy.themeDark : copy.themeLight)),
      line(seg(`${n.place}: `, "key"), seg(profile.location)),
    ];
    const artWidth = ART[0].length + 3;
    // Si caben, el arte va a la izquierda y los datos a la derecha (recortando lo que sobre); si no, uno debajo del otro.
    if (cols() >= artWidth + 34) {
      const lines: Line[] = [];
      const total = Math.max(ART.length, rows.length);
      for (let i = 0; i < total; i++) {
        const art = ART[i] ?? " ".repeat(ART[0].length);
        lines.push([seg(`${art}   `, "art"), ...clipLine(rows[i] ?? [], cols() - artWidth)]);
      }
      return lines;
    }
    return [...ART.map((a) => text(a, "art")), BLANK, ...rows];
  };

  const clawdLines = (): Line[] => [...ART.map((a) => text(a, "art")), BLANK, text(copy.clawdSays)];

  const treeLines = (node: Node, prefix = "", depth = 0): Line[] => {
    if (node.kind !== "dir" || depth >= 3) return [];
    const entries = sorted(node);
    return entries.flatMap(([name, child], i): Line[] => {
      const last = i === entries.length - 1;
      const branch = last ? "└── " : "├── ";
      const row = line(seg(prefix + branch, "dim"), seg(child.kind === "dir" ? `${name}/` : name, child.kind === "dir" ? "acc" : undefined));
      return [row, ...treeLines(child, prefix + (last ? "    " : "│   "), depth + 1)];
    });
  };

  const openTarget = (arg: string, cwd: readonly string[]): Result => {
    const q = arg.trim();
    const key = q.toLowerCase();
    if (!q) return done([text(copy.usageOpen, "dim")]);
    if (key === "cv" || key === "cv.pdf" || key === copy.files.cv.toLowerCase()) return done([text(copy.downloading, "dim")], [{ type: "download" }]);
    if (key === "linkedin" && profile.linkedin) return done([text(copy.openingLink(profile.linkedin), "dim")], [{ type: "link", href: profile.linkedin }]);
    const appId = Object.entries(ctx.appNames).find(([id, label]) => id === key || label.toLowerCase() === key)?.[0];
    if (appId && appId !== "ficha" && appId !== "linkedin") return done([text(copy.opening(ctx.appNames[appId] ?? appId), "dim")], [{ type: "open", app: appId as AppId }]);
    const project = projectBy(q);
    if (project) return done([text(copy.opening(project.title), "dim")], [{ type: "open", app: "ficha", arg: project.id }]);
    const path = resolvePath(cwd, q);
    const node = path ? nodeAt(root, path) : null;
    if (node && path) {
      if (node.kind === "dir") {
        if (node.project) return done([text(copy.opening(node.project), "dim")], [{ type: "open", app: "ficha", arg: node.project }]);
        return done([text(copy.opening(ctx.appNames.proyectos ?? "proyectos"), "dim")], [{ type: "open", app: "proyectos" }]);
      }
      if (node.pdf) return done([text(copy.downloading, "dim")], [{ type: "download" }]);
      return done(node.lines());
    }
    return done([text(copy.openNothing(q), "err")]);
  };

  const run: Terminal["run"] = (input, cwd, history) => {
    const tokens = tokenize(input);
    const first = tokens[0];
    if (!first) return done();
    const word = first.toLowerCase();
    const cmd = ALIASES[word] ?? word;
    const args = tokens.slice(1);
    const plain = args.filter((a) => !a.startsWith("-"));
    switch (cmd) {
      case "help":
        return done(helpLines());
      case "about":
        return done(aboutLines());
      case "whoami":
        return done([text(copy.user)]);
      case "projects":
        return done(projectsLines());
      case "skills":
        return done(skillsLines());
      case "contact":
        return done(contactLines());
      case "github":
        return done(githubLines());
      case "cv":
        return done([text(copy.downloading, "dim")], [{ type: "download" }]);
      case "neofetch":
        return done(neofetchLines());
      case "clawd":
        return done(clawdLines());
      case "pwd":
        return done([text(`/home/eidan${cwd.length ? `/${cwd.join("/")}` : ""}`)]);
      case "ls": {
        const target = plain[0] ?? "";
        const path = resolvePath(cwd, target);
        const node = path ? nodeAt(root, path) : null;
        if (!node) return done([text(copy.noSuchFile(target), "err")]);
        if (node.kind === "file") return done([text(plain[0] ?? "")]);
        const segs: Seg[] = [];
        for (const [name, child] of sorted(node)) {
          if (segs.length) segs.push(seg("  "));
          segs.push(child.kind === "dir" ? seg(`${name}/`, "acc", { run: `cd ${[...(path ?? []), name].join("/")}` }) : seg(name, undefined, { run: `cat ${[...(path ?? []), name].join("/")}` }));
        }
        return done([segs]);
      }
      case "cd": {
        const target = plain[0] ?? "";
        // Sin argumento, `cd` va a la carpeta personal (como en cualquier shell).
        const path = target === "" ? [] : resolvePath(cwd, target);
        const node = path ? nodeAt(root, path) : null;
        if (!node || !path) return done([text(copy.noSuchFile(target), "err")]);
        if (node.kind !== "dir") return done([text(copy.notDir(target), "err")]);
        // Se guarda con el nombre real (aunque el visitante lo haya escrito en otra caja).
        const real: string[] = [];
        let cur: DirNode = root;
        for (const p of path) {
          const hit = [...cur.children].find(([k]) => k.toLowerCase() === p.toLowerCase());
          if (!hit) break;
          real.push(hit[0]);
          if (hit[1].kind === "dir") cur = hit[1];
        }
        return { lines: [], effects: [], cwd: real };
      }
      case "cat": {
        if (!plain.length) return done([text(copy.usageCat, "dim")]);
        const out: Line[] = [];
        for (const target of plain) {
          const path = resolvePath(cwd, target);
          const node = path ? nodeAt(root, path) : null;
          if (!node) out.push(text(copy.noSuchFile(target), "err"));
          else if (node.kind === "dir") out.push(text(copy.isDir(target), "err"));
          else out.push(...node.lines());
        }
        return done(out);
      }
      case "tree": {
        const target = plain[0] ?? "";
        const path = resolvePath(cwd, target);
        const node = path ? nodeAt(root, path) : null;
        if (!node) return done([text(copy.noSuchFile(target), "err")]);
        if (node.kind === "file") return done([text(target)]);
        return done([text(path && path.length ? `${path[path.length - 1] ?? ""}/` : ".", "acc"), ...treeLines(node)]);
      }
      case "open":
        return openTarget(plain.join(" "), cwd);
      case "theme": {
        const a = (plain[0] ?? "").toLowerCase();
        const mode = ["claro", "light"].includes(a) ? "light" : ["oscuro", "dark"].includes(a) ? "dark" : ["alternar", "toggle"].includes(a) ? "toggle" : null;
        if (!mode) return done([text(copy.themeNow(ctx.mode() === "dark" ? copy.themeDark : copy.themeLight)), text(copy.themeUsage, "dim")]);
        const next = mode === "toggle" ? (ctx.mode() === "dark" ? "light" : "dark") : mode;
        return done([text(copy.themeNow(next === "dark" ? copy.themeDark : copy.themeLight), "dim")], [{ type: "theme", mode }]);
      }
      case "date":
        return done([text(ctx.formatDate(ctx.now()))]);
      case "uptime":
        return done([text(copy.uptime(Math.floor((ctx.now().getTime() - ctx.startedAt) / 60000)))]);
      case "history":
        return done(history.length ? history.map((h, i) => line(seg(pad(String(i + 1), 4), "dim"), seg(h))) : [text(copy.historyEmpty, "dim")]);
      case "echo":
        return done([text(args.join(" "))]);
      case "clear":
        return { lines: [], effects: [], clear: true };
      case "exit":
        return done([text(copy.exit, "dim")], [{ type: "exit" }]);
      case "sudo":
        return done([text(copy.sudo)]);
      case "rm":
        return done([text(copy.rm)]);
      case "uname":
        return done([text(copy.uname)]);
      default:
        return done([text(copy.notFound(first), "err"), text(copy.notFoundHint, "dim")]);
    }
  };

  const complete: Terminal["complete"] = (input, cwd) => {
    const endsWithSpace = /\s$/.test(input);
    const tokens = tokenize(input);
    if (tokens.length === 0 || (tokens.length === 1 && !endsWithSpace)) {
      const prefix = (tokens[0] ?? "").toLowerCase();
      const names = [...COMMANDS, ...Object.keys(ALIASES)].filter((c) => c.startsWith(prefix));
      const unique = [...new Set(names)];
      if (unique.length === 1) return { value: `${unique[0]} `, options: [] };
      const common = commonPrefix(unique);
      return { value: common.length > prefix.length ? common : input, options: unique.length > 1 ? unique : [] };
    }
    const cmd = ALIASES[(tokens[0] ?? "").toLowerCase()] ?? (tokens[0] ?? "").toLowerCase();
    if (!["cd", "ls", "cat", "tree", "open", "theme"].includes(cmd)) return { value: input, options: [] };
    const lastRaw = endsWithSpace ? "" : (tokens[tokens.length - 1] ?? "");
    const head = endsWithSpace ? input : input.slice(0, input.length - lastRaw.length);
    if (cmd === "theme") {
      const opts = [copy.themeLight, copy.themeDark, copy.themeToggle].filter((o) => o.startsWith(lastRaw.toLowerCase()));
      return opts.length === 1 ? { value: `${head}${opts[0]}`, options: [] } : { value: input, options: opts.length > 1 ? opts : [] };
    }
    const slash = lastRaw.lastIndexOf("/");
    const dirPart = slash >= 0 ? lastRaw.slice(0, slash + 1) : "";
    const prefix = lastRaw.slice(slash + 1).toLowerCase();
    const path = resolvePath(cwd, dirPart || "");
    const node = path ? nodeAt(root, dirPart === "" ? cwd : path) : null;
    const entries: { name: string; dir: boolean }[] = [];
    if (node && node.kind === "dir") for (const [name, child] of sorted(node)) entries.push({ name, dir: child.kind === "dir" });
    if (cmd === "open" && dirPart === "") {
      for (const label of new Set([...Object.values(ctx.appNames).map((l) => l.toLowerCase()), ...ctx.projects.map((p) => p.id)])) {
        if (!entries.some((e) => e.name.toLowerCase() === label)) entries.push({ name: label, dir: false });
      }
    }
    const hits = entries.filter((e) => e.name.toLowerCase().startsWith(prefix));
    if (hits.length === 1) {
      const h = hits[0]!;
      return { value: `${head}${dirPart}${h.name}${h.dir ? "/" : " "}`, options: [] };
    }
    if (hits.length > 1) {
      const common = commonPrefix(hits.map((h) => h.name));
      return { value: common.length > prefix.length ? `${head}${dirPart}${common}` : input, options: hits.map((h) => (h.dir ? `${h.name}/` : h.name)) };
    }
    return { value: input, options: [] };
  };

  const banner: Terminal["banner"] = () => [text(copy.welcome), text(copy.keys, "dim")];

  return { run, complete, banner };
}
