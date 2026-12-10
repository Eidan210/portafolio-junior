/**
 * Avisos del escritorio (arriba a la derecha, como las notificaciones de macOS): al entrar, Clawd da la bienvenida y
 * GitHub resume las cifras del perfil. Entran deslizándose desde el borde y salen por el mismo sitio: se cierran solos a
 * los nueve segundos, con la X o al abrirlos (llevan a la Terminal y a la app GitHub). Al salir uno, los de debajo suben
 * a su hueco con una transformación (FLIP), sin saltos. Con «No molestar» (`quiet`) no llega ninguno. Las cifras son las
 * de `github-stats.json`.
 */
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { osCopy } from "@/data/os-copy";
import { githubNumbers } from "./data";
import { prefersReducedMotion, SPRING } from "./hooks";
import { AppIcon } from "./icons";
import { playCue } from "./sound";
import type { OsApi } from "./types.ts";
import type { AppId } from "./wm.ts";

type Notice = { id: string; app: AppId; title: string; body: string; leaving?: boolean };

const LIFE = 9000;

export function Notices({ api, quiet }: { api: OsApi; quiet: boolean }) {
  const [list, setList] = useState<Notice[]>([]);
  const nodes = useRef(new Map<string, HTMLElement>());
  const tops = useRef(new Map<string, number>());

  useEffect(() => {
    if (quiet) return;
    const add = (n: Notice) => {
      setList((l) => (l.some((x) => x.id === n.id) ? l : [...l, n]));
      playCue("notice");
    };
    const timers = [
      window.setTimeout(() => add({ id: "welcome", app: "terminal", title: osCopy.welcomeTitle, body: osCopy.welcomeBody }), 900),
      window.setTimeout(
        () => add({ id: "github", app: "github", title: osCopy.githubNoticeTitle, body: osCopy.githubNotice(githubNumbers.repos, githubNumbers.contributions) }),
        2800,
      ),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [quiet]);

  // «No molestar» también retira los que ya estaban a la vista.
  useEffect(() => {
    if (quiet) setList((l) => (l.length ? l.map((n) => ({ ...n, leaving: true })) : l));
  }, [quiet]);

  // FLIP: tras cada cambio, cada aviso que se movió vuelve visualmente a donde estaba y se desliza a su sitio nuevo.
  useLayoutEffect(() => {
    const still = prefersReducedMotion();
    const next = new Map<string, number>();
    for (const [id, el] of nodes.current) {
      const top = el.offsetTop;
      const before = tops.current.get(id);
      if (!still && before !== undefined && Math.abs(before - top) > 0.5) {
        el.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: 420, easing: SPRING, composite: "add" });
      }
      next.set(id, top);
    }
    tops.current = next;
  }, [list]);

  const leave = (id: string) => setList((l) => l.map((n) => (n.id === id ? { ...n, leaving: true } : n)));
  const gone = (id: string) => setList((l) => l.filter((n) => n.id !== id));
  const bind = (id: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(id, el);
    else nodes.current.delete(id);
  };

  return (
    <div className="os-notices" role="status" aria-live="polite">
      {list.map((n) => (
        <Notice
          key={n.id}
          n={n}
          nodeRef={bind(n.id)}
          onDrop={() => leave(n.id)}
          onGone={() => gone(n.id)}
          onOpen={() => {
            leave(n.id);
            api.open(n.app);
          }}
        />
      ))}
    </div>
  );
}

function Notice({ n, nodeRef, onDrop, onOpen, onGone }: { n: Notice; nodeRef: (el: HTMLElement | null) => void; onDrop: () => void; onOpen: () => void; onGone: () => void }) {
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const gone = useRef(onGone);
  gone.current = onGone;

  useEffect(() => {
    const id = window.setTimeout(() => drop.current(), LIFE);
    return () => window.clearTimeout(id);
  }, []);

  // La salida la termina su animación (`os-notice-out`); por si el navegador no la llegara a disparar, un plan B.
  useEffect(() => {
    if (!n.leaving) return;
    const id = window.setTimeout(() => gone.current(), 700);
    return () => window.clearTimeout(id);
  }, [n.leaving]);

  return (
    <div
      ref={nodeRef}
      className="os-notice"
      data-leaving={n.leaving ? "" : undefined}
      inert={n.leaving}
      onAnimationEnd={(e) => {
        if (n.leaving && e.target === e.currentTarget) gone.current();
      }}
    >
      <button type="button" className="os-notice-main" onClick={onOpen}>
        <AppIcon app={n.app} />
        <span className="os-notice-text">
          <span className="os-notice-head">
            <strong>{n.title}</strong>
            <span>{osCopy.noticeNow}</span>
          </span>
          <span className="os-notice-body">{n.body}</span>
        </span>
      </button>
      <button type="button" className="os-notice-x" onClick={onDrop} aria-label={osCopy.noticeClose(n.title)}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
