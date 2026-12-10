/**
 * Qué contenido lleva cada aplicación. Lo comparten las ventanas del escritorio y las pantallas completas del móvil: una
 * app es la misma en los dos, solo cambia el marco que la rodea.
 */
import { memo } from "react";
import { osApps, termCopy } from "@/data/os-copy";
import { projectById } from "@/data/projects";
import { About } from "./apps/About";
import { Finder } from "./apps/Finder";
import { GitHubApp } from "./apps/GitHubApp";
import { Mail } from "./apps/Mail";
import { Notes } from "./apps/Notes";
import { Settings } from "./apps/Settings";
import { Sheet } from "./apps/Sheet";
import { Terminal } from "./Terminal";
import type { OsApi } from "./types.ts";
import type { AppId } from "./wm.ts";

export type TerminalCommand = { n: number; text: string };

export function appTitle(app: AppId, arg?: string): string {
  if (app === "ficha") return (arg && projectById(arg)?.title) || osApps.ficha;
  if (app === "terminal") return `${termCopy.user} — zsh`;
  return osApps[app];
}

function AppBodyImpl({ app, arg, api, command }: { app: AppId; arg?: string; api: OsApi; command: TerminalCommand | null }) {
  switch (app) {
    case "proyectos":
      return <Finder api={api} />;
    case "ficha":
      return <Sheet id={arg} api={api} />;
    case "terminal":
      return <Terminal api={api} command={command} />;
    case "notas":
      return <Notes api={api} arg={arg} />;
    case "correo":
      return <Mail />;
    case "acerca":
      return <About api={api} />;
    case "github":
      return <GitHubApp />;
    case "ajustes":
      return <Settings api={api} arg={arg} />;
  }
}

/** Memoizado: arrastrar una ventana repinta el escritorio a cada cuadro, pero el contenido de las apps no cambia. */
export const AppBody = memo(AppBodyImpl);
