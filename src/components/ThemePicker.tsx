/**
 * Selector de decoración: Navidad, Halloween o Normal, cada uno con su logo. Vive en la isla (panel en escritorio,
 * hoja en el celular). Elegir otra guarda la decoración y recarga la página en la misma sección, como el cambio de
 * idioma: así cada adorno, la nieve o las hojas arrancan limpios y nada del tema anterior queda en memoria.
 */
import { decoCopy } from "@/data/ui";
import { DECOS, activeDeco, switchDeco } from "@/lib/season";
import type { Deco } from "@/lib/season";
import { DecoIcon } from "@/components/DecoIcon";

export function ThemePicker({ section, onPick }: { section: string | null; onPick?: () => void }) {
  const current = activeDeco();
  const pick = (next: Deco) => {
    if (next === current) return;
    onPick?.();
    switchDeco(next, section);
  };
  return (
    <div className="island-deco" role="group" aria-label={decoCopy.groupAria}>
      <span className="island-deco-label" aria-hidden="true">
        {decoCopy.label}
      </span>
      <div className="island-deco-options">
        {DECOS.map((d) => {
          const on = d === current;
          const name = decoCopy[d];
          return (
            <button
              key={d}
              type="button"
              className="island-deco-option"
              data-deco-option={d}
              aria-pressed={on}
              aria-label={on ? name : decoCopy.switchAria(name)}
              title={name}
              onClick={() => pick(d)}
            >
              <DecoIcon deco={d} className="island-deco-icon" />
              <span className="island-deco-name">{name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
