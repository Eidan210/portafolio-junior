/**
 * Anuncio al principio de «Proyectos destacados»: un proyecto propio, grande, en camino. A propósito no dice nombre,
 * stack, fecha ni porcentaje: lo único que se afirma es que está en construcción. La maqueta del fondo es solo textura
 * (bloques difuminados con un `filter` ESTÁTICO: nada dentro de esa capa se anima); delante, la oficina de Clawd en
 * una sola escena animada: uno programa, el jefe vigila, otro mira el tablero, otro duerme y dos chocan en el pasillo
 * con el café. Es un <aside> con su propio encabezado, no una tarjeta más: sin botones de repo ni demo.
 *
 * Todo el movimiento es `transform` u `opacity`. Con movimiento reducido la oficina queda quieta, en un estado legible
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
  { w: 44, c: "var(--color-sky-light)", indent: 10 },
  { w: 70, c: "var(--color-olive-light)", indent: 10 },
  { w: 30, c: "var(--color-claude-light)" },
] as const;

/** Colores de las columnas y notas del tablero. */
const COLORS = [
  "var(--color-claude)",
  "var(--color-sky)",
  "var(--color-olive)",
] as const;

/** La taza: la misma en la mesa del jefe, en la mano del que camina y en el aire tras el choque. */
function Mug({ spill = false }: { spill?: boolean }) {
  return (
    <svg
      viewBox="0 0 10 9"
      shapeRendering="crispEdges"
      focusable="false"
      className="block w-full"
    >
      <path fill="#faf9f5" d="M1 2h6v6H1zM7 3h2v1H7zM8 3h1v3H8zM7 5h2v1H7z" />
      <path fill={spill ? "#8a5a36" : "#6b4226"} d="M2 2h4v1H2z" />
      <path fill="#d97757" d="M1 6h6v2H1z" />
    </svg>
  );
}

/**
 * Quien camina: tres caras apiladas (de ida, tras el choque y de vuelta) que se relevan con `opacity` en el mismo bucle
 * que su paso. Un Clawd lleva el café en la mano hasta el choque.
 */
