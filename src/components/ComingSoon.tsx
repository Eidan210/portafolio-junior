/**
 * Anuncio al principio de «Proyectos destacados»: un proyecto propio, grande, en camino. A propósito no dice nombre,
 * stack, fecha ni porcentaje: lo único que se afirma es que está en construcción. La maqueta del fondo es solo textura
 * (bloques difuminados con un `filter` ESTÁTICO: nada dentro de esa capa se anima); delante, cuatro viñetas de Clawd
 * trabajando: programando, revisando un tablero con compañeros, tomando un café y pasando pruebas. Es un <aside> con su
 * propio encabezado, no una tarjeta más: sin botones de repo ni demo.
 *
 * Todo el movimiento es `transform` u `opacity`. Con movimiento reducido cada viñeta queda en su estado final y quieto
 * (ver `@/styles/coming.css`: sin esa regla, cada animación se congelaría en su último fotograma).
 */
import type { CSSProperties } from "react";
import { XmasCardDecor } from "@/components/XmasCardDecor";
import { projects } from "@/data/projects";
import { comingSoonCopy } from "@/data/ui";

const BASE = import.meta.env.BASE_URL;

/** Posición de un elemento dentro de su viñeta, en unidades de ancho de viñeta (1 = 1 % del ancho). */
const at = (x: number, w: number, b: number, extra: CSSProperties = {}) =>
  ({ "--x": x, "--w": w, "--b": b, ...extra }) as CSSProperties;

function Sprite({
  name,
  style,
  className = "",
}: {
  name: string;
  style: CSSProperties;
  className?: string;
}) {
  return (
    <img
      src={`${BASE}clawd/${name}.png`}
      alt=""
      width={512}
      height={512}
      loading="lazy"
      decoding="async"
      className={`cs-sprite cs-anim [image-rendering:pixelated] ${className}`}
      style={style}
    />
  );
}

const BLOCKS = [
  "left-[4%] top-[14%] h-[72%] w-[14%]",
  "left-[21%] top-[14%] h-[14%] w-[44%]",
  "left-[21%] top-[34%] h-[52%] w-[20%]",
  "left-[44%] top-[34%] h-[24%] w-[21%]",
  "left-[44%] top-[62%] h-[24%] w-[21%]",
  "left-[68%] top-[14%] h-[72%] w-[28%]",
] as const;

/** Líneas de código del monitor: ancho (%) y color; se «teclean» con `scaleX` desde la izquierda. */
const CODE_LINES = [
  { w: 62, c: "var(--color-claude-light)" },
  { w: 44, c: "var(--color-sky-light)", indent: 8 },
  { w: 70, c: "var(--color-olive-light)", indent: 8 },
  { w: 38, c: "var(--color-amber)", indent: 8 },
  { w: 28, c: "var(--color-claude-light)" },
] as const;

/** Colores de las columnas y notas del tablero. */
const COLORS = [
  "var(--color-claude)",
  "var(--color-sky)",
  "var(--color-olive)",
] as const;

function CodeScene() {
  return (
    <div className="coming-scene" data-scene="code">
      <span className="cs-desk" />
      <Sprite
        name="clawd-coding"
        style={at(4, 34, 7)}
        className="cs-bob-fast"
      />
      <span className="cs-monitor" style={at(46, 46, 0)}>
        {CODE_LINES.map((l, i) => (
          <span
            key={i}
            className="cs-line cs-anim"
            style={{
              width: `${l.w}%`,
              marginLeft: `${"indent" in l ? l.indent : 0}%`,
              background: l.c,
              animationDelay: `${i * 0.55}s`,
            }}
          />
        ))}
      </span>
      <span className="cs-stand" style={at(66, 6, 0)} />
      <span
        className="cs-glyph cs-anim"
        style={at(56, 0, 0, {
          "--g-top": 15,
          animationDelay: "0s",
        } as CSSProperties)}
      >
        {"{ }"}
      </span>
      <span
        className="cs-glyph cs-anim"
        style={at(76, 0, 0, {
          "--g-top": 11,
          animationDelay: "-1.6s",
        } as CSSProperties)}
      >
        {"</>"}
      </span>
    </div>
  );
}

