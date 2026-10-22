/**
 * Terminal en vivo de un proyecto de consola: ejecuta en el navegador el programa del repo (Java compilado
 * con TeaVM o Python con Pyodide) o, en la condición de carrera, un simulador declarado como tal. Es una
 * terminal mínima: comandos sugeridos y `clear`; lo que escribe el visitante va al Scanner o al input()
 * del programa, con eco como en una terminal, y Reiniciar le corta la entrada y lo arranca de nuevo.
 */
import { Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, FormEvent, KeyboardEvent } from "react";
import { liveCopy as copy } from "@/data/ui";
import { Dialog } from "@/components/Dialog";
import { livePrograms } from "@/live/programs";
import type { LiveCommand, LiveKind, TerminalIO } from "@/live/types";
import type { Project } from "@/lib/types";

/** Historial que se conserva: varias pantallas de tablas sin crecer sin límite. */
const MAX_CHARS = 120_000;

const KIND_TAG: Record<LiveKind, CSSProperties> = {
  java: { "--tag-fg": "var(--color-olive-light)", "--tag-bg": "rgb(120 140 93 / 0.18)" } as CSSProperties,
  python: { "--tag-fg": "var(--color-olive-light)", "--tag-bg": "rgb(120 140 93 / 0.18)" } as CSSProperties,
  simulation: { "--tag-fg": "var(--color-sky-light)", "--tag-bg": "rgb(106 155 204 / 0.14)" } as CSSProperties,
};

type Status = "idle" | "loading" | "running";

const normalize = (command: string) => command.trim().replace(/\s+/g, " ").toLowerCase();

