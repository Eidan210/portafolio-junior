/**
 * Escena navideña abajo a la izquierda de Contacto, solo en noviembre y diciembre (`isChristmasSeason`): un muñeco de
 * nieve y, desde 1024 px, una calle de Londres detrás (Big Ben, Tower Bridge, London Eye, cabina, autobús y farolas;
 * `@/data/xmas-london`). Es pixel-art en SVG en línea para que la regla de movimiento reducido lo alcance.
 *
 * El muñeco es un botón: al pulsarlo da un saltito y dice, en un globo con la bandera del Reino Unido, que algún día
 * vivirá allá (cada pulsación, una frase distinta). La calle es decorativa y no recibe clics. Estilos en `@/styles/xmas.css`.
 */
import { useEffect, useRef, useState } from "react";
import { LON_EYE, LON_HALOS, LON_H, LON_LAYERS, LON_PALETTE, LON_W, SNOWMAN_GRID, SNOWMAN_H, SNOWMAN_W } from "@/data/xmas-london";
import { pathsByColor } from "@/lib/pixel-svg";
import { isChristmasSeason } from "@/lib/season";
import { xmasUkCopy } from "@/data/ui";

const toPaths = (rows: readonly string[]) => pathsByColor(rows.map((r) => [...r]), LON_PALETTE);
const LAYER_PATHS = LON_LAYERS.map((layer) => ({ ...layer, paths: toPaths(layer.grid) }));
const SNOWMAN_PATHS = toPaths(SNOWMAN_GRID);

/** Union Jack en miniatura (decorativa dentro del globo; el texto lo dice por sí solo). */
function UkFlag() {
  return (
    <svg className="xmas-uk-flag" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <clipPath id="xmas-uk-clip">
        <path d="M0 0h60v30H0z" />
      </clipPath>
      <g clipPath="url(#xmas-uk-clip)">
        <path d="M0 0v30h60V0z" fill="#1d3a8f" />
        <path d="M0 0l60 30m0-30L0 30" stroke="#fff" strokeWidth="6" />
        <path d="M0 0l60 30m0-30L0 30" stroke="#c62828" strokeWidth="2.4" />
        <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
        <path d="M30 0v30M0 15h60" stroke="#c62828" strokeWidth="6" />
      </g>
    </svg>
  );
}

export function XmasSnowman() {
  const [line, setLine] = useState<string | null>(null);
  const [hop, setHop] = useState(0);
  const count = useRef(0);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  if (!isChristmasSeason()) return null;

  const speak = () => {
    const dreams = xmasUkCopy.dreams;
    setLine(dreams[count.current % dreams.length]!);
    count.current += 1;
    setHop((n) => n + 1);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLine(null), 4500);
  };

  return (
    <div className="xmas-snow-scene" data-xmas-scene>
      {/* Calle de Londres de noche bajo la nieve. Solo en pantallas anchas. */}
      <div className="xmas-uk-props" aria-hidden="true">
        <svg className="xmas-london" viewBox={`0 0 ${LON_W} ${LON_H}`} shapeRendering="crispEdges" focusable="false">
          {LAYER_PATHS.map((layer) => (
            <g key={layer.key} className={layer.cls} style={layer.cls === "xmas-lon-eye" ? { transformOrigin: `${LON_EYE.cx}px ${LON_EYE.cy}px` } : undefined}>
              {layer.paths.map((p) => (
                <path key={p.fill} fill={p.fill} d={p.d} />
              ))}
            </g>
          ))}
          <defs>
            <radialGradient id="xmas-lon-glow">
              <stop offset="0" stopColor="#ffd27a" stopOpacity="0.6" />
              <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
            </radialGradient>
          </defs>
          {LON_HALOS.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} className="xmas-lon-halo" cx={x} cy={y} r={r * 1.6} fill="url(#xmas-lon-glow)" />
          ))}
        </svg>
      </div>
      <div className="xmas-snowman-wrap">
        {line && (
          <p className="xmas-snowman-bubble font-pixel" role="status">
            <UkFlag />
            <span>{line}</span>
          </p>
        )}
        <button type="button" onClick={speak} aria-label={xmasUkCopy.snowmanAria} className="xmas-snowman-btn">
          {/* La clave reinicia el salto en cada pulsación (el botón no se remonta: no pierde el foco). */}
          <svg
            key={hop}
            className={`xmas-snowman${hop > 0 ? " xmas-snowman-hop" : ""}`}
            viewBox={`0 0 ${SNOWMAN_W} ${SNOWMAN_H}`}
            shapeRendering="crispEdges"
            aria-hidden="true"
            focusable="false"
          >
            {SNOWMAN_PATHS.map((p) => (
              <path key={p.fill} fill={p.fill} d={p.d} />
            ))}
          </svg>
        </button>
      </div>
    </div>
  );
}
