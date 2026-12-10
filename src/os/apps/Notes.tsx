/**
 * Notas: cinco notas que salen de los datos del perfil (léeme, sobre mí, cómo trabajo, trayectoria y objetivo). En
 * pantalla ancha, lista a la izquierda y nota a la derecha; en teléfono, primero la lista y, al tocar una, la nota con su
 * botón de volver (como la app de Notas de iOS).
 */
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { notesCopy, osCopy } from "@/data/os-copy";
import { principles, profile, timeline } from "@/data/profile";
import type { OsApi } from "../types";

type NoteId = "readme" | "about" | "work" | "path" | "goal";

type Note = { id: NoteId; title: string; snippet: string; body: ReactNode };

const clip = (s: string, n = 64) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

const NOTES: readonly Note[] = [
  {
    id: "readme",
    title: notesCopy.readme,
    snippet: clip(notesCopy.readmeBody[0] ?? ""),
    body: notesCopy.readmeBody.map((t) => <p key={t}>{t}</p>),
  },
  {
    id: "about",
    title: notesCopy.about,
    snippet: clip(profile.bio[0] ?? ""),
    body: (
      <>
        <p className="os-note-lead">
          {profile.role} · {profile.location}
        </p>
        {profile.bio.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <p className="os-callout">{profile.availability}</p>
      </>
    ),
  },
  {
    id: "work",
    title: notesCopy.work,
    snippet: clip(principles[0]?.claim ?? ""),
    body: principles.map((p) => (
      <section key={p.claim} className="os-note-block">
        <p className="os-kicker">{p.area}</p>
        <h3>{p.claim}</h3>
        <p>{p.detail}</p>
      </section>
    )),
  },
  {
    id: "path",
    title: notesCopy.path,
    snippet: clip(timeline[0]?.title ?? ""),
    body: timeline.map((m) => (
      <section key={`${m.period}-${m.title}`} className="os-note-block">
        <p className="os-kicker">{m.period}</p>
        <h3>{m.title}</h3>
        <p className="os-dim">{m.org}</p>
        <p>{m.detail}</p>
      </section>
    )),
  },
  {
    id: "goal",
    title: notesCopy.goal,
    snippet: clip(profile.objective),
    body: <p>{profile.objective}</p>,
  },
];

const isNote = (v: string | undefined): v is NoteId => NOTES.some((n) => n.id === v);

export function Notes({ api, arg }: { api: OsApi; arg: string | undefined }) {
  const [sel, setSel] = useState<NoteId>(isNote(arg) ? arg : "readme");
  // En teléfono se ve una cosa a la vez: la lista o la nota abierta.
  const [reading, setReading] = useState(isNote(arg));
  useEffect(() => {
    if (isNote(arg)) {
      setSel(arg);
      setReading(true);
    }
  }, [arg]);
  const note = NOTES.find((n) => n.id === sel) ?? NOTES[0];

  return (
    <div className="os-notes" data-reading={reading ? "" : undefined}>
      <nav className="os-notes-list" aria-label={notesCopy.listAria}>
        <p className="os-side-title">{notesCopy.folder}</p>
        <p className="os-notes-group">{notesCopy.today}</p>
        <ul>
          {NOTES.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className="os-note-item"
                aria-current={!api.narrow && sel === n.id ? "true" : undefined}
                onClick={() => {
                  setSel(n.id);
                  setReading(true);
                }}
              >
                <strong>{n.title}</strong>
                <span>{n.snippet}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {note && (
        <article className="os-note">
          {api.narrow && (
            <button type="button" className="os-note-back" onClick={() => setReading(false)}>
              <ChevronLeft aria-hidden="true" /> {osCopy.mobileBack}
            </button>
          )}
          <h2 className="os-note-title">{note.title}</h2>
          {note.body}
        </article>
      )}
    </div>
  );
}
