import test from "node:test";
import assert from "node:assert/strict";
import { osApps, termCopy } from "../src/data/os-copy.ts";
import type { Line, Result, TermContext, TermProject } from "../src/os/terminal.ts";
import { COMMANDS, createTerminal, cwdLabel, resolvePath, tokenize } from "../src/os/terminal.ts";

const projects: TermProject[] = [
  {
    id: "campuscontrol",
    title: "CampusControl",
    repo: "Mini-Hackaton",
    category: "Full-stack · IA",
    summary: "App de reservas.",
    stack: ["React", "Node.js", "PostgreSQL"],
    metrics: [{ value: "57", label: "pruebas" }],
    repoUrl: "https://github.com/x/campuscontrol",
    demoUrl: "https://example.com/demo",
    role: "Líder técnico",
    caseStudy: { problem: "P", solution: "S", decisions: ["D1"], results: ["R1"], learnings: ["L1"] },
  },
  {
    id: "gastos",
    title: "Gastos",
    category: "CLI · Python",
    summary: "Reporte de gastos.",
    stack: ["Python"],
    metrics: [],
    repoUrl: "https://github.com/x/gastos",
  },
];

function makeCtx(over: Partial<TermContext["profile"]> = {}, mode: "light" | "dark" = "light"): TermContext {
  return {
    copy: termCopy,
    appNames: osApps,
    profile: {
      name: "Eidan Carreño",
      role: "Desarrollador Junior",
      location: "Floridablanca",
      availability: "Disponible",
      email: "eidan@example.com",
      github: "https://github.com/Eidan210",
      linkedin: "",
      bio: ["Primera.", "Segunda."],
      ...over,
    },
    projects,
    skills: {
      categories: [{ id: "lenguajes", label: "Lenguajes", techs: ["Python", "JavaScript"] }],
      learning: ["SQL"],
      next: [],
      languages: ["Python", "JavaScript"],
    },
    principles: [{ area: "Ownership", claim: "Reviso", detail: "Detalle" }],
    stats: { repos: 25, contributions: 327, updatedAt: "2026-10-13" },
    now: () => new Date("2026-12-08T17:30:00Z"),
    startedAt: new Date("2026-12-08T17:25:00Z").getTime(),
    mode: () => mode,
    formatDate: () => "mar 8 dic 12:30",
  };
}

const flat = (lines: readonly Line[]) => lines.map((l) => l.map((s) => s.s).join("")).join("\n");
const out = (r: Result) => flat(r.lines);

test("help lista las órdenes y su alias en español", () => {
  const t = createTerminal(makeCtx());
  const r = t.run("help", [], []);
  assert.match(out(r), /neofetch/);
  assert.match(out(r), /Órdenes disponibles/);
  assert.equal(out(t.run("ayuda", [], [])), out(r));
});

test("ls enseña primero las carpetas y cd entra con el nombre real aunque se escriba en otra caja", () => {
  const t = createTerminal(makeCtx());
  const root = t.run("ls", [], []);
  const names = root.lines[0]!.filter((s) => s.s.trim()).map((s) => s.s);
  assert.deepEqual(names.slice(0, 2), ["proyectos/", "stack/"]);
  assert.ok(names.includes("README.md"));
  const cd = t.run("cd Proyectos", [], []);
  assert.deepEqual(cd.cwd, ["proyectos"]);
  assert.equal(cwdLabel(cd.cwd ?? []), "~/proyectos");
  assert.deepEqual(t.run("ls", ["proyectos"], []).lines[0]!.filter((s) => s.s.trim()).map((s) => s.s), ["campuscontrol/", "gastos/"]);
});

test("cd .. vuelve, cd sin argumento va al inicio y los errores se dicen", () => {
  const t = createTerminal(makeCtx());
  assert.deepEqual(t.run("cd ..", ["proyectos", "gastos"], []).cwd, ["proyectos"]);
  assert.deepEqual(t.run("cd", ["proyectos"], []).cwd, []);
  assert.deepEqual(t.run("cd ~", ["proyectos"], []).cwd, []);
  assert.match(out(t.run("cd nada", [], [])), /no existe/);
  assert.match(out(t.run("cd README.md", [], [])), /no es una carpeta/);
  assert.equal(t.run("cd nada", [], []).cwd, undefined);
});