function BoardScene() {
  return (
    <div className="coming-scene" data-scene="board">
      <span className="cs-board">
        {[0, 1, 2].map((col) => (
          <span key={col} className="cs-col">
            <span className="cs-col-head" style={{ background: COLORS[col] }} />
            {col === 0 && (
              <>
                <span className="cs-note" style={{ background: COLORS[1] }} />
                <span
                  className="cs-note cs-note-move cs-anim"
                  style={{ background: COLORS[0] }}
                />
              </>
            )}
            {col === 1 && (
              <span
                className="cs-note cs-note-move2 cs-anim"
                style={{ background: COLORS[2] }}
              />
            )}
          </span>
        ))}
      </span>
      <Sprite name="clawd-looking-up" style={at(5, 26, 0)} className="cs-bob" />
      <Sprite
        name="clawd-thinking"
        style={at(36, 28, 0, { animationDelay: "-0.5s" } as CSSProperties)}
        className="cs-bob"
      />
      <Sprite
        name="clawd-looking-up"
        style={at(69, 26, 0, {
          animationDelay: "-0.9s",
          scale: "-1 1",
        } as CSSProperties)}
        className="cs-bob"
      />
    </div>
  );
}

function CoffeeScene() {
  return (
    <div className="coming-scene" data-scene="coffee">
      <span className="cs-desk" />
      <Sprite name="clawd-sunglasses" style={at(6, 34, 6)} className="cs-bob" />
      <span className="cs-mug" style={at(58, 16, 8)}>
        <span
          className="cs-steam cs-anim"
          style={{ left: "22%", top: "-70%", animationDelay: "0s" }}
        />
        <span
          className="cs-steam cs-anim"
          style={{ left: "46%", top: "-95%", animationDelay: "-0.9s" }}
        />
        <span
          className="cs-steam cs-anim"
          style={{ left: "66%", top: "-65%", animationDelay: "-1.7s" }}
        />
        <svg
          viewBox="0 0 10 9"
          shapeRendering="crispEdges"
          focusable="false"
          className="block w-full"
        >
          <path
            fill="#faf9f5"
            d="M1 2h6v6H1zM7 3h2v1H7zM8 3h1v3H8zM7 5h2v1H7z"
          />
          <path fill="#6b4226" d="M2 2h4v1H2z" />
          <path fill="#d97757" d="M1 6h6v2H1z" />
        </svg>
      </span>
    </div>
  );
}

function TestsScene() {
  return (
    <div className="coming-scene" data-scene="tests">
      <span className="cs-desk" />
      <Sprite name="clawd-winking" style={at(5, 32, 6)} className="cs-bob" />
      <span className="cs-term" style={at(44, 50, 0)}>
        {[58, 74, 46].map((w, i) => (
          <span key={i} className="cs-term-row">
            <svg
              viewBox="0 0 8 8"
              shapeRendering="crispEdges"
              focusable="false"
              className="cs-check cs-anim"
              style={{ animationDelay: `${i * 0.9}s` }}
            >
              <path
                fill="var(--color-olive-light)"
                d="M0 4h1v1h1v1h1V5h1V4h1V3h1V2h1V1h1v1H8v1H7v1H6v1H5v1H4v1H3v1H2V7H1V6H0z"
              />
            </svg>
            <span className="cs-term-bar" style={{ width: `${w}%` }} />
          </span>
        ))}
      </span>
    </div>
  );
}

const SCENES = [
  { key: "code", Scene: CodeScene },
  { key: "board", Scene: BoardScene },
  { key: "coffee", Scene: CoffeeScene },
  { key: "tests", Scene: TestsScene },
] as const;

