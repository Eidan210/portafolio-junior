/**
 * Día o noche en la escena 3D: la preferencia del visitante (se guarda y se recuerda). Por defecto, de día.
 * El interruptor vive en el dock; `SceneStage` lleva el valor al mundo y a `html[data-scene-night]` (el CSS oscurece
 * lo que rodea al lienzo: el fondo del hero, la pista de uso y la pantalla de carga).
 */
import { readPref, writePref } from "@/lib/storage";

const KEY = "scene.night";

export const readNight = (): boolean => readPref<boolean>(KEY, false) === true;

export const writeNight = (on: boolean): void => writePref(KEY, on);
