// Voz y sonido de la sala, solo si quien visita los activa: la voz la pone el navegador y los aplausos se sintetizan.
import { ingles } from "./idioma.js";

let ctx = null, ruido = null; export const sonido = { si: false, volumen: 1 };
function abre() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); if (!ruido) { ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return ctx; }
export function activa(v) { sonido.si = v; try { if (v) abre(); else { ctx?.suspend(); speechSynthesis?.cancel(); } } catch { /* sin audio, sigue en silencio */ } }
const sale = (g) => { const m = ctx.createGain(); m.gain.value = sonido.volumen; g.connect(m).connect(ctx.destination); };
export function golpe() { if (!sonido.si) return; try { abre(); const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.7); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1); o.connect(g); sale(g); o.start(t); o.stop(t + 1.2); } catch { /* nada */ } }
export function clic() { if (!sonido.si) return; try { abre(); const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 1700; g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.04); o.connect(g); sale(g); o.start(t); o.stop(t + 0.05); } catch { /* nada */ } }
/** Aplausos: palmas sueltas de ruido filtrado, muchas al principio y cada vez menos. */
export function aplausos(s = 2.6) { if (!sonido.si) return; try { abre(); const t0 = ctx.currentTime, m = ctx.createGain(); m.gain.value = 0.16; sale(m); for (let i = 0; i < s * 60; i++) { const k = Math.random(), t = t0 + k * s, b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = ruido; f.type = "bandpass"; f.frequency.value = 900 + Math.random() * 1500; f.Q.value = 1.1; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * Math.min(1, k * 7) * (1 - k * 0.8), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); b.connect(f).connect(g).connect(m); b.start(t, Math.random()); b.stop(t + 0.07); } } catch { /* nada */ } }
/** El redoble antes del estreno y el acorde con el que cae el aparato. */
export function estreno() {
  if (!sonido.si) return; try { abre(); const t = ctx.currentTime, m = ctx.createGain(); m.gain.value = 0.5; sale(m); const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = ruido; f.type = "lowpass"; f.frequency.setValueAtTime(90, t); f.frequency.exponentialRampToValueAtTime(900, t + 1); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 1); g.gain.linearRampToValueAtTime(0, t + 1.06); b.connect(f).connect(g).connect(m); b.start(t); b.stop(t + 1.1);
    [65.4, 130.8, 196, 261.6, 329.6, 392, 523.2].forEach((n, i) => { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = i < 2 ? "sawtooth" : "triangle"; o.frequency.value = n; q.gain.setValueAtTime(0.0001, t + 1.05); q.gain.exponentialRampToValueAtTime(i < 2 ? 0.06 : 0.11, t + 1.1 + i * 0.05); q.gain.exponentialRampToValueAtTime(0.0001, t + 5.2); o.connect(q).connect(m); o.start(t + 1.05); o.stop(t + 5.3); }); } catch { /* nada */ }
}
/** Dice la frase en español. Devuelve null si no hay voz, o una promesa que termina con ella. */
export function dice(txt) {
  if (!sonido.si || !("speechSynthesis" in window)) return null; const V = speechSynthesis.getVoices(), v = V.find((q) => (ingles ? /^en[-_]US/i : /^es[-_](CO|MX|US|419)/i).test(q.lang)) ?? V.find((q) => (ingles ? /^en/i : /^es/i).test(q.lang)); if (!v) return null;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.voice = v; u.lang = v.lang; u.rate = 1.06; u.volume = sonido.volumen; return new Promise((ok) => { u.onend = u.onerror = () => ok(); speechSynthesis.speak(u); });
}
export const calla = () => { try { speechSynthesis?.cancel(); } catch { /* nada */ } };
