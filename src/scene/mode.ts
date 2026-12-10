/**
 * ¿Se muestra la escena 3D en el hero? Una sola decisión para toda la app.
 *
 * Se muestra si el visitante no la apagó (es la misma preferencia «Clawd en 3D» del menú de Buddy, `@/lib/clawd3d`),
 * el navegador tiene WebGL 2 con aceleración (un render por software haría la página lenta, así que se descarta), no
 * pidió ahorro de datos y WebGL no falló al crear la escena en esta sesión. En cualquier otro caso el hero es el de siempre.
 * Una vez montada, la escena no se retira ni baja de calidad por ir lenta (si no llega al ritmo, solo baja un poco su
 * resolución interna, ver `governor.ts`).
 *
 * `?escena=1` fuerza la escena aunque el render sea por software (capturas y pruebas); `?escena=0` la apaga.
 */
import { useSyncExternalStore } from "react";
import { useClawd3d } from "@/lib/clawd3d";

export type SceneSupport = { ok: boolean };

const FAILED_KEY = "scene.failed";
let support: SceneSupport | null = null;

export function sceneSupport(): SceneSupport {
  if (support) return support;
  const param = new URLSearchParams(location.search).get("escena");
  if (param === "0") return (support = { ok: false });
  const forced = param === "1";
  let webgl2 = false;
  let software = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      webgl2 = true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "") : "";
      software = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(renderer);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    webgl2 = false;
  }
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  support = { ok: forced ? webgl2 : webgl2 && !software && !saveData };
  return support;
}

let failed = false;
try {
  failed = sessionStorage.getItem(FAILED_KEY) === "1";
} catch {
  /* sin sessionStorage: se reintenta en cada carga */
}
const listeners = new Set<() => void>();

/** WebGL falló al crear la escena: el hero vuelve al clásico durante el resto de la sesión. */
export function markSceneFailed(): void {
  if (failed) return;
  failed = true;
  try {
    sessionStorage.setItem(FAILED_KEY, "1");
  } catch {
    /* ignorado */
  }
  listeners.forEach((l) => l());
}

export function useSceneMode(): boolean {
  const pref = useClawd3d();
  const hasFailed = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => failed,
    () => false,
  );
  return pref && !hasFailed && sceneSupport().ok;
}