export function ComingSoon() {
  return (
    // Envoltorio sin recorte: el gorro de Navidad sobresale por la esquina, y el <aside> sí recorta (overflow-hidden).
    <div className="relative mt-2 mb-14 sm:mb-20">
      <aside
        id="proximamente"
        aria-labelledby="coming-title"
        className="coming coming-xl glass glow-border relative overflow-hidden rounded-3xl"
      >
        {/* Maqueta difuminada: solo textura, sin significado. */}
        <div
          className="coming-mock pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          {BLOCKS.map((cls, i) => (
            <span
              key={i}
              className={`absolute rounded-xl ${cls} ${i % 3 === 0 ? "bg-claude/40" : i % 3 === 1 ? "bg-sky/35" : "bg-olive/35"}`}
            />
          ))}
        </div>

        {/* Cinta de obra a lo ancho del borde superior: el anuncio no es una tarjeta más, es una obra grande. */}
        <div
          className="coming-tape pointer-events-none absolute inset-x-0 top-0 z-20 h-3 overflow-hidden"
          aria-hidden="true"
        >
          <span className="coming-tape-run absolute inset-y-0 left-0 block w-[calc(100%+3rem)]" />
        </div>

        <div className="relative z-10 grid grid-cols-[minmax(0,1fr)] items-center gap-10 px-6 pt-14 pb-10 sm:px-10 sm:pt-16 sm:pb-14 lg:grid-cols-[1fr_auto] lg:gap-12">
          <div className="max-w-2xl">
            <span
              className="pixel-tag"
              style={
                {
                  "--tag-fg": "var(--color-claude-light)",
                  "--tag-bg": "rgb(217 119 87 / 0.14)",
                } as CSSProperties
              }
            >
              {comingSoonCopy.tag}
            </span>
            <h3
              id="coming-title"
              className="font-display mt-3 text-4xl leading-tight font-extrabold text-fg sm:text-5xl"
            >
              {comingSoonCopy.title}
            </h3>
            <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
              {comingSoonCopy.text}
            </p>
            {/* Escala: los proyectos de abajo, uno a uno, y este, mucho mayor. Solo cuenta lo que hay (projects.length). */}
            <div className="mt-6 flex items-end gap-3" aria-hidden="true">
              <span className="flex flex-wrap items-end gap-1">
                {projects.map((p) => (
                  <span key={p.id} className="block size-2.5 bg-white/25" />
                ))}
              </span>
              <span className="coming-big block size-14 shrink-0 bg-claude sm:size-16" />
            </div>
            <p className="mt-2 text-sm text-subtle">
              {comingSoonCopy.scaleCaption(projects.length)}
            </p>

            {/* Indicador indeterminado: no hay progreso que contar, solo que está en marcha. */}
            <p className="mt-6 flex items-center gap-3 font-pixel text-sm tracking-[0.14em] text-claude-light uppercase">
              <span className="flex gap-1" aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <span
                    key={i}
                    className="coming-led h-2.5 w-3 bg-claude"
                    style={{ animationDelay: `${i * 0.18}s` }}
                  />
                ))}
              </span>
              {comingSoonCopy.status}
            </p>
          </div>

          {/* Cuatro viñetas: Clawd y compañía, en obra. Decorativas. */}
          <div
            className="coming-site mx-auto grid w-full max-w-md grid-cols-2 gap-3 lg:mx-0 lg:w-[31rem] lg:max-w-none"
            aria-hidden="true"
          >
            {SCENES.map(({ key, Scene }) => (
              <div key={key}>
                <Scene />
                <p className="mt-1.5 text-center font-pixel text-[0.55rem] tracking-[0.12em] text-subtle uppercase">
                  {comingSoonCopy.scenes[key]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </aside>
      <XmasCardDecor id="proximamente" index={0} kind="hat" />
    </div>
  );
}
