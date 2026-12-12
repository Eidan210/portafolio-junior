/**
 * Ajustes del sistema: apariencia (claro u oscuro: cambia el escritorio y también la escena 3D), fondo de pantalla (los
 * tres paisajes, con su miniatura de día o de noche), idioma y atajos de teclado. Son botones de radio nativos con su
 * tarjeta, así que las flechas del teclado funcionan sin código extra.
 */
import { Keyboard, Languages, Sparkles, SunMoon, Wallpaper as WallpaperIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { osCopy, settingsCopy } from "@/data/os-copy";
import type { Lang } from "@/i18n/lang";
import { lang, switchLang } from "@/i18n/lang";
import { DECOS, activeDeco, switchDeco } from "@/lib/season";
import { decoCopy } from "@/data/ui";
import { DecoIcon } from "@/components/DecoIcon";
import type { OsApi } from "../types";
import { WALLPAPERS } from "../wallpapers";
import { WallpaperThumb } from "../Wallpaper";

type SectionId = "apariencia" | "fondo" | "idioma" | "decoracion" | "atajos";

const SECTIONS: readonly { id: SectionId; label: string; Icon: LucideIcon }[] = [
  { id: "apariencia", label: settingsCopy.appearance, Icon: SunMoon },
  { id: "fondo", label: settingsCopy.wallpaper, Icon: WallpaperIcon },
  { id: "idioma", label: settingsCopy.language, Icon: Languages },
  { id: "decoracion", label: settingsCopy.deco, Icon: Sparkles },
  { id: "atajos", label: settingsCopy.shortcuts, Icon: Keyboard },
];

const isSection = (v: string | undefined): v is SectionId => SECTIONS.some((s) => s.id === v);

export function Settings({ api, arg }: { api: OsApi; arg: string | undefined }) {
  const [section, setSection] = useState<SectionId>(isSection(arg) ? arg : "apariencia");
  useEffect(() => {
    if (isSection(arg)) setSection(arg);
  }, [arg]);

  const choice = (name: string, on: boolean, label: string, art: string, change: () => void, thumb?: ReactNode) => (
    <label className="os-choice" data-on={on ? "" : undefined}>
      <input type="radio" name={name} checked={on} onChange={change} />
      <span className="os-choice-art" data-art={art} aria-hidden="true">
        {thumb}
      </span>
      <span className="os-choice-label">{label}</span>
    </label>
  );

  return (
    <div className="os-settings">
      <nav className="os-side" aria-label={settingsCopy.nav}>
        <p className="os-side-title">{settingsCopy.nav}</p>
        <ul>
          {SECTIONS.map(({ id, label, Icon }) => (
            <li key={id}>
              <button type="button" className="os-side-item" aria-current={section === id ? "true" : undefined} onClick={() => setSection(id)}>
                <Icon aria-hidden="true" /> {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="os-set-main">
        {section === "apariencia" && (
          <fieldset className="os-set-group">
            <legend>{settingsCopy.appearance}</legend>
            <p className="os-dim">{settingsCopy.appearanceHint}</p>
            <div className="os-choices">
              {choice("appearance", !api.night, settingsCopy.light, "light", () => api.setNight(false), <WallpaperThumb id={api.wallpaper} night={false} />)}
              {choice("appearance", api.night, settingsCopy.dark, "dark", () => api.setNight(true), <WallpaperThumb id={api.wallpaper} night />)}
            </div>
          </fieldset>
        )}

        {section === "fondo" && (
          <fieldset className="os-set-group">
            <legend>{settingsCopy.wallpaper}</legend>
            <p className="os-dim">{settingsCopy.wallpaperHint}</p>
            <div className="os-wall-choices" data-size="lg">
              {WALLPAPERS.map((id) => (
                <label key={id} className="os-wall-choice" data-on={api.wallpaper === id ? "" : undefined}>
                  <input type="radio" name="os-set-wallpaper" value={id} checked={api.wallpaper === id} onChange={() => api.setWallpaper(id)} />
                  <WallpaperThumb id={id} night={api.night} />
                  <span>{osCopy.wallpapers[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {section === "idioma" && (
          <fieldset className="os-set-group">
            <legend>{settingsCopy.language}</legend>
            <p className="os-dim">{settingsCopy.languageHint}</p>
            <div className="os-choices">
              {(["es", "en"] as const satisfies readonly Lang[]).map((l) => (
                <span key={l} className="os-choice-wrap">
                  {choice("language", lang === l, l === "es" ? settingsCopy.es : settingsCopy.en, l, () => switchLang(l))}
                </span>
              ))}
            </div>
          </fieldset>
        )}

        {section === "decoracion" && (
          <fieldset className="os-set-group">
            <legend>{settingsCopy.deco}</legend>
            <p className="os-dim">{settingsCopy.decoHint}</p>
            <div className="os-choices">
              {DECOS.map((d) => (
                <span key={d} className="os-choice-wrap">
                  {choice("deco", activeDeco() === d, decoCopy[d], "deco", () => switchDeco(d), <DecoIcon deco={d} className="os-deco-icon" />)}
                </span>
              ))}
            </div>
          </fieldset>
        )}

        {section === "atajos" && (
          <section className="os-set-group" aria-label={osCopy.shortcutsTitle}>
            <h2 className="os-set-title">{osCopy.shortcutsTitle}</h2>
            <dl className="os-shortcuts">
              {osCopy.shortcuts.map(([keys, what]) => (
                <div key={keys}>
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
