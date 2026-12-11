/**
 * Anuncio al principio de «Proyectos destacados»: un proyecto propio, grande, en camino. A propósito no dice nombre,
 * stack, fecha ni porcentaje: lo único que se afirma es que está en construcción. La maqueta del fondo es solo textura
 * (bloques difuminados con un `filter` ESTÁTICO: nada dentro de esa capa se anima); delante, la oficina de Clawd en
 * una sola escena animada: uno programa, el jefe vigila, otro mira el tablero, otro duerme y dos chocan en el pasillo
 * con el café; en la pared, un reloj que corre y una ventana a Londres de noche. En noviembre y diciembre la oficina se
 * viste de Navidad: nieva al otro lado de la ventana, una guirnalda de luces cruza la pared, el jefe lleva gorro y hay un
 * árbol con regalos. Es un <aside> con su propio encabezado, no una tarjeta más: sin botones de repo ni demo.
 *
 * Todo el movimiento es `transform` u `opacity`. Con movimiento reducido la oficina queda quieta, en un estado legible
 * (ver `@/styles/coming.css`: sin esa regla, cada animación se congelaría en su último fotograma).
 */
import type { CSSProperties } from "react";
import { XmasCardDecor } from "@/components/XmasCardDecor";
import { projects } from "@/data/projects";
import { comingSoonCopy } from "@/data/ui";
import { isChristmasSeason } from "@/lib/season";
import { pathsByColor } from "@/lib/pixel-svg";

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

/** Colores del pixel-art de la oficina (`.` es transparente). */
const OFFICE_PALETTE: Record<string, string> = {
  W: "#faf9f5",
  S: "#cfd9e6",
  R: "#e5504f",
  r: "#b83b3b",
  G: "#4f8a3c",
  g: "#2f6b2a",
  B: "#7a5d47",
  Y: "#ffd27a",
  A: "#6f9fe0",
  K: "#141a2b",
  L: "#e9c46a",
};

/** Londres de noche por la ventana: el Big Ben a la izquierda, el London Eye en medio y bloques con ventanas encendidas. */
const SKYLINE = [
  "....K.........................",
  "...KKK........................",
  "...KYK........................",
  "...KKK..........KKK...........",
  "...KKK.........K...K..........",
  "...KLK........K..K..K.........",
  "...KKK....KK..K.KKK.K...KKKK..",
  "..KKKKK...KK..K..K..K...KLKK..",
  "..KKLKK.KKKKK..K.K.K....KKKK..",
  "KKKKKKKKKLKKKK..KKK..KKKKKLKKK",
  "KKLKKKKKKKKKLKKKKKKKKLKKKKKKKK",
  "KKKKKKKLKKKKKKKKLKKKKKKKKKKKKK",
];

/** Gorro de Navidad del jefe, con la borla caída hacia la derecha. */
const SANTA_HAT = [
  "..........WW.",
  ".........WWWW",
  "......RRRRWW.",
  ".....RRRRr...",
  "....RRRRRr...",
  "...RRRRRRRr..",
  "..RRRRRRRRr..",
  "WWWWWWWWWWWWW",
  "SWWWWWWWWWWWS",
];

/** El arbolito de la oficina; sus luces van aparte (dos tandas que se turnan). */
const TREE = [
  ".....Y.....",
  "....YYY....",
  ".....G.....",
  "....GGg....",
  "...GGGGg...",
  "....GGg....",
  "...GGGGg...",
  "..GGGGGGg..",
  "...GGGGg...",
  "..GGGGGGg..",
  ".GGGGGGGGg.",
  "GGGGGGGGGGg",
  "....BBB....",
  "....BBB....",
];
const TREE_LIGHTS_A = [
  "...........",
  "...........",
  "...........",
  "...........",
  "....R......",
  "...........",
  "......A....",
  "...Y.......",
  "...........",
  ".......R...",
  "..A........",
  "......Y....",
  "...........",
  "...........",
];
const TREE_LIGHTS_B = [
  "...........",
  "...........",
  "...........",
  ".....A.....",
  "...........",
  "....Y......",
  "...........",
  "......R....",
  "....A......",
  "...R.......",
  "........Y..",
  "..R.....A..",
  "...........",
  "...........",
];

/** Regalos al pie del árbol. */
const GIFTS = [
  ".YY.YY.....",
  "RRRYRRR.Y.Y",
  "RRRYRRR.GYG",
  "YYYYYYY.YYY",
  "RRRYRRR.GYG",
];

/** Un dibujo de celdas como SVG nítido, del ancho de su contenedor. */
function Pixels({
  grid,
  className = "",
}: {
  grid: readonly string[];
  className?: string;
}) {
  const w = grid[0]?.length ?? 0;
  return (
    <svg
      viewBox={`0 0 ${w} ${grid.length}`}
      shapeRendering="crispEdges"
      focusable="false"
      className={`block w-full ${className}`}
    >
      {pathsByColor(
        grid.map((r) => [...r]),
        OFFICE_PALETTE,
      ).map((path) => (
        <path key={path.fill} fill={path.fill} d={path.d} />
      ))}
    </svg>
  );
}

/**
 * Guirnalda de la pared (de la esquina hasta el tablero, 58 % del ancho): un cable que cuelga en cinco ondas y diez
 * bombillas de cuatro colores, colgadas justo del cable, que se encienden en dos tandas. Unidades del SVG = 1cqw.
 */
