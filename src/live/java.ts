/**
 * Programas Java de los repos compilados a JavaScript con TeaVM (`tools/live/build.sh`). Son el código del
 * repo sin cambios: hablan con la terminal por `globalThis.__terminal` (escribir, pedir una línea y avisar
 * que terminaron) y TeaVM suspende el programa mientras espera lo que escribe el visitante.
 */
import type { TerminalIO } from "@/live/types";

type JavaModule = { main: (args: string[]) => void };

const loaders = {
  cajero: () => import("@/live/java/cajero.js"),
  cafeteria: () => import("@/live/java/cafeteria.js"),
} satisfies Record<string, () => Promise<JavaModule>>;

export type JavaProgramId = keyof typeof loaders;

export async function preloadJava(id: JavaProgramId): Promise<void> {
  await loaders[id]();
}

/** Ejecuta `main(args)` y resuelve cuando el programa termina (o la terminal le corta la entrada). */
export async function runJava(id: JavaProgramId, args: string[], io: TerminalIO): Promise<void> {
  const { main } = await loaders[id]();
  await new Promise<void>((resolve) => {
    (globalThis as typeof globalThis & { __terminal?: unknown }).__terminal = {
      write: (text: string) => io.write(text),
      readLine: () => io.readLine(),
      exit: resolve,
    };
    main(args);
  });
}
