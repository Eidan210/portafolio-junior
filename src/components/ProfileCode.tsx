/**
 * Ocupa el sitio de Buddy en el hero cuando ya saltó a su ruta: el perfil como
 * un archivo `eidan.ts` abierto en un editor tipo IDE: pestañas, resaltado de
 * sintaxis, números de línea, guías de sangría, línea activa, minimapa y, debajo,
 * una terminal integrada que ejecuta dos comandos. Las líneas se "teclean" una a
 * una con un barrido por pasos. Todo es decorativo (`aria-hidden`); el mismo
 * contenido va como lista de definiciones para lectores de pantalla.
 *
 * La salida de la terminal sale de los mismos datos del sitio (disponibilidad y
 * lenguajes en uso), nunca de texto inventado. Solo se animan `clip-path` y
 * `opacity`; con movimiento reducido todo aparece de golpe.
 *
 * Colores de token sobre el vidrio oscuro (AA): palabras clave claude-light,
 * claves sky-light, cadenas olive-light, números amber, puntuación stone.
 */
import { motion, useReducedMotionConfig } from "motion/react";
import { memo } from "react";
import { Check, GitBranch, X } from "lucide-react";
import type { ReactNode } from "react";
import { profile, profileCode } from "@/data/profile";
import { techsInUse } from "@/data/skills";
import { heroCopy } from "@/data/ui";
import type { CodeEntry } from "@/lib/types";
import { TiltCard } from "@/components/interactive";

const ease = [0.16, 1, 0.3, 1] as const;
/** Barrido por pasos: la línea aparece tecleada, no con un fundido. */
const typed = (t: number) => Math.floor(t * 14) / 14;

const P = ({ children }: { children: ReactNode }) => <span className="text-stone">{children}</span>;

function Value({ value }: { value: CodeEntry["value"] }) {
  if (typeof value === "string") return <span className="text-olive-light">"{value}"</span>;
  if (typeof value === "number") return <span className="text-amber">{value}</span>;
  return <span className="text-sky-light">{String(value)}</span>;
}

const LINES: readonly ReactNode[] = [
  <>
    <span className="text-claude-light">const</span> <span className="text-fg">eidan</span> <P>= {"{"}</P>
  </>,
  ...profileCode.map((e) => (
    <>
      <span className="inline-block w-[2ch] border-l border-white/15" />
      <span className="text-sky-light">{e.key}</span>
      <P>:</P> <Value value={e.value} />
      <P>,</P>
      {e.live && <span className="ml-2 inline-block size-1.5 animate-pulse rounded-full bg-olive-light align-middle" />}
      {/* En pantallas de menos de 400 px el comentario no cabe: se omite. */}
      {e.comment && <span className="text-stone italic max-[399px]:hidden">{`  // ${e.comment}`}</span>}
    </>
  )),
  <>
    <P>{"}"}</P> <span className="text-claude-light">satisfies</span> <span className="text-sky-light">Dev</span>
    <P>;</P>
  </>,
];

/** Cada línea del código con la longitud que tendría, para dibujar el minimapa sin duplicar el contenido. */
const MINIMAP = [34, 18, 26, 22, 30, 16, 24, 14, 20] as const;

/** Lenguajes que uso de verdad (los mismos de «Stack»), para la salida del segundo comando. */
const LANGS = techsInUse.filter((t) => t.category === "lenguajes").map((t) => t.name);

/** Pestañas del editor: solo la del archivo abierto está activa; las demás son ambientación. */
const TABS = [
  { name: "eidan.ts", badge: "TS", color: "text-sky-light", active: true },
  { name: "README.md", badge: "MD", color: "text-amber", active: false },
  { name: "skills.ts", badge: "TS", color: "text-sky-light", active: false },
] as const;

