/**
 * El escritorio a pantalla completa, sin la escena: `?escritorio=1` (con `&app=terminal|proyectos|notas|correo|github|
 * acerca|ajustes` para abrir una app y `&cmd=…` para que la Terminal ejecute una orden). Es un enlace compartible al
 * escritorio y lo que usan las capturas y las pruebas; «Salir» vuelve al portafolio normal. `&desde=x,y` (fracciones
 * del ancho y del alto) hace la entrada con el zoom que sale de ese punto, como al pulsar un monitor de la escena.
 */
import { useCallback, useState } from "react";
import { readNight, writeNight } from "@/scene/night";
import Escritorio from "./Escritorio";
import type { AppId } from "./wm.ts";

const APPS: readonly AppId[] = ["proyectos", "terminal", "notas", "correo", "github", "acerca", "ajustes"];

export default function Standalone() {
  const params = new URLSearchParams(window.location.search);
  const asked = params.get("app");
  const app = APPS.find((a) => a === asked);
  const cmd = params.get("cmd") ?? undefined;
  const [origin] = useState(() => {
    const [fx = NaN, fy = NaN] = (params.get("desde") ?? "").split(",").map(Number);
    return Number.isFinite(fx) && Number.isFinite(fy) ? { x: fx * window.innerWidth, y: fy * window.innerHeight } : null;
  });
  const [night, setNight] = useState(readNight);

  const onNight = useCallback((next: boolean) => {
    setNight(next);
    writeNight(next);
  }, []);

  const onLeave = useCallback(() => {
    const url = new URL(window.location.href);
    for (const k of ["escritorio", "app", "cmd", "desde"]) url.searchParams.delete(k);
    window.location.assign(url);
  }, []);

  return <Escritorio {...(app ? { initialApp: app } : {})} {...(cmd && app === "terminal" ? { initialCommand: cmd } : {})} origin={origin} night={night} onNight={onNight} onLeave={onLeave} />;
}
