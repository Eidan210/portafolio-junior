/**
 * Guiño oculto: escribe «arthur» y la página se vuelve el Salvaje Oeste (de ahí al segundo «arthur» y vuelve todo).
 * Cambia la paleta, la tipografía de los titulares y el velo de polvo desde CSS (`html[data-egg="western"]`, ver
 * `@/styles/western.css`), Clawd y el carnet se ponen sombrero de vaquero (`@/lib/western`), Buddy habla y, si el
 * visitante admite movimiento, una bola de heno cruza la pantalla. Todo decorativo: `aria-hidden`.
 */
import { westernOffLine, westernOnLine } from "@/data/buddy-script";
import { useBuddyActions } from "@/buddy/BuddyProvider";
import { isWestern, setWestern, useWestern } from "@/lib/western";
import { useTypedWord } from "@/lib/typed-code";

/** La bola de heno: maraña de arcos y trazos sobre un círculo (SVG, sin filtros). */
function Tumbleweed() {
  return (
    <svg className="western-weed" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#b08a52" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="32" cy="32" r="26" />
        <circle cx="32" cy="32" r="18" />
        <path d="M8 22c14 6 34 6 48 0M8 42c14-6 34-6 48 0M22 8c-6 14-6 34 0 48M42 8c6 14 6 34 0 48" />
        <path d="M14 14l36 36M50 14L14 50" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function WesternEgg() {
  const { say } = useBuddyActions();
  const western = useWestern();

  useTypedWord("arthur", () => {
    const next = !isWestern();
    setWestern(next);
    say({ type: "text", text: next ? westernOnLine : westernOffLine, mood: next ? "cool" : "happy", auto: true });
  });

  if (!western) return null;
  return (
    <div className="western-run" aria-hidden="true">
      <div className="western-hop">
        <Tumbleweed />
      </div>
    </div>
  );
}
