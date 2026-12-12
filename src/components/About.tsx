import { Target } from "lucide-react";
import { principles, profile, timeline } from "@/data/profile";
import { aboutCopy } from "@/data/ui";
import { GlowPanel, Reveal, TiltCard } from "@/components/interactive";
import { IdCard } from "@/components/IdCard";
import { SectionHeading } from "@/components/SectionHeading";
import { XmasCardDecor } from "@/components/XmasCardDecor";
import type { DecoKind } from "@/data/xmas-deco";

/** Un adorno distinto por principio, en Navidad. */
const PRINCIPLE_DECOS: readonly DecoKind[] = ["bell", "bow", "pine", "gift"];

export function About() {
  return (
    <section id="sobre-mi" aria-labelledby="about-title" className="shell px-4 py-24 sm:px-6">
      <SectionHeading
        section="sobre-mi"
        id="about-title"
        eyebrow={aboutCopy.eyebrow}
        title={
          <>
            {aboutCopy.titleLead}
            <span className="text-gradient">{aboutCopy.titleAccent}</span>
            {aboutCopy.titleEnd}
          </>
        }
      >
        {aboutCopy.description}
      </SectionHeading>

      {/* Carnet a la izquierda; a su lado, la biografía y el objetivo. Debajo, la trayectoria a lo ancho. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[19rem_1fr] lg:items-center lg:gap-10">
        <IdCard />

        <Reveal className="grid gap-6">
          {/* En Navidad cada panel lleva su adorno (luces, acebo…), como hermano: no se recorta ni recibe clics. */}
          <div className="relative">
            <GlowPanel className="rounded-3xl p-6 sm:p-8">
              <div className="grid gap-4 text-base leading-relaxed text-muted">
                {profile.bio.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </div>
            </GlowPanel>
            <XmasCardDecor id="bio" index={0} kind="lights" />
          </div>
          <div className="relative">
            <GlowPanel className="flex gap-4 rounded-3xl p-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-claude/15 text-claude-light">
                <Target className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display font-bold">{aboutCopy.objectiveTitle}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{profile.objective}</p>
              </div>
            </GlowPanel>
            <XmasCardDecor id="objetivo" index={1} kind="holly" />
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.1} className="relative mt-6">
        <GlowPanel className="rounded-3xl p-6 sm:p-8">
          <h3 className="mb-6 font-display text-lg font-bold">{aboutCopy.trajectoryTitle}</h3>
          {/*
            Vertical con una línea a la izquierda en móvil; en escritorio, una columna por etapa bajo una
            línea horizontal. La línea se enciende desde lo actual y la primera etapa (en curso) late.
          */}
          <ol className="timeline relative grid gap-6 pl-6 lg:grid-cols-5 lg:gap-6 lg:pt-8 lg:pl-0">
            {timeline.map((m, i) => (
              <li key={m.title} className="relative">
                <span
                  className={`absolute top-1.5 -left-[1.95rem] size-3 rounded-full border-2 border-ink bg-claude shadow-[0_0_12px_rgb(240_145_106/0.8)] lg:-top-[2.4rem] lg:left-0 ${i === 0 ? "timeline-now" : "opacity-80"}`}
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold tracking-wide text-claude-light">{m.period}</p>
                <p className="mt-0.5 font-semibold text-fg">{m.title}</p>
                <p className="text-sm text-subtle">{m.org}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{m.detail}</p>
              </li>
            ))}
          </ol>
        </GlowPanel>
        <XmasCardDecor id="trayectoria" index={2} kind="snowcap" />
      </Reveal>

      <h3 className="sr-only">{aboutCopy.philosophyTitle}</h3>
      <ul className="principles mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {principles.map((p, i) => (
          <li key={p.claim}>
            <Reveal delay={i * 0.08} className="relative h-full">
              <TiltCard className="h-full rounded-3xl p-6">
                <p className="text-xs font-semibold tracking-wider text-subtle uppercase">{p.area}</p>
                <p className="mt-2 font-display text-lg leading-snug font-bold">{p.claim}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.detail}</p>
              </TiltCard>
              <XmasCardDecor id={`principio-${i}`} index={i} kind={PRINCIPLE_DECOS[i % PRINCIPLE_DECOS.length]} />
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
