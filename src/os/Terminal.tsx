/**
 * La Terminal del escritorio (interfaz): pinta lo que devuelve el motor (`terminal.ts`), recoge la orden, recuerda el
 * historial (↑ ↓), completa con Tab, limpia con Ctrl L y ejecuta los efectos (abrir una app, descargar el CV, cambiar la
 * apariencia, cerrar). Las respuestas con una orden clicable (la lista de proyectos, `ls`) la ejecutan al pulsarlas, y
 * una fila de órdenes rápidas ayuda a quien no quiere teclear (por ejemplo, en el teléfono).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { termCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import { buildTermContext } from "./data";
import { formatFull } from "./hooks";
import type { Effect, Line, Seg } from "./terminal.ts";
import { createTerminal, cwdLabel } from "./terminal.ts";
import type { OsApi } from "./types.ts";

type Entry = { id: number; kind: "cmd"; prompt: string; text: string } | { id: number; kind: "out"; line: Line };

function renderSeg(s: Seg, i: number, run: (cmd: string) => void): ReactNode {
  const cls = s.t ? `os-t-${s.t}` : undefined;
  // El arte de Clawd (bloques «█»): cada celda se pinta llena, como un terminal de verdad, sin huecos entre filas ni letras.
  if (s.t === "art") {
    return (
      <span key={i} className="os-t-art" aria-hidden="true">
        {[...s.s].map((c, k) => (
          <i key={k} data-on={c === "█" ? "" : undefined} />
        ))}
      </span>
    );
  }
  if (s.href) {
    return (
      <a key={i} className={`os-t-link ${cls ?? ""}`} href={s.href} {...(s.href.startsWith("mailto:") ? {} : { target: "_blank", rel: "noreferrer" })}>
        {s.s}
      </a>
    );
  }
  if (s.run) {
    const cmd = s.run;
    return (
      <button key={i} type="button" className={`os-t-run ${cls ?? ""}`} onClick={() => run(cmd)}>
        {s.s}
      </button>
    );
  }
  return (
    <span key={i} className={cls}>
      {s.s}
    </span>
  );
}

export function Terminal({ api, command }: { api: OsApi; command: { n: number; text: string } | null }) {
  const nightRef = useRef(api.night);
  nightRef.current = api.night;
  // Columnas visibles (ancho útil del registro ÷ ancho de un carácter): la salida de `projects`, `help` o `neofetch` se adapta.
  const colsRef = useRef(80);
  const term = useMemo(
    () => createTerminal(buildTermContext({ mode: () => (nightRef.current ? "dark" : "light"), startedAt: api.startedAt, cols: () => colsRef.current })),
    [api.startedAt],
  );
  const ids = useRef(0);
  const nextId = () => ++ids.current;
  const [log, setLog] = useState<Entry[]>(() => [
    { id: nextId(), kind: "out", line: [{ s: termCopy.lastLogin(formatFull(new Date())), t: "dim" }] },
    ...term.banner().map((line): Entry => ({ id: nextId(), kind: "out", line })),
  ]);
  const [cwd, setCwd] = useState<readonly string[]>([]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const cursor = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const prompt = `${termCopy.user}@${termCopy.host} ${cwdLabel(cwd)} %`;

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log]);

  useEffect(() => {
    const el = logRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const canvas = document.createElement("canvas").getContext("2d");
    const measure = () => {
      const style = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (canvas) canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const ch = canvas ? canvas.measureText("0".repeat(20)).width / 20 : 0;
      if (inner > 0 && ch > 0) colsRef.current = Math.max(20, Math.floor(inner / ch));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const apply = (effect: Effect) => {
    switch (effect.type) {
      case "open":
        api.open(effect.app, effect.arg);
        break;
      case "download": {
        const a = document.createElement("a");
        a.href = profile.cv;
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
        break;
      }
      case "link":
        window.open(effect.href, "_blank", "noreferrer");
        break;
      case "theme":
        api.setNight(effect.mode === "toggle" ? !nightRef.current : effect.mode === "dark");
        break;
      case "exit":
        api.close("terminal");
        break;
    }
  };

  const exec = (raw: string) => {
    const result = term.run(raw, cwd, history);
    if (raw.trim()) setHistory((h) => (h[h.length - 1] === raw ? h : [...h, raw]));
    cursor.current = raw.trim() ? history.length + 1 : history.length;
    setLog((prev) => {
      const base = result.clear ? [] : [...prev, { id: nextId(), kind: "cmd" as const, prompt, text: raw }];
      return [...base, ...result.lines.map((line): Entry => ({ id: nextId(), kind: "out", line }))];
    });
    if (result.cwd) setCwd(result.cwd);
    result.effects.forEach(apply);
  };

  // Una orden pedida desde fuera (por ejemplo, «Verlo en la Terminal» en la ficha de un proyecto).
  const lastCommand = useRef(0);
  useEffect(() => {
    if (!command || command.n === lastCommand.current) return;
    lastCommand.current = command.n;
    exec(command.text);
    // `exec` cambia en cada render: solo importa la orden nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  const submit = () => {
    exec(input);
    setInput("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const c = term.complete(input, cwd);
      if (c.value !== input) setInput(c.value);
      else if (c.options.length) {
        setLog((prev) => [
          ...prev,
          { id: nextId(), kind: "cmd", prompt, text: input },
          { id: nextId(), kind: "out", line: [{ s: c.options.join("   ") }] },
        ]);
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      if (!history.length) return;
      e.preventDefault();
      cursor.current = Math.max(0, Math.min(history.length, cursor.current + (e.key === "ArrowUp" ? -1 : 1)));
      setInput(history[cursor.current] ?? "");
    } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setLog([]);
    } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      setLog((prev) => [...prev, { id: nextId(), kind: "cmd", prompt, text: `${input}^C` }]);
      setInput("");
    }
  };

  const run = (cmd: string) => {
    exec(cmd);
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div
      className="os-term"
      onMouseUp={() => {
        // Seleccionar texto para copiarlo no debe robar el foco.
        if (!getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
      }}
    >
      <div ref={logRef} className="os-term-log" role="log" aria-live="polite" aria-label={termCopy.logAria}>
        {log.map((e) =>
          e.kind === "cmd" ? (
            <p key={e.id} className="os-term-line">
              <span className="os-t-prompt">{e.prompt}</span> {e.text}
            </p>
          ) : (
            <p key={e.id} className="os-term-line">
              {e.line.map((s, i) => renderSeg(s, i, run))}
            </p>
          ),
        )}
        <form
          className="os-term-input"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <span className="os-t-prompt" aria-hidden="true">
            {prompt}
          </span>
          <input
            ref={inputRef}
            data-autofocus=""
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label={termCopy.inputAria}
          />
        </form>
      </div>
      <div className="os-term-quick" role="group" aria-label={termCopy.quickAria}>
        {termCopy.quick.map((c) => (
          <button key={c} type="button" onClick={() => run(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