test("cat lee los archivos construidos con los datos y avisa de carpetas y de lo que no existe", () => {
  const t = createTerminal(makeCtx());
  assert.match(out(t.run("cat proyectos/campuscontrol/README.md", [], [])), /CampusControl/);
  assert.match(out(t.run("cat campuscontrol/stack.txt", ["proyectos"], [])), /PostgreSQL/);
  assert.match(out(t.run("cat proyectos/campuscontrol/caso-de-estudio.md", [], [])), /Aprendizajes/);
  assert.match(out(t.run("cat proyectos/gastos/enlaces.txt", [], [])), /github\.com\/x\/gastos/);
  assert.doesNotMatch(out(t.run("cat proyectos/gastos/enlaces.txt", [], [])), /Demo/);
  assert.match(out(t.run("cat proyectos", [], [])), /es una carpeta/);
  assert.match(out(t.run("cat zzz", [], [])), /no existe/);
  assert.match(out(t.run("cat", [], [])), /uso: cat/);
  assert.match(out(t.run("cat cv.pdf", [], [])), /PDF/);
});

test("un proyecto sin caso de estudio no tiene ese archivo", () => {
  const t = createTerminal(makeCtx());
  assert.match(out(t.run("cat proyectos/gastos/caso-de-estudio.md", [], [])), /no existe/);
});

test("open abre apps, fichas, el CV y rutas; y dice cuando no encuentra", () => {
  const t = createTerminal(makeCtx());
  assert.deepEqual(t.run("open proyectos", [], []).effects, [{ type: "open", app: "proyectos" }]);
  assert.deepEqual(t.run("abrir Terminal", [], []).effects, [{ type: "open", app: "terminal" }]);
  assert.deepEqual(t.run("open campuscontrol", [], []).effects, [{ type: "open", app: "ficha", arg: "campuscontrol" }]);
  assert.deepEqual(t.run("open CampusControl", [], []).effects, [{ type: "open", app: "ficha", arg: "campuscontrol" }]);
  assert.deepEqual(t.run("open proyectos/gastos", [], []).effects, [{ type: "open", app: "ficha", arg: "gastos" }]);
  assert.deepEqual(t.run("open cv", [], []).effects, [{ type: "download" }]);
  assert.deepEqual(t.run("open cv.pdf", [], []).effects, [{ type: "download" }]);
  assert.deepEqual(t.run("cv", [], []).effects, [{ type: "download" }]);
  assert.match(out(t.run("open README.md", [], [])), /carpeta personal/);
  const nothing = t.run("open nada", [], []);
  assert.equal(nothing.effects.length, 0);
  assert.match(out(nothing), /No encuentro/);
  assert.match(out(t.run("open", [], [])), /uso: open/);
});

test("sin LinkedIn en el perfil no hay línea ni se puede abrir; con él, sí", () => {
  const without = createTerminal(makeCtx());
  assert.doesNotMatch(out(without.run("contact", [], [])), /linkedin/i);
  assert.doesNotMatch(out(without.run("cat contacto.txt", [], [])), /linkedin/i);
  assert.equal(without.run("open linkedin", [], []).effects.length, 0);
  const url = "https://www.linkedin.com/in/eidan";
  const withIt = createTerminal(makeCtx({ linkedin: url }));
  assert.match(out(withIt.run("contact", [], [])), /linkedin/i);
  assert.deepEqual(withIt.run("open linkedin", [], []).effects, [{ type: "link", href: url }]);
});

test("projects da una orden clicable por proyecto", () => {
  const t = createTerminal(makeCtx());
  const r = t.run("projects", [], []);
  const runs = r.lines.flat().filter((s) => s.run).map((s) => s.run);
  assert.deepEqual(runs, ["open campuscontrol", "open gastos"]);
  assert.match(out(r), /Full-stack · IA/);
});

