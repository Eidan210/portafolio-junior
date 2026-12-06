/**
 * Guiño oculto por palabra: escribir una palabra (p. ej. «arthur») en cualquier parte de la página, sin foco en un
 * campo de formulario. `typedWordStep` es la máquina de estados pura (se testea con `node --test`) y `useTypedWord`
 * la conecta al teclado. Misma idea que el código Konami (`@/lib/konami`).
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { isTypingTarget } from "./konami.ts";

/** Avanza un paso: `done` es true solo con la última letra; una letra equivocada reinicia (o cuenta como primera). */
export function typedWordStep(progress: number, key: string, word: string): { progress: number; done: boolean } {
  if (key.length !== 1) return { progress, done: false }; // Shift, flechas… no rompen la palabra
  const k = key.toLowerCase();
  const target = word[progress]?.toLowerCase();
  if (target !== undefined && k === target) {
    const next = progress + 1;
    return next === word.length ? { progress: 0, done: true } : { progress: next, done: false };
  }
  return { progress: k === word[0]?.toLowerCase() ? 1 : 0, done: false };
}

export function useTypedWord(word: string, onTrigger: () => void): void {
  const ref = useRef(onTrigger);
  useLayoutEffect(() => {
    ref.current = onTrigger;
  });

  useEffect(() => {
    let progress = 0;
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      const r = typedWordStep(progress, e.key, word);
      progress = r.progress;
      if (r.done) ref.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [word]);
}