export default function LiveTerminalDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const id = useId();
  const program = livePrograms[project.id];
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [line, setLine] = useState("");
  const outputRef = useRef<HTMLPreElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cada ejecución pertenece a una sesión: al cerrar o reiniciar, la sesión cambia y el programa anterior
  // deja de leer (recibe fin de la entrada) y de escribir. El siguiente no arranca hasta que el anterior termina.
  const session = useRef(0);
  const waiting = useRef<((line: string | undefined) => void) | null>(null);
  const typeahead = useRef<string[]>([]);
  const running = useRef<Promise<void> | null>(null);
  const previous = useRef<Promise<void>>(Promise.resolve());
  const history = useRef<string[]>([]);
  const historyIndex = useRef(-1);

  const append = useCallback((text: string) => {
    setOutput((prev) => {
      const next = prev + text;
      return next.length > MAX_CHARS ? next.slice(-MAX_CHARS) : next;
    });
  }, []);

  const stop = useCallback(() => {
    session.current++;
    const resolve = waiting.current;
    waiting.current = null;
    typeahead.current = [];
    resolve?.(undefined);
    previous.current = running.current ?? Promise.resolve();
    running.current = null;
  }, []);

  const run = useCallback(
    async (command: LiveCommand) => {
      if (!program) return;
      const mine = session.current;
      const io: TerminalIO = {
        write: (text) => {
          if (session.current === mine) append(text);
        },
        get closed() {
          return session.current !== mine;
        },
        readLine: () => {
          if (session.current !== mine) return Promise.resolve(undefined);
          const next = typeahead.current.shift();
          if (next !== undefined) return Promise.resolve(next);
          return new Promise((resolve) => {
            waiting.current = resolve;
          });
        },
      };

      append(`$ ${command.command}\n`);
      setStatus("loading");
      const loadingNote = copy.loading[program.kind];
      const slow = loadingNote ? window.setTimeout(() => io.write(`# ${loadingNote}\n`), 300) : undefined;
      try {
        await program.preload();
      } catch {
        window.clearTimeout(slow);
        if (session.current === mine) {
          append(`${copy.loadFailed}\n`);
          setStatus("idle");
        }
        return;
      }
      window.clearTimeout(slow);
      await previous.current;
      if (session.current !== mine) return;

      setStatus("running");
      const done = command.run(io).catch((error: unknown) => io.write(`${String(error)}\n`));
      running.current = done;
      await done;
      if (session.current !== mine) return;
      running.current = null;
      waiting.current = null;
      append(`${copy.ended}\n`);
      setStatus("idle");
    },
    [program, append],
  );

  const start = useCallback(() => {
    if (!program) return;
    setOutput("");
    setStatus("idle");
    const first = program.commands[0];
    if (program.autostart && first) void run(first);
    else append(`${copy.intro}\n`);
  }, [program, run, append]);

  // Al abrir arranca; al cerrar (desmontar) corta la entrada para que el programa termine.
  useEffect(() => {
    start();
    inputRef.current?.focus();
    return stop;
  }, [start, stop]);

  useEffect(() => {
    const el = outputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [output]);

  const restart = () => {
    stop();
    start();
    inputRef.current?.focus();
  };

  const shell = (raw: string) => {
    if (!program) return;
    const command = normalize(raw);
    if (command === "clear" || command === "cls") {
      setOutput("");
      return;
    }
    const match = program.commands.find((c) => normalize(c.command) === command);
    if (match) {
      void run(match);
      return;
    }
    append(`$ ${raw}\n`);
    if (command === "help" || command === "ayuda") append(`${copy.help(program.commands.map((c) => c.command))}\n`);
    else if (command) append(`${copy.notFound(raw.trim())}\n`);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const raw = line;
    setLine("");
    historyIndex.current = -1;
    if (raw.trim()) history.current = [raw, ...history.current.filter((h) => h !== raw)].slice(0, 30);
    // Mientras carga, lo escrito espera en cola y el programa lo lee al arrancar, como en una terminal.
    if (status !== "idle") {
      // Eco, como en una terminal: el programa no repite lo que lee.
      append(`${raw}\n`);
      const resolve = waiting.current;
      if (resolve) {
        waiting.current = null;
        resolve(raw);
      } else {
        typeahead.current.push(raw);
      }
      return;
    }
    shell(raw);
  };

  // Flechas arriba y abajo: lo último que se escribió, como en una terminal.
  const browseHistory = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const next = Math.min(Math.max(historyIndex.current + (e.key === "ArrowUp" ? 1 : -1), -1), history.current.length - 1);
    historyIndex.current = next;
    setLine(next === -1 ? "" : (history.current[next] ?? ""));
  };

  if (!program) return null;

  return (
    <Dialog open onClose={onClose} labelledBy={`${id}-title`}>
      <header className="mb-4 flex items-start gap-4">
        <div className="min-w-0">
          <p className="eyebrow mb-1">{copy.eyebrow}</p>
          <h2 id={`${id}-title`} className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {project.title}
          </h2>
          <p className="pixel-tag mt-2" style={KIND_TAG[program.kind]}>
            {copy.kind[program.kind]}
          </p>
        </div>
        <button type="button" onClick={onClose} className="ml-auto grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg" aria-label={copy.close}>
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-muted">{copy.about[program.about]}</p>

      {/* El foco se marca en el borde de la terminal entera, no en el campo: es la ventana la que está activa. */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#161514] transition-colors has-[input:focus-visible]:border-claude/70">
        <div className="flex items-center gap-2 border-b border-white/8 px-3 py-1.5 font-mono text-[0.65rem] text-subtle">
          <span className="min-w-0 truncate">{project.repo}</span>
          <button type="button" onClick={restart} className="ml-auto inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 font-sans text-xs font-semibold text-muted transition-colors hover:bg-white/10 hover:text-fg">
            <RotateCcw className="size-3.5" aria-hidden="true" /> {copy.restart}
          </button>
        </div>
        {/* Sin saltos automáticos: las tablas de los programas se ven como en la consola y, si no caben, se desplazan. */}
        <pre
          ref={outputRef}
          role="log"
          aria-live="polite"
          onClick={() => inputRef.current?.focus()}
          className="h-[min(50dvh,24rem)] overflow-auto px-3 py-2 font-mono text-[0.7rem] leading-[1.3] whitespace-pre text-sand sm:text-[0.74rem]"
        >
          {output}
        </pre>
        <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/8 px-3 py-2 font-mono text-[0.78rem]">
          <span className={status === "idle" ? "text-claude-light" : "text-sky-light"} aria-hidden="true">
            {status === "idle" ? "$" : "›"}
          </span>
          <label htmlFor={`${id}-input`} className="sr-only">
            {copy.inputLabel}
          </label>
          <input
            ref={inputRef}
            id={`${id}-input`}
            value={line}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={browseHistory}
            placeholder={status === "idle" ? copy.placeholderIdle : copy.placeholderRunning}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-stone focus-visible:shadow-none"
          />
        </form>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold tracking-wider text-subtle uppercase">{copy.commandsLabel}</p>
        <ul className="flex flex-wrap gap-2">
          {program.commands.map((c) => (
            <li key={c.command}>
              <button
                type="button"
                disabled={status !== "idle"}
                onClick={() => {
                  void run(c);
                  inputRef.current?.focus();
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-left font-mono text-xs text-fg transition-colors hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="size-3.5 shrink-0 text-claude-light" aria-hidden="true" /> {c.command}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