test("contact y github usan solo los datos del perfil y de las cifras", () => {
  const t = createTerminal(makeCtx());
  const c = out(t.run("contact", [], []));
  assert.match(c, /eidan@example\.com/);
  assert.match(c, /Floridablanca/);
  const links = t.run("contact", [], []).lines.flat().filter((s) => s.href).map((s) => s.href);
  assert.ok(links.includes("mailto:eidan@example.com"));
  const g = out(t.run("github", [], []));
  assert.match(g, /25 repositorios públicos/);
  assert.match(g, /327 contribuciones/);
  assert.match(g, /2026-10-13/);
});

test("theme cambia la apariencia con un efecto y sin argumento dice la actual", () => {
  const t = createTerminal(makeCtx());
  assert.deepEqual(t.run("theme oscuro", [], []).effects, [{ type: "theme", mode: "dark" }]);
  assert.deepEqual(t.run("tema light", [], []).effects, [{ type: "theme", mode: "light" }]);
  assert.deepEqual(t.run("theme alternar", [], []).effects, [{ type: "theme", mode: "toggle" }]);
  const none = t.run("theme", [], []);
  assert.equal(none.effects.length, 0);
  assert.match(out(none), /Apariencia: claro/);
  assert.match(out(createTerminal(makeCtx({}, "dark")).run("theme", [], [])), /Apariencia: oscuro/);
});

test("clear, exit, sudo, rm, echo, date, history y pwd", () => {
  const t = createTerminal(makeCtx());
  assert.equal(t.run("clear", [], []).clear, true);
  assert.deepEqual(t.run("exit", [], []).effects, [{ type: "exit" }]);
  assert.match(out(t.run("sudo rm -rf /", [], [])), /todo está abierto/);
  assert.match(out(t.run("rm -rf /", [], [])), /GitHub/);
  assert.equal(out(t.run('echo "hola   mundo" y más', [], [])), "hola   mundo y más");
  assert.equal(out(t.run("date", [], [])), "mar 8 dic 12:30");
  assert.match(out(t.run("history", [], [])), /Todavía no hay historial/);
  assert.match(out(t.run("history", [], ["ls", "help"])), /1\s+ls\n2\s+help/);
  assert.equal(out(t.run("pwd", ["proyectos"], [])), "/home/eidan/proyectos");
  assert.match(out(t.run("uptime", [], [])), /5 min/);
});

test("una orden desconocida lo dice y remite a help; una línea vacía no hace nada", () => {
  const t = createTerminal(makeCtx());
  const r = t.run("foobar --x", [], []);
  assert.match(out(r), /orden no encontrada: foobar/);
  assert.match(out(r), /help/);
  assert.deepEqual(t.run("   ", [], []), { lines: [], effects: [] });
});

