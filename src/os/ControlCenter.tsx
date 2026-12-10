/**
 * Centro de Control: un panel de vidrio que se despliega desde la barra de menú con los ajustes rápidos del escritorio.
 * Todo funciona de verdad: el modo oscuro cambia el escritorio y la escena 3D, «No molestar» retira los avisos y no deja
 * entrar más, el brillo oscurece la pantalla con un velo, el volumen suena (Web Audio, empieza en silencio) y el fondo se
 * elige entre los tres paisajes, con su miniatura de día o de noche.
 *
 * Es un `role="dialog"` no modal: al abrirse el foco entra en él, Esc lo cierra (y devuelve el foco al botón de la barra
 * sin llegar al escritorio) y un clic fuera también. Los interruptores son `role="switch"`, los deslizadores son
 * `<input type="range">` y el selector de fondo, botones de radio: el teclado funciona sin código propio.
 */
import { Moon, MoonStar, Sun, SunDim, Volume1, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { osCopy } from "@/data/os-copy";
import { MIN_BRIGHTNESS } from "./prefs";
import { playCue } from "./sound";
import type { OsApi } from "./types";
import { WALLPAPERS } from "./wallpapers";
import { WallpaperThumb } from "./Wallpaper";

export const CC_ID = "os-cc";

export function ControlCenter({ api, onClose }: { api: OsApi; onClose: (refocus: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const lastVolume = useRef(api.volume > 0 ? api.volume : 60);

  // Al abrirse, el foco entra al primer control.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  }, []);

  // Un clic fuera lo cierra (salvo en su propio botón de la barra, que ya lo alterna).
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || ref.current?.contains(t) || t.closest?.("[data-cc-toggle]")) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [onClose]);

  const setVolume = (v: number) => {
    if (v > 0) lastVolume.current = v;
    api.setVolume(v);
  };

  const VolumeIcon = api.volume === 0 ? VolumeX : api.volume < 50 ? Volume1 : Volume2;
  // Lo lleno de la píldora (0 a 1): `os-cc-slider::before` lo convierte en ancho.
  const fill = (v: number, lo: number, hi: number) => ({ "--f": Math.min(1, Math.max(0, (v - lo) / (hi - lo))).toFixed(4) }) as CSSProperties;

  return (
    <div
      ref={ref}
      id={CC_ID}
      className="os-cc"
      role="dialog"
      aria-label={osCopy.controlCenter}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose(true);
      }}
    >
      <div className="os-cc-row">
        <button type="button" role="switch" aria-checked={api.night} className="os-cc-tile" onClick={() => api.setNight(!api.night)}>
          <span className="os-cc-ico" aria-hidden="true">{api.night ? <Moon /> : <Sun />}</span>
          <span className="os-cc-text">
            <strong>{osCopy.ccDark}</strong>
            <small>{api.night ? osCopy.ccOn : osCopy.ccOff}</small>
          </span>
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={api.dnd}
          className="os-cc-tile"
          onClick={() => api.setDnd(!api.dnd)}
        >
          <span className="os-cc-ico" aria-hidden="true">
            <MoonStar />
          </span>
          <span className="os-cc-text">
            <strong>{osCopy.ccDnd}</strong>
            <small>{api.dnd ? osCopy.ccOn : osCopy.ccOff}</small>
          </span>
        </button>
      </div>

      <div className="os-cc-block">
        <label className="os-cc-label" htmlFor="os-cc-brightness">
          {osCopy.ccDisplay}
        </label>
        <div className="os-cc-slider" style={fill(api.brightness, MIN_BRIGHTNESS, 100)}>
          <SunDim aria-hidden="true" />
          <input
            id="os-cc-brightness"
            type="range"
            min={MIN_BRIGHTNESS}
            max={100}
            step={1}
            value={api.brightness}
            aria-label={osCopy.ccBrightness}
            aria-valuetext={`${api.brightness} %`}
            onChange={(e) => api.setBrightness(Number(e.currentTarget.value))}
          />
        </div>
      </div>

      <div className="os-cc-block">
        <label className="os-cc-label" htmlFor="os-cc-volume">
          {osCopy.ccSound}
        </label>
        <div className="os-cc-slider" style={fill(api.volume, 0, 100)}>
          <button
            type="button"
            className="os-cc-mute"
            aria-pressed={api.volume === 0}
            aria-label={api.volume === 0 ? osCopy.ccUnmute : osCopy.ccMute}
            title={api.volume === 0 ? osCopy.ccUnmute : osCopy.ccMute}
            onClick={() => {
              setVolume(api.volume === 0 ? lastVolume.current : 0);
            }}
          >
            <VolumeIcon aria-hidden="true" />
          </button>
          <input
            id="os-cc-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={api.volume}
            aria-label={osCopy.ccVolume}
            aria-valuetext={`${api.volume} %`}
            onChange={(e) => setVolume(Number(e.currentTarget.value))}
            // Al soltar, un clic de muestra con el volumen elegido.
            onPointerUp={() => playCue("toggle")}
            onKeyUp={(e) => e.key.startsWith("Arrow") && playCue("toggle")}
          />
        </div>
      </div>

      <fieldset className="os-cc-block os-cc-walls">
        <legend className="os-cc-label">{osCopy.ccWallpaper}</legend>
        <div className="os-wall-choices">
          {WALLPAPERS.map((id) => (
            <label key={id} className="os-wall-choice" data-on={api.wallpaper === id ? "" : undefined}>
              <input type="radio" name="os-cc-wallpaper" value={id} checked={api.wallpaper === id} onChange={() => api.setWallpaper(id)} />
              <WallpaperThumb id={id} night={api.night} />
              <span>{osCopy.wallpapers[id]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** El icono del Centro de Control en la barra: dos interruptores, como en macOS. */
export function ControlGlyph() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="os-cc-glyph">
      <rect x="1.4" y="2.3" width="13.2" height="5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="11.9" cy="4.8" r="1.35" fill="currentColor" />
      <rect x="1.4" y="8.7" width="13.2" height="5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="4.1" cy="11.2" r="1.35" fill="currentColor" />
    </svg>
  );
}