export const ProfileCode = memo(function ProfileCode() {
  const reduce = useReducedMotionConfig();
  /** La terminal arranca cuando ya se escribió el código. */
  const t0 = 0.6 + LINES.length * 0.12 + 0.35;
  const fade = (n: number) => ({
    initial: reduce ? (false as const) : { opacity: 0 },
    animate: { opacity: 1 },
    transition: { delay: t0 + n * 0.55, duration: 0.2 },
  });
  const type = (n: number) => ({
    initial: reduce ? (false as const) : { clipPath: "inset(0 100% 0 0)" },
    animate: { clipPath: "inset(0 0% 0 0)" },
    transition: { delay: t0 + n * 0.55, duration: 0.45, ease: typed },
  });
  const lastIndex = LINES.length - 1;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.35, duration: 0.5, ease }} className="w-full max-w-sm sm:max-w-md">
      <TiltCard className="overflow-hidden rounded-3xl">
        <figure aria-label={heroCopy.cardAria}>
          {/* Barra de título: semáforo y nombre del proyecto abierto. */}
          <div className="relative flex items-center border-b border-white/8 bg-white/[0.03] px-4 py-2.5" aria-hidden="true">
            <span className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-danger/80" />
              <span className="size-2.5 rounded-full bg-amber/80" />
              <span className="size-2.5 rounded-full bg-olive-light/80" />
            </span>
            <span className="absolute inset-x-0 text-center font-mono text-[0.7rem] text-subtle max-[359px]:hidden">eidan.ts — portafolio</span>
          </div>

          {/* Pestañas: la activa lleva el acento arriba y se funde con el código. */}
          <div className="flex overflow-hidden border-b border-white/8 bg-black/20 font-mono text-xs" aria-hidden="true">
            {TABS.map((t) => (
              <span
                key={t.name}
                className={`flex items-center gap-1.5 border-r border-white/8 px-3 py-2 whitespace-nowrap ${
                  t.active ? "border-t-2 border-t-claude bg-white/[0.05] text-fg" : "border-t-2 border-t-transparent text-stone max-[359px]:hidden"
                }`}
              >
                <span className={`font-bold ${t.color}`}>{t.badge}</span> {t.name}
                {t.active && <X className="ml-1 size-3 text-stone" />}
              </span>
            ))}
          </div>

          <div className="flex">
            <pre className="min-w-0 flex-1 overflow-x-auto py-3 font-mono text-[0.8125rem] leading-6 max-[359px]:text-xs" aria-hidden="true">
              <code className="grid">
                {LINES.map((line, i) => (
                  <span
                    key={i}
                    className={`flex px-4 transition-colors hover:bg-white/[0.04] ${i === lastIndex ? "bg-claude/[0.07] shadow-[inset_2px_0_0_var(--color-claude)]" : ""}`}
                  >
                    <span className={`w-5 shrink-0 text-right select-none ${i === lastIndex ? "text-claude-light" : "text-stone/50"}`}>{i + 1}</span>
                    <motion.span
                      className="pl-4 whitespace-pre"
                      initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
                      animate={{ clipPath: "inset(0 0% 0 0)" }}
                      transition={{ delay: 0.6 + i * 0.12, duration: 0.22, ease: typed }}
                    >
                      {line}
                      {i === lastIndex && <span className="typing-caret" />}
                    </motion.span>
                  </span>
                ))}
              </code>
            </pre>

            {/* Minimapa: barritas con el contorno del archivo, como en un editor. */}
            <div className="hidden w-11 shrink-0 flex-col gap-[3px] border-l border-white/8 bg-black/15 px-1.5 py-3.5 sm:flex" aria-hidden="true">
              {Array.from({ length: LINES.length }, (_, i) => (
                <span
                  key={i}
                  className={`h-[3px] rounded-full ${i === lastIndex ? "bg-claude/70" : i === 0 ? "bg-claude-light/50" : "bg-sky-light/35"}`}
                  style={{ width: `${MINIMAP[i % MINIMAP.length]! + 40}%` }}
                />
              ))}
              <span className="mt-2 h-8 rounded-sm bg-white/[0.06]" />
            </div>
          </div>

          {/* Terminal integrada: dos comandos con salida real. */}
          <div className="border-t border-white/8 bg-black/25 font-mono text-xs" aria-hidden="true">
            <div className="flex items-center gap-4 px-4 pt-2 text-[0.65rem] tracking-wider text-stone uppercase">
              <span className="border-b border-claude pb-1 text-fg">Terminal</span>
              <span className="pb-1 max-[359px]:hidden">{heroCopy.problemsTab}</span>
              <span className="ml-auto flex items-center gap-1 pb-1 normal-case">
                <span className="size-1.5 rounded-full bg-olive-light" /> node
              </span>
            </div>
            <div className="grid gap-1 px-4 pt-2 pb-3 leading-5">
              <motion.p {...type(0)} className="whitespace-nowrap">
                <span className="text-olive-light">$</span> <span className="text-fg">node eidan.ts</span>
              </motion.p>
              <motion.p {...fade(1)} className="break-words text-muted">
                <span className="text-olive-light">✓</span> {profile.availability}
              </motion.p>
              <motion.p {...type(2)} className="whitespace-nowrap">
                <span className="text-olive-light">$</span> <span className="text-fg">eidan --stack</span>
              </motion.p>
              <motion.p {...fade(3)} className="break-words text-sky-light">
                {LANGS.join(" · ")}
              </motion.p>
              <motion.p {...fade(4)} className="whitespace-nowrap">
                <span className="text-olive-light">$</span> <span className="typing-caret" />
              </motion.p>
            </div>
          </div>

          {/* Barra de estado del editor. */}
          <div className="flex items-center gap-4 border-t border-white/8 bg-claude/[0.12] px-4 py-2 font-mono text-[0.7rem] text-fg/80" aria-hidden="true">
            <span className="flex items-center gap-1">
              <GitBranch className="size-3.5" /> main
            </span>
            <span className="flex items-center gap-1 text-olive-light">
              <Check className="size-3.5 shrink-0" /> <span className="whitespace-nowrap">{heroCopy.statusProblems}</span>
            </span>
            <span className="ml-auto whitespace-nowrap max-sm:hidden">Ln {LINES.length}, Col 1</span>
            <span className="whitespace-nowrap max-sm:hidden">UTF-8</span>
            <span className="whitespace-nowrap max-sm:ml-auto">TypeScript</span>
          </div>

          <dl className="sr-only">
            {profileCode.map((e) => (
              <div key={e.key}>
                <dt>{e.label}</dt>
                <dd>{e.value === true ? heroCopy.yes : e.value === false ? heroCopy.no : String(e.value)}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </TiltCard>
    </motion.div>
  );
});
