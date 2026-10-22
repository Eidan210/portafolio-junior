/**
 * Qué ejecuta la terminal en vivo de cada proyecto (por `Project.id`). Java y Python son el código del
 * repo; la condición de carrera y el flujo de n8n son simulaciones y la terminal lo dice (el navegador no
 * tiene hilos que corran a la vez, y el flujo necesita n8n, Gemini y Google Sheets).
 */
import { liveCopy } from "@/data/ui";
import { preloadJava, runJava } from "@/live/java";
import { applications, simulateApplication } from "@/live/n8n";
import { preloadPython, runPython } from "@/live/python";
import { simulateRaceAsync } from "@/live/race";
import type { RaceMode } from "@/live/race";
import type { LiveProgram, TerminalIO } from "@/live/types";

const THREADS = 5;
const DEPOSITS = 100_000;

/** Imprime lo mismo que el `Main` del repo (Esperado / Real) para la versión simulada de `depositar()`. */
async function simulate(mode: RaceMode, io: TerminalIO) {
  io.write(`${liveCopy.raceHeader(THREADS, DEPOSITS)}\n`);
  const r = await simulateRaceAsync(mode, { threads: THREADS, depositsPerThread: DEPOSITS });
  io.write(`Esperado: ${r.expected}\nReal: ${r.real}\n`);
  if (mode === "atomicinteger") io.write(`${liveCopy.raceRetries(r.casRetries)}\n`);
}

export const livePrograms: Record<string, LiveProgram> = {
  preseleccion: {
    kind: "simulation",
    about: "n8n",
    autostart: false,
    preload: async () => {},
    commands: applications.map((app) => ({ command: `postular ${app.id}`, run: (io: TerminalIO) => simulateApplication(app, io) })),
  },
  "taller-java": {
    kind: "java",
    about: "java",
    autostart: true,
    preload: () => preloadJava("cajero"),
    commands: [{ command: "java -cp target/classes com.mycompany.cajero.Cajero", run: (io) => runJava("cajero", [], io) }],
  },
  cafeteria: {
    kind: "java",
    about: "java",
    autostart: true,
    preload: () => preloadJava("cafeteria"),
    commands: [
      { command: "java -cp target/classes org.example.Main", run: (io) => runJava("cafeteria", ["Main"], io) },
      { command: "java -cp target/classes org.example.PatronesPrueba", run: (io) => runJava("cafeteria", ["PatronesPrueba"], io) },
    ],
  },
  carrera: {
    kind: "simulation",
    about: "race",
    autostart: false,
    preload: async () => {},
    commands: [
      { command: "simular sin-proteccion", run: (io) => simulate("sin-proteccion", io) },
      { command: "simular synchronized", run: (io) => simulate("synchronized", io) },
      { command: "simular atomicinteger", run: (io) => simulate("atomicinteger", io) },
    ],
  },
  campustech: {
    kind: "python",
    about: "python",
    autostart: true,
    preload: preloadPython,
    commands: [{ command: "python menu.py", run: (io) => runPython("campustech", "menu.py", io) }],
  },
  gastos: {
    kind: "python",
    about: "python",
    autostart: true,
    preload: preloadPython,
    commands: [{ command: "python proyecto_python.py", run: (io) => runPython("gastos", "proyecto_python.py", io) }],
  },
};
