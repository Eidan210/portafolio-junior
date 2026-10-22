/** Contrato entre la terminal en vivo y los programas que ejecuta. */

/** Lo que un programa puede hacer con la terminal. */
export type TerminalIO = {
  write(text: string): void;
  /** La siguiente línea del visitante; `undefined` si la terminal se cierra o se reinicia (fin de la entrada). */
  readLine(): Promise<string | undefined>;
  /** `true` cuando la terminal se cerró o se reinició: una simulación con pausas termina en vez de seguir. */
  readonly closed: boolean;
};

/** Código real del repo (Java compilado con TeaVM o Python con Pyodide) o una simulación declarada. */
export type LiveKind = "java" | "python" | "simulation";

/** Qué explica la terminal sobre lo que ejecuta: cada simulación cuenta por qué lo es. */
export type LiveAbout = "java" | "python" | "race" | "n8n";

export type LiveCommand = {
  /** Lo que se escribe, y se ve, en la terminal. */
  command: string;
  run(io: TerminalIO): Promise<void>;
};

export type LiveProgram = {
  kind: LiveKind;
  about: LiveAbout;
  /** Comandos que entiende la terminal; con `autostart`, el primero arranca al abrirla. */
  commands: readonly LiveCommand[];
  autostart: boolean;
  /** Descarga lo pesado (Pyodide, el JS compilado) mientras la terminal se abre. */
  preload(): Promise<void>;
};
