/**
 * Guirnalda de temporada: un SVG fijo justo bajo la barra de navegación, con lo que flota por la página. Cambia con la
 * decoración de esta carga (`activeDeco`, la misma que `data-deco` en <html>): con Navidad, luces rojas, verdes, azules y
 * ámbar y la nevada; con Halloween, luces naranjas, moradas y verdes y hojas secas con murciélagos; con Normal, banderines
 * con los colores del portafolio y luciérnagas. Los estilos están en `@/styles/xmas.css` (`html[data-deco]`) y en los de
 * cada tema.
 */
import { useEffect, useState } from "react";
import { useBuddyMotion } from "@/buddy/BuddyProvider";
import { SnowCanvas } from "@/components/SnowCanvas";
import { ThemeDrift } from "@/components/ThemeDrift";
import { activeDeco } from "@/lib/season";
import type { Deco } from "@/lib/season";
import { PAGE_SNOW } from "@/lib/snow-canvas";

/** Colores de cada guirnalda, en orden: cada bombilla (o banderín) toma el siguiente. */
const COLORS: Record<Deco, readonly string[]> = {
  xmas: ["xmas-red", "xmas-green", "xmas-blue", "xmas-amber"],
  halloween: ["hw-orange", "hw-purple", "hw-green", "hw-orange", "hw-amber"],
  normal: ["nm-terra", "nm-olive", "nm-sky", "nm-amber"],
};

/** El viewBox mide 1440 × 40: cinco tramos de 288 unidades con cuatro bombillas cada uno (20 en total). */
const SPAN = 288;
const SPANS = 5;
const BULB_T = [0.2, 0.4, 0.6, 0.8] as const;

/**
 * Cada tramo es una curva cuadrática de anclaje a anclaje (y = 6) con el control en y = 40. El punto de
 * parámetro t está en x = inicio + SPAN·t e y = 6·((1 - t)² + t²) + 80·t·(1 - t); las bombillas cuelgan de ahí.
 */
const CABLE_D = `M0 6 ${Array.from({ length: SPANS }, (_, s) => `Q${s * SPAN + SPAN / 2} 40 ${(s + 1) * SPAN} 6`).join(" ")}`;

/** Los banderines de Normal van más juntos: siete por tramo. */
const FLAG_T = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] as const;

/** Punto del cable en el parámetro `t` del tramo `span`. */
const cableAt = (span: number, t: number) => ({ x: span * SPAN + SPAN * t, y: 6 * ((1 - t) ** 2 + t ** 2) + 80 * t * (1 - t) });

function hangers(deco: Deco, ts: readonly number[]) {
  const colors = COLORS[deco];
  return Array.from({ length: SPANS * ts.length }, (_, i) => {
    const t = ts[i % ts.length] ?? 0.2;
    const at = cableAt(Math.floor(i / ts.length), t);
    return {
      x: at.x,
      // Las bombillas cuelgan 6 unidades por debajo del cable; los banderines salen del propio cable.
      y: at.y,
      color: colors[i % colors.length] ?? colors[0]!,
      // Fase distinta por pieza: parpadean (o se mecen) desfasadas, no todas a la vez.
      delay: `-${((i * 0.47) % 2.6).toFixed(2)}s`,
    };
  });
}

export function XmasDecor() {
  const deco = activeDeco();
  return (
    <>
      <Garland deco={deco} />
      {deco === "xmas" ? <PageSnow /> : <ThemeDrift theme={deco} />}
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

function Garland({ deco }: { deco: Deco }) {
  // Pura decoración: sin texto ni función, así que se oculta a los lectores de pantalla.
  if (deco === "normal") {
    return (
      <svg className="xmas-garland" data-theme={deco} viewBox="0 0 1440 40" aria-hidden="true" focusable="false">
        <path className="xmas-cable" d={CABLE_D} />
        {hangers(deco, FLAG_T).map((flag, i) => (
          <path key={i} className={`nm-flag ${flag.color}`} style={{ animationDelay: flag.delay }} d={`M${flag.x - 7} ${flag.y}h14l-7 12z`} />
        ))}
      </svg>
    );
  }
  return (
    <svg className="xmas-garland" data-theme={deco} viewBox="0 0 1440 40" aria-hidden="true" focusable="false">
      <path className="xmas-cable" d={CABLE_D} />
      {hangers(deco, BULB_T).map((bulb, i) => (
        <g key={i} className={`xmas-bulb ${bulb.color}`} style={{ animationDelay: bulb.delay }}>
          <circle cx={bulb.x} cy={bulb.y + 6} r={5.5} className="xmas-halo" />
          <circle cx={bulb.x} cy={bulb.y + 6} r={3.4} className="xmas-lamp" />
        </g>
      ))}
    </svg>
  );
}
