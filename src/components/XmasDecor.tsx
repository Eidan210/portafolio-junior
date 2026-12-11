/**
 * Guirnalda de luces de temporada: un SVG fijo justo bajo la barra de navegación. Solo existe en noviembre
 * y diciembre (`isChristmasSeason`, la misma regla que `data-season` en <html>). Su estilo y el resto de la
 * decoración navideña están en `@/styles/xmas.css`, bajo `[data-season="xmas"]`.
 */
import { useEffect, useState } from "react";
import { useBuddyMotion } from "@/buddy/BuddyProvider";
import { SnowCanvas } from "@/components/SnowCanvas";
import { isChristmasSeason } from "@/lib/season";
import { PAGE_SNOW } from "@/lib/snow-canvas";

/** Colores de la paleta: rojo, verde, azul y ámbar. Cada bombilla toma uno en orden. */
const COLORS = ["xmas-red", "xmas-green", "xmas-blue", "xmas-amber"] as const;

/** El viewBox mide 1440 × 40: cinco tramos de 288 unidades con cuatro bombillas cada uno (20 en total). */
const SPAN = 288;
const SPANS = 5;
const BULB_T = [0.2, 0.4, 0.6, 0.8] as const;

/**
 * Cada tramo es una curva cuadrática de anclaje a anclaje (y = 6) con el control en y = 40. El punto de
 * parámetro t está en x = inicio + SPAN·t e y = 6·((1 - t)² + t²) + 80·t·(1 - t); las bombillas cuelgan de ahí.
 */
const CABLE_D = `M0 6 ${Array.from({ length: SPANS }, (_, s) => `Q${s * SPAN + SPAN / 2} 40 ${(s + 1) * SPAN} 6`).join(" ")}`;

const BULBS = Array.from({ length: SPANS * BULB_T.length }, (_, i) => {
  const t = BULB_T[i % BULB_T.length] ?? 0.2;
  return {
    x: Math.floor(i / BULB_T.length) * SPAN + SPAN * t,
    // Cuelga 6 unidades por debajo del cable.
    y: 6 * ((1 - t) ** 2 + t ** 2) + 80 * t * (1 - t) + 6,
    color: COLORS[i % COLORS.length] ?? "xmas-red",
    // Fase distinta por bombilla: parpadean desfasadas, no todas a la vez.
    delay: `-${((i * 0.47) % 2.6).toFixed(2)}s`,
  };
});

export function XmasDecor() {
  const season = isChristmasSeason();
  if (!season) return null;
  return (
    <>
      <Garland />
      <PageSnow />
    </>
  );
}

/**
 * Nevada de toda la página, de «Sobre mí» hacia abajo: el hero ya tiene la suya, así que esta capa solo existe
 * (`html.xmas-below-hero`) cuando el hero salió de la pantalla. Un IntersectionObserver, sin escuchar el scroll.
 * Tres capas de copos a distinta velocidad (lejos, medio y cerca) dan profundidad, en un único lienzo del tamaño de la
 * vista (`SnowCanvas`). Con movimiento reducido no hay nevada sobre el texto.
 */
function PageSnow() {
  const { reducedMotion } = useBuddyMotion();
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("inicio");
    const html = document.documentElement;
    const set = (v: boolean) => {
      html.classList.toggle("xmas-below-hero", v);
      setBelow(v);
    };
    if (!hero) {
      set(true);
      return () => html.classList.remove("xmas-below-hero");
    }
    const io = new IntersectionObserver(([e]) => set(e ? !e.isIntersecting : false), {
      rootMargin: "0px 0px -60% 0px",
    });
    io.observe(hero);
    return () => {
      io.disconnect();
      html.classList.remove("xmas-below-hero");
    };
  }, []);
  if (reducedMotion) return null;
  return (
    <div className="xmas-page-snow" aria-hidden="true">
      <SnowCanvas specs={PAGE_SNOW} originX={-24} active={below} still={false} />
    </div>
  );
}

function Garland() {
  // Pura decoración: sin texto ni función, así que se oculta a los lectores de pantalla.
  return (
    <svg className="xmas-garland" viewBox="0 0 1440 40" aria-hidden="true" focusable="false">
      <path className="xmas-cable" d={CABLE_D} />
      {BULBS.map((bulb, i) => (
        <g key={i} className={`xmas-bulb ${bulb.color}`} style={{ animationDelay: bulb.delay }}>
          <circle cx={bulb.x} cy={bulb.y} r={5.5} className="xmas-halo" />
          <circle cx={bulb.x} cy={bulb.y} r={3.4} className="xmas-lamp" />
        </g>
      ))}
    </svg>
  );
}
