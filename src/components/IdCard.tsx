/**
 * Carnet de desarrollador de la sección «Sobre mí»: cuelga de un clavo con un cordón en V y oscila despacio;
 * al entrar en pantalla cae con un rebote, y al pulsarlo gira (como una tarjeta real) para enseñar la ficha
 * técnica por detrás. Todo el movimiento es `transform` u `opacity`, sin filtros ni desenfoque; los estilos
 * están en `@/styles/idcard.css` y los toques de temporada, en `@/styles/xmas.css`.
 *
 * Los datos salen de `profile` y `profileCode`: nada de números de carnet ni logos que lo hagan parecer oficial.
 * El giro lo pide un <button> real con `aria-pressed`; pulsar la tarjeta es solo una comodidad con el ratón.
 */
import { motion, useReducedMotionConfig } from "motion/react";
import { Download, MapPin, RotateCw } from "lucide-react";
import { useState } from "react";
import type { MouseEvent } from "react";
import { profile, profileCode } from "@/data/profile";
import { idCardCopy } from "@/data/ui";
import { GitHubIcon } from "@/components/icons";
import { cowboySvg, useWestern } from "@/lib/western";

/** Barras del código decorativo: anchos fijos (px de un viewBox de 120), sin significado. */
const BARS = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2, 2, 3, 1] as const;

