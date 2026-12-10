/**
 * Sonidos del escritorio, sintetizados con Web Audio (sin archivos): abrir, cerrar y minimizar una ventana, un aviso y
 * un clic de interruptor. Empiezan en silencio: el volumen lo sube el visitante en el Centro de Control y se recuerda.
 * El contexto de audio se crea con el primer sonido que suena (siempre tras un gesto del visitante) y, si el navegador
 * no tiene Web Audio, todo queda en silencio sin errores.
 */

export type Cue = "open" | "close" | "minimize" | "notice" | "toggle";

let volume = 0;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

export const getVolume = (): number => volume;

export function setVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (ctx && master) return { ctx, out: master };
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    return { ctx, out: master };
  } catch {
    ctx = null;
    master = null;
    return null;
  }
}

/** Un tono con su envolvente: sube en `attack` y se apaga exponencialmente hasta `t + len`. */
function tone(c: AudioContext, out: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, peak: number, len: number, attack = 0.008) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

/** Un soplo de ruido filtrado que barre de `f0` a `f1` (el de minimizar). */
function swoosh(c: AudioContext, out: AudioNode, t: number, f0: number, f1: number, peak: number, len: number) {
  if (!noise) {
    noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.5), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(f0, t);
  band.frequency.exponentialRampToValueAtTime(f1, t + len);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(band).connect(g).connect(out);
  src.start(t);
  src.stop(t + len + 0.02);
}

export function playCue(cue: Cue): void {
  if (volume <= 0 || typeof window === "undefined" || document.visibilityState !== "visible") return;
  const a = audio();
  if (!a) return;
  const { ctx: c, out } = a;
  if (c.state === "suspended") void c.resume().catch(() => {});
  const t = c.currentTime + 0.005;
  try {
    switch (cue) {
      case "open":
        tone(c, out, t, "sine", 440, 660, 0.16, 0.18);
        tone(c, out, t + 0.01, "triangle", 1320, 1320, 0.025, 0.12);
        break;
      case "close":
        tone(c, out, t, "sine", 620, 360, 0.12, 0.15);
        break;
      case "minimize":
        swoosh(c, out, t, 2400, 420, 0.14, 0.36);
        break;
      case "notice":
        tone(c, out, t, "sine", 880, 880, 0.1, 0.5);
        tone(c, out, t, "triangle", 1760, 1760, 0.018, 0.3);
        tone(c, out, t + 0.1, "sine", 1318.5, 1318.5, 0.09, 0.6);
        break;
      case "toggle":
        tone(c, out, t, "sine", 1600, 1600, 0.06, 0.04, 0.003);
        break;
    }
  } catch {
    // Un nodo que el navegador no admite: el sonido se pierde, el escritorio sigue.
  }
}