const GARLAND_W = 58;
const GARLAND_SEG = GARLAND_W / 5;
/** Altura del cable en `x`: cada onda es una curva cuadrática con el punto de control a media onda, 5,4 más abajo. */
const sag = (x: number) => {
  const t = (x % GARLAND_SEG) / GARLAND_SEG;
  return 1 + 10.8 * t * (1 - t);
};
const GARLAND_WIRE = Array.from({ length: 5 }, (_, i) => {
  const mid = ((i + 0.5) * GARLAND_SEG).toFixed(1);
  const end = ((i + 1) * GARLAND_SEG).toFixed(1);
  return `Q${mid} 6.4 ${end} 1`;
}).join(" ");
const GARLAND_BULBS = Array.from({ length: 10 }, (_, i) => {
  const x = GARLAND_SEG / 4 + i * (GARLAND_SEG / 2);
  const c = ["#e5504f", "#7fb069", "#ffd27a", "#6f9fe0"][i % 4]!;
  return { x, y: sag(x), c };
});

function Garland() {
  return (
    <span className="cs-garland">
      <svg
        viewBox={`0 0 ${GARLAND_W} 8`}
        focusable="false"
        className="block w-full"
      >
        <path
          d={`M0 1 ${GARLAND_WIRE}`}
          fill="none"
          stroke="#3b4a33"
          strokeWidth={0.35}
        />
        {[0, 1].map((group) => (
          <g key={group} className={`cs-bulbs cs-bulbs-${group} cs-anim`}>
            {GARLAND_BULBS.filter((_, i) => i % 2 === group).map((b) => (
              <g key={b.x}>
                <circle
                  cx={b.x}
                  cy={b.y + 1.6}
                  r={1.6}
                  fill={b.c}
                  opacity={0.3}
                />
                <rect
                  x={b.x - 0.55}
                  y={b.y + 0.3}
                  width={1.1}
                  height={1.8}
                  rx={0.45}
                  fill={b.c}
                />
              </g>
            ))}
          </g>
        ))}
        {GARLAND_BULBS.map((b) => (
          <rect
            key={b.x}
            x={b.x - 0.4}
            y={b.y - 0.1}
            width={0.8}
            height={0.5}
            fill="#3b4a33"
          />
        ))}
      </svg>
    </span>
  );
}

/** La ventana del fondo: Londres de noche; en temporada navideña, además, nieva al otro lado del cristal. */
function OfficeWindow({ snow }: { snow: boolean }) {
  return (
    <span className="cs-window">
      {snow && <span className="cs-win-snow cs-anim" />}
      <span className="cs-skyline">
        <Pixels grid={SKYLINE} />
      </span>
      <span className="cs-win-bars" />
      {snow && <span className="cs-win-sill" />}
    </span>
  );
}

/** Reloj de pared: el minutero da una vuelta cada 14 s (el mismo bucle que el pasillo) y la aguja corta, cada 12 vueltas. */
function Clock() {
  return (
    <span className="cs-clock">
      <span className="cs-hand cs-hand-h cs-anim" />
      <span className="cs-hand cs-hand-m cs-anim" />
      <span className="cs-clock-pin" />
    </span>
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
  const xmas = isChristmasSeason();
  return (
    <div className="coming-scene cs-office">
      <span className="cs-floor" />

      {/* La pared: reloj, ventana a Londres y, en Navidad, la guirnalda de luces. */}
      <Clock />
      <OfficeWindow snow={xmas} />
      {xmas && <Garland />}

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

      {/* El jefe: gafas de sol y brazos sobre su mesa, con su café humeando. Al oír el choque le sale un «!». */}
      <Sprite
        name="clawd-sunglasses"
        style={at(39, 17, 17.75)}
        className="cs-boss"
      />
      {xmas && (
        <span className="cs-at cs-santa" style={at(42.2, 8.4, 27.6)}>
          <Pixels grid={SANTA_HAT} />
        </span>
      )}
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
      <span className="cs-at cs-alert" style={at(45.5, 4, 36.5)}>
        !
      </span>

      {/* El arbolito de Navidad entre el jefe y el tablero, con sus luces y los regalos al pie. */}
      {xmas && (
        <>
          <span className="cs-at cs-tree" style={at(55.6, 6.6, 15)}>
            <Pixels grid={TREE} />
            <span className="cs-tree-lights cs-anim">
              <Pixels grid={TREE_LIGHTS_A} />
            </span>
            <span className="cs-tree-lights cs-tree-lights-b cs-anim">
              <Pixels grid={TREE_LIGHTS_B} />
            </span>
          </span>
          <span className="cs-at cs-gifts" style={at(57.6, 5.5, 14.6)}>
            <Pixels grid={GIFTS} />
          </span>
        </>
      )}

      {/* Quien duerme: arropado de frente en la cama del fondo, con la cabeza en la almohada y sus «z» flotando. */}
      <span
        className="cs-at cs-bed-head"
        style={at(80, 18, 16, { "--h": 13.5 } as CSSProperties)}
      />
      <span
        className="cs-at cs-pillow"
        style={at(82.6, 13.4, 22.6, { "--h": 3.4 } as CSSProperties)}
      />
      <Sprite
        name="clawd-sleeping"
        style={at(82, 14, 19.5)}
        className="cs-sleep"
      />
      <span
        className="cs-at cs-blanket"
        style={at(79.5, 19, 15.8, { "--h": 6.7 } as CSSProperties)}
      />
      <span className="cs-at cs-zz cs-anim" style={at(92, 3, 28)}>
        z
      </span>
      <span
        className="cs-at cs-zz cs-anim"
        style={at(95, 3, 30, { animationDelay: "-1.4s" } as CSSProperties)}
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