function Walker({
  id,
  faces,
  mug = false,
}: {
  id: "a" | "b";
  faces: readonly [string, string, string];
  mug?: boolean;
}) {
  return (
    <span className={`cs-walker cs-walker-${id}`}>
      <span className="cs-step">
        {faces.map((name, i) => (
          <img
            key={name}
            src={`${BASE}clawd/${name}.png`}
            alt=""
            width={512}
            height={512}
            loading="lazy"
            decoding="async"
            className={`cs-face cs-face-${id}${i} [image-rendering:pixelated]`}
          />
        ))}
        {mug && (
          <span className="cs-held">
            <Mug />
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * La oficina de Clawd, en un bucle de 14 s: uno programa, el jefe vigila desde su mesa, otro mira el tablero, otro duerme
 * en la cama del fondo y, por el pasillo, dos Clawds caminan sin mirar, se chocan y el café sale volando hasta el suelo.
 * Cada pieza se coloca en `cqw` (1 = 1 % del ancho de la oficina), así todo escala junto del móvil al escritorio.
 */
function Office() {
  return (
    <div className="coming-scene cs-office">
      <span className="cs-floor" />

      {/* Tablero del fondo: dos notas viajan de columna en columna mientras un Clawd lo mira. */}
      <span className="cs-wboard">
        {[0, 1, 2].map((col) => (
          <span key={col} className="cs-col">
            <span className="cs-col-head" style={{ background: COLORS[col] }} />
            {col === 0 && (
              <>
                <span className="cs-note" style={{ background: COLORS[1] }} />
                <span
                  className="cs-note cs-wnote-a cs-anim"
                  style={{ background: COLORS[0] }}
                />
              </>
            )}
            {col === 1 && (
              <span
                className="cs-note cs-wnote-b cs-anim"
                style={{ background: COLORS[2] }}
              />
            )}
          </span>
        ))}
      </span>
      <Sprite
        name="clawd-looking-up"
        style={at(63, 12, 15)}
        className="cs-bob"
      />
      <span
        className="cs-glyph cs-anim"
        style={at(74, 0, 0, { "--g-top": 30 } as CSSProperties)}
      >
        ?
      </span>

      {/* Quien programa: de pie frente a su pantalla, tecleando. */}
      <span className="cs-at cs-screen" style={at(14, 17, 21)}>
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
      <span
        className="cs-at cs-table"
        style={at(11, 23, 15, { "--h": 6 } as CSSProperties)}
      />
      <Sprite
        name="clawd-coding"
        style={at(0, 13, 15)}
        className="cs-bob-fast"
      />

      {/* El jefe: gafas de sol detrás de su mesa, con su café humeando. Al oír el choque le sale un «!». */}
      <Sprite
        name="clawd-sunglasses"
        style={at(39, 14, 17)}
        className="cs-boss"
      />
      <span
        className="cs-at cs-table cs-boss-desk"
        style={at(36, 22, 15, { "--h": 7 } as CSSProperties)}
      >
        <span className="cs-plate" />
      </span>
      <span className="cs-at cs-mug-desk" style={at(52, 3.4, 22)}>
        <span
          className="cs-steam cs-anim"
          style={{ left: "10%", top: "-110%" }}
        />
        <span
          className="cs-steam cs-anim"
          style={{ left: "55%", top: "-140%", animationDelay: "-1.3s" }}
        />
        <Mug />
      </span>
      <span className="cs-at cs-alert" style={at(44.5, 4, 33)}>
        !
      </span>

      {/* Quien duerme: acostado en la cama del fondo, arropado, con sus «z» flotando. */}
      <span
        className="cs-at cs-bed-head"
        style={at(79, 2.4, 15, { "--h": 9 } as CSSProperties)}
      />
      <span
        className="cs-at cs-bed"
        style={at(79, 20, 15, { "--h": 4 } as CSSProperties)}
      />
      <Sprite
        name="clawd-sleeping"
        style={at(80, 12, 17.5)}
        className="cs-sleep"
      />
      <span
        className="cs-at cs-blanket"
        style={at(86.5, 12, 18.5, { "--h": 4.4 } as CSSProperties)}
      />
      <span className="cs-at cs-zz cs-anim" style={at(84, 3, 27)}>
        z
      </span>
      <span
        className="cs-at cs-zz cs-anim"
        style={at(87, 3, 29, { animationDelay: "-1.4s" } as CSSProperties)}
      >
        z
      </span>

      {/* El pasillo: dos que caminan sin mirar. Chocan en el centro, se marean y el café acaba en el suelo. */}
      <Walker
        id="a"
        faces={["clawd-looking-right", "clawd-dizzy", "clawd-looking-left"]}
        mug
      />
      <Walker
        id="b"
        faces={["clawd-looking-left", "clawd-surprised", "clawd-looking-right"]}
      />
      <span className="cs-bump">
        <svg
          viewBox="0 0 7 7"
          shapeRendering="crispEdges"
          focusable="false"
          className="block w-full"
        >
          <path
            fill="var(--color-amber)"
            d="M3 0h1v2H3zM0 3h2v1H0zM5 3h2v1H5zM3 5h1v2H3zM1 1h1v1H1zM5 1h1v1H5zM1 5h1v1H1zM5 5h1v1H5zM2 2h3v3H2z"
          />
        </svg>
      </span>
      <span className="cs-fly">
        <Mug spill />
      </span>
      <span className="cs-drop cs-drop-1" />
      <span className="cs-drop cs-drop-2" />
      <span className="cs-puddle" />
    </div>
  );
}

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

          {/* La oficina de Clawd y su equipo, en obra. Decorativa. */}
          <div
            className="coming-site mx-auto w-full max-w-md lg:mx-0 lg:w-[31rem] lg:max-w-none"
            aria-hidden="true"
          >
            <Office />
            <p className="mt-2 text-center font-pixel text-[0.55rem] tracking-[0.12em] text-subtle uppercase">
              {comingSoonCopy.office}
            </p>
          </div>
        </div>
      </aside>
      <XmasCardDecor id="proximamente" index={0} kind="hat" />
    </div>
  );
}
