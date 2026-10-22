/**
 * Programas Python de los repos ejecutados tal cual con Pyodide (CPython compilado a WebAssembly). El
 * núcleo de Pyodide se sirve desde `pyodide/` del propio sitio (ver `vite.config.ts`) y solo se descarga
 * la primera vez que se abre la terminal de un proyecto en Python.
 *
 * `input()` espera lo que escribe el visitante con `run_sync`, que suspende Python sin bloquear la página
 * (JSPI). En navegadores sin JSPI, cada `input()` pide la respuesta con `window.prompt`.
 */
import type { PyodideAPI } from "pyodide";
import tabulateWheel from "@/live/python/tabulate-0.10.0-py3-none-any.whl?url";
import type { TerminalIO } from "@/live/types";

const sources = {
  campustech: import.meta.glob<string>("./python/campustech/*", { query: "?raw", import: "default" }),
  gastos: import.meta.glob<string>("./python/gastos/*", { query: "?raw", import: "default" }),
};

export type PythonProgramId = keyof typeof sources;

/** Lo que ejecuta cada programa: lo mismo que `python <script>` en la carpeta del repo. */
const HELPERS = `
import builtins, os, runpy, sys
import js
from pyodide.ffi import run_sync

def _leer_linea(prompt=""):
    if prompt:
        sys.stdout.write(str(prompt))
    sys.stdout.flush()
    linea = run_sync(js.__terminalPython.readLine())
    if linea is None:
        raise SystemExit(0)  # la terminal se cerró o se reinició: el programa termina
    return linea

def ejecutar_programa(carpeta, script, esperar_con_run_sync):
    os.chdir(carpeta)
    # Cada ejecución arranca de cero: sin los módulos del programa en caché.
    for nombre, modulo in list(sys.modules.items()):
        if (getattr(modulo, "__file__", None) or "").startswith(carpeta):
            del sys.modules[nombre]
    sys.path.insert(0, carpeta)
    input_original = builtins.input
    if esperar_con_run_sync:
        builtins.input = _leer_linea
    try:
        runpy.run_path(script, run_name="__main__")
    except SystemExit:
        pass
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
        builtins.input = input_original
        sys.path.remove(carpeta)
`;

const hasJspi = () => typeof (WebAssembly as { Suspending?: unknown }).Suspending === "function";

let pyodide: Promise<PyodideAPI> | null = null;

function loadPython(): Promise<PyodideAPI> {
  pyodide ??= (async () => {
    const base = new URL("pyodide/", document.baseURI).href;
    const { loadPyodide } = (await import(/* @vite-ignore */ `${base}pyodide.mjs`)) as typeof import("pyodide");
    const py = await loadPyodide({ indexURL: base });
    // tabulate es la única dependencia de los programas: la rueda oficial de PyPI, sin red extra.
    const wheel = await (await fetch(tabulateWheel)).arrayBuffer();
    const sitePackages = py.runPython("import sysconfig; sysconfig.get_paths()['purelib']") as string;
    py.unpackArchive(wheel, "wheel", { extractDir: sitePackages });
    py.runPython(HELPERS);
    return py;
  })();
  // Si falla la descarga, el siguiente intento empieza de nuevo en vez de quedarse con el error.
  pyodide.catch(() => {
    pyodide = null;
  });
  return pyodide;
}

export async function preloadPython(): Promise<void> {
  await loadPython();
}

export async function runPython(id: PythonProgramId, script: string, io: TerminalIO): Promise<void> {
  const py = await loadPython();
  const carpeta = `/home/pyodide/${id}`;
  // Archivos frescos en cada ejecución: los datos vuelven a ser los del repo.
  py.FS.mkdirTree(carpeta);
  for (const [path, load] of Object.entries(sources[id])) {
    py.FS.writeFile(`${carpeta}/${path.split("/").pop()}`, await load());
  }

  const decoder = new TextDecoder();
  let pendiente = ""; // lo último impreso sin salto de línea: el texto del prompt de respaldo
  const salida = {
    isatty: true,
    write(buffer: Uint8Array) {
      const text = decoder.decode(buffer, { stream: true });
      pendiente = (pendiente + text).split("\n").pop() ?? "";
      io.write(text);
      return buffer.length;
    },
  };
  py.setStdout(salida);
  py.setStderr(salida);

  const jspi = hasJspi();
  if (jspi) {
    (globalThis as typeof globalThis & { __terminalPython?: unknown }).__terminalPython = { readLine: () => io.readLine() };
  } else {
    py.setStdin({
      stdin: () => {
        const linea = window.prompt(pendiente.trim() || "input()");
        if (linea === null) return null; // Cancelar: fin de la entrada
        io.write(`${linea}\n`);
        pendiente = "";
        return `${linea}\n`;
      },
    });
  }

  const ejecutar = py.globals.get("ejecutar_programa") as {
    (carpeta: string, script: string, conRunSync: boolean): void;
    callPromising(carpeta: string, script: string, conRunSync: boolean): Promise<void>;
    destroy(): void;
  };
  try {
    if (jspi) await ejecutar.callPromising(carpeta, script, true);
    else ejecutar(carpeta, script, false);
  } catch (error) {
    // Un error de Python llega con su traceback, como en una terminal.
    io.write(`${error instanceof Error ? error.message : String(error)}\n`);
  } finally {
    ejecutar.destroy();
  }
}