test("tree dibuja ramas y neofetch trae el dibujo y los datos del sistema", () => {
  const t = createTerminal(makeCtx());
  const tree = out(t.run("tree", [], []));
  assert.match(tree, /├── proyectos\//);
  assert.match(tree, /└── /);
  const nf = out(t.run("neofetch", [], []));
  assert.match(nf, /EidanOS 1\.0/);
  assert.match(nf, /██/);
  assert.match(nf, /activo hace 5 min/);
});

test("la salida se adapta al ancho: tabla si cabe, lista si no, y nunca pasa del ancho", () => {
  const width = (l: Line) => l.reduce((n, g) => n + g.s.length, 0);
  const widest = (lines: readonly Line[]) => Math.max(0, ...lines.map(width));
  const at = (cols: number) => createTerminal({ ...makeCtx(), cols: () => cols });

  // projects: ancho = tabla con una sola línea por proyecto
  const wide = at(90).run("projects", [], []);
  assert.match(out(wide), /campuscontrol\s+Full-stack · IA\s+React, Node\.js, PostgreSQL/);
  assert.ok(widest(wide.lines) <= 90);
  // estrecho = el nombre solo en su línea (clicable) y, debajo, categoría y stack recortados al ancho (sin el pie)
  const narrow = at(36).run("projects", [], []);
  const rows = narrow.lines.slice(0, -2);
  assert.equal(rows.length, projects.length * 2);
  assert.ok(widest(rows) <= 36, "ninguna línea de datos pasa del ancho");
  assert.ok(rows.filter((l) => l[0]?.run).every((l) => l.length === 1), "el nombre va solo en su línea");
  assert.equal(rows.filter((l) => l[0]?.run).length, projects.length, "cada proyecto sigue teniendo su orden clicable");
  assert.match(out(narrow), /Full-stack · IA · React, Node\.js,…/);

  // help: en estrecho cada orden va en su línea y su descripción debajo
  const h = at(36).run("help", [], []);
  assert.ok(h.lines.some((l) => l[0]?.s === "neofetch" && l[0].t === "cmd" && l.length === 1));
  assert.ok(widest(h.lines.slice(0, -2)) <= 42);

  // neofetch: lado a lado si cabe (el dibujo y los datos comparten línea) y apilado si no
  const side = at(90).run("neofetch", [], []);
  assert.equal(side.lines.length, 10);
  assert.ok(widest(side.lines) <= 90);
  const stacked = at(40).run("neofetch", [], []);
  assert.ok(stacked.lines.length > side.lines.length);
  assert.ok(stacked.lines.slice(0, 7).every((l) => l.length === 1 && l[0]?.t === "art"));
});

test("Tab completa órdenes, rutas y proyectos", () => {
  const t = createTerminal(makeCtx());
  assert.deepEqual(t.complete("hel", []), { value: "help ", options: [] });
  const c = t.complete("c", []);
  assert.ok(c.options.includes("cat") && c.options.includes("cd") && c.options.includes("clear"));
  assert.equal(t.complete("cd pro", []).value, "cd proyectos/");
  assert.equal(t.complete("cat proyectos/campuscontrol/RE", []).value, "cat proyectos/campuscontrol/README.md ");
  assert.equal(t.complete("cat campuscontrol/st", ["proyectos"]).value, "cat campuscontrol/stack.txt ");
  assert.deepEqual(t.complete("ls ", []).options.slice(0, 2), ["proyectos/", "stack/"]);
  assert.equal(t.complete("open campusc", []).value, "open campuscontrol ");
  assert.ok(t.complete("open ", []).options.includes("terminal"));
  assert.equal(t.complete("theme os", []).value, "theme oscuro");
  assert.deepEqual(t.complete("zzz", []), { value: "zzz", options: [] });
});

test("resolvePath entiende ~, /, . y ..", () => {
  assert.deepEqual(resolvePath(["proyectos"], ".."), []);
  assert.deepEqual(resolvePath([], "~/proyectos"), ["proyectos"]);
  assert.deepEqual(resolvePath(["stack"], "/home/eidan/proyectos/gastos"), ["proyectos", "gastos"]);
  assert.deepEqual(resolvePath(["proyectos"], "./gastos/"), ["proyectos", "gastos"]);
  assert.deepEqual(resolvePath(["a", "b"], "../../.."), []);
  assert.deepEqual(resolvePath([], ""), []);
});

test("tokenize respeta comillas", () => {
  assert.deepEqual(tokenize(`echo "a b" 'c d' e`), ["echo", "a b", "c d", "e"]);
});

test("toda orden de COMMANDS responde algo (o es una de efecto)", () => {
  const t = createTerminal(makeCtx());
  for (const c of COMMANDS) {
    const r = t.run(c, [], []);
    assert.ok(r.lines.length > 0 || r.effects.length > 0 || r.clear || r.cwd, `la orden ${c} no hizo nada`);
  }
});

test("el banner da la bienvenida", () => {
  assert.match(flat(createTerminal(makeCtx()).banner()), /Bienvenido/);
});