function Barcode() {
  let x = 0;
  const rects = BARS.map((w, i) => {
    const bar = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={14} /> : null;
    x += w + 1.5;
    return bar;
  });
  return (
    <svg className="idcard-barcode" viewBox={`0 0 ${x} 14`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {rects}
    </svg>
  );
}

/** Botón de giro: vive dentro de cada cara, así gira con la tarjeta y siempre queda en su esquina. */
function FlipButton({ flipped, onFlip }: { flipped: boolean; onFlip: () => void }) {
  return (
    <button
      type="button"
      className="idcard-flipbtn"
      aria-pressed={flipped}
      aria-label={flipped ? idCardCopy.flipToFront : idCardCopy.flipToBack}
      onClick={(e) => {
        e.stopPropagation();
        onFlip();
      }}
    >
      <RotateCw className="size-4" aria-hidden="true" />
    </button>
  );
}

const showValue = (value: string | number | boolean) => (typeof value === "boolean" ? (value ? idCardCopy.yes : idCardCopy.no) : String(value));

export function IdCard() {
  const reduce = useReducedMotionConfig();
  const western = useWestern();
  const [flipped, setFlipped] = useState(false);
  const toggle = () => setFlipped((f) => !f);
  // Los enlaces del reverso no deben girar la tarjeta al pulsarlos.
  const keep = (e: MouseEvent) => e.stopPropagation();

  return (
    <div className="idcard-scene" role="group" aria-label={idCardCopy.label}>
      {/* Caída al entrar en pantalla: un muelle poco amortiguado que gira el conjunto alrededor del clavo. */}
      <motion.div
        className="idcard-drop"
        style={{ transformOrigin: "50% 7px" }}
        initial={{ rotate: reduce ? 0 : -9, opacity: reduce ? 1 : 0 }}
        whileInView={{ rotate: 0, opacity: 1 }}
        viewport={{ once: true, margin: "-12% 0px" }}
        transition={{ type: "spring", stiffness: 55, damping: 5.5, mass: 1, opacity: { duration: 0.3 } }}
      >
        <div className="idcard-swing">
          <svg className="idcard-cord" viewBox="0 0 304 64" aria-hidden="true" focusable="false">
            <path d="M152 7 L140 58 M152 7 L164 58" />
            <rect className="idcard-clip" x="137" y="54" width="30" height="12" rx="3" />
            <circle className="idcard-pin" cx="152" cy="7" r="5" />
          </svg>

          {/* Pulsar la tarjeta gira como comodidad con el ratón; el botón `idcard-flipbtn` (uno por cara, para que gire con ella) cubre el teclado y los lectores. */}
          <div className="idcard" data-flipped={flipped} onClick={toggle}>
            <div className="idcard-flip">
              {/* Easter egg «arthur»: sombrero de vaquero en la esquina; gira con el carnet y no se ve por detrás. */}
              {western && <img className="idcard-cowboy" src={`data:image/svg+xml,${encodeURIComponent(cowboySvg(true))}`} alt="" aria-hidden="true" draggable={false} />}
              <div className="idcard-face idcard-front" aria-hidden={flipped} inert={flipped}>
                <div className="idcard-top">
                  <span className="idcard-slot" aria-hidden="true" />
                  <span className="font-pixel text-[0.7rem] tracking-[0.14em] text-claude-light uppercase">{idCardCopy.header}</span>
                </div>

                <div className="idcard-photo">
                  <img src="./img/eidan.webp" alt={idCardCopy.photoAlt} width={470} height={627} decoding="async" className="size-full object-cover object-[50%_18%]" />
                  <span className="idcard-sheen" aria-hidden="true" />
                  <span className="idcard-corner tl" aria-hidden="true" />
                  <span className="idcard-corner tr" aria-hidden="true" />
                  <span className="idcard-corner bl" aria-hidden="true" />
                  <span className="idcard-corner br" aria-hidden="true" />
                </div>

                <div className="idcard-info">
                  <p className="font-display text-lg leading-tight font-extrabold text-fg">{profile.name}</p>
                  <p className="mt-0.5 text-sm font-semibold text-claude-light">{profile.role}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                    <MapPin className="size-3.5 shrink-0 text-subtle" aria-hidden="true" />
                    {profile.location}
                  </p>
                  <p className="mt-1.5 flex items-start gap-2 text-xs leading-snug text-muted">
                    <span className="relative mt-1 flex size-2 shrink-0" aria-hidden="true">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-olive-light opacity-70" />
                      <span className="relative inline-flex size-2 rounded-full bg-olive-light" />
                    </span>
                    {profile.availability}
                  </p>
                  <div className="idcard-foot">
                    <Barcode />
                    <span className="font-mono text-[0.7rem] text-subtle">@{profile.githubUser}</span>
                  </div>
                </div>
                <FlipButton flipped={flipped} onFlip={toggle} />
              </div>

              <div className="idcard-face idcard-back" aria-hidden={!flipped} inert={!flipped}>
                <div className="idcard-top">
                  <span className="idcard-slot" aria-hidden="true" />
                  <span className="font-pixel text-[0.7rem] tracking-[0.14em] text-claude-light uppercase">{idCardCopy.backTitle}</span>
                </div>
                <dl className="idcard-sheet">
                  {profileCode.map((entry) => (
                    <div key={entry.key} className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-2">
                      <dt className="text-xs text-subtle">{entry.label}</dt>
                      <dd className="flex items-center gap-1.5 text-right font-display text-sm font-bold text-fg tabular-nums">
                        {entry.live && (
                          <span className="relative flex size-2 shrink-0" aria-hidden="true">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-olive-light opacity-70" />
                            <span className="relative inline-flex size-2 rounded-full bg-olive-light" />
                          </span>
                        )}
                        {showValue(entry.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="idcard-links">
                  <a href={profile.cv} download onClick={keep} className="btn btn-ghost !min-h-10 !px-3.5 !text-sm">
                    <Download className="size-4" aria-hidden="true" /> {idCardCopy.cv}
                  </a>
                  <a href={profile.github} target="_blank" rel="noreferrer" onClick={keep} className="btn btn-ghost !min-h-10 !px-3.5 !text-sm">
                    <GitHubIcon className="size-4" /> {idCardCopy.github}
                  </a>
                </div>
                <FlipButton flipped={flipped} onFlip={toggle} />
              </div>
            </div>

          </div>
        </div>
      </motion.div>
      <p className="idcard-hint" aria-hidden="true">
        {idCardCopy.hint}
      </p>
    </div>
  );
}
