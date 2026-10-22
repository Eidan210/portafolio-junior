/**
 * Simulación de una ejecución del flujo de Preselección (repo `Proyecto_n8n`). Los nombres de los nodos, lo
 * que valida cada uno, el orden y los umbrales del Switch salen del `n8n.json` del repo; las postulaciones y
 * sus puntajes son de ejemplo, porque el flujo real necesita n8n, Gemini y Google Sheets. La terminal lo
 * declara como simulación.
 */
import { liveCopy } from "@/data/ui";
import type { TerminalIO } from "@/live/types";

export type Application = {
  id: string;
  name: string;
  /** Una de las vacantes del prompt de `Analyze document1`. */
  vacancy: string;
  /** Sin PDF adjunto, `Validar Datos` corta el flujo antes de Gemini. */
  pdf: boolean;
  /** Lo que devolvería Gemini, ya limpiado por `Code in JavaScript1`. */
  score: number;
  years: number;
  level: string;
};

/** Una postulación por rama del Switch y una incompleta. */
export const applications: readonly Application[] = [
  { id: "laura", name: "Laura Restrepo", vacancy: "fullstack-node", pdf: true, score: 86, years: 2, level: "Tecnólogo" },
  { id: "andres", name: "Andrés Molina", vacancy: "frontend-junior", pdf: true, score: 68, years: 1, level: "Técnico" },
  { id: "camila", name: "Camila Ortiz", vacancy: "analista-datos", pdf: true, score: 41, years: 0, level: "Técnico" },
  { id: "sin-pdf", name: "Daniel Rojas", vacancy: "backend-junior", pdf: false, score: 0, years: 0, level: "" },
];

/** Las salidas de `Switch1` y el estado que fija cada rama (`Alta1`, `Media1`, `Baja1`). */
export function route(score: number) {
  if (score >= 80) return { branch: "alta", output: "Compatibilidad Alta", state: "RECOMENDADO PARA REVISIÓN PRIORITARIA" } as const;
  if (score >= 60) return { branch: "media", output: "Compatibilidad Media", state: "REVISIÓN MANUAL" } as const;
  return { branch: "baja", output: "Compatibilidad Baja", state: "REVISIÓN SECUNDARIA" } as const;
}

const STEP_MS = 260;

export async function simulateApplication(app: Application, io: TerminalIO): Promise<void> {
  const t = liveCopy.n8n;
  // `ticket` de `Edit Fields2`: TF-<año>-<id de la ejecución>.
  const ticket = `TF-${new Date().getFullYear()}-${1000 + Math.floor(Math.random() * 9000)}`;
  const step = async (ok: boolean, node: string, detail: string) => {
    await new Promise((resolve) => setTimeout(resolve, STEP_MS));
    if (io.closed) return false;
    io.write(`${ok ? "✔" : "✘"} ${node} — ${detail}\n`);
    return true;
  };

  io.write(`${t.header}\n`);
  io.write(`POST /webhook/postularse · ${app.name} · ${app.vacancy} · ${app.pdf ? `CV-${app.name.split(" ").join("-")}.pdf` : t.noAttachment}\n`);

  if (!app.pdf) {
    if (!(await step(false, "Validar Datos", t.missingPdf))) return;
    if (!(await step(false, "Stop and Error - Validacion", "«Faltan datos obligatorios o no se adjuntó la hoja de vida en PDF.»"))) return;
    io.write(`${t.stopped}\n`);
    return;
  }

  const { branch, output, state } = route(app.score);
  const steps: [string, string][] = [
    ["Validar Datos", t.validated],
    ["Get row(s) in sheet → If", t.newApplication],
    ["Respond to Webhook", t.responded],
    ["Code in JavaScript2", t.recoverPdf],
    ["Analyze document1", t.analyze(app.vacancy)],
    ["Code in JavaScript1", t.parsed(app.score, app.years, app.level)],
    ["Switch1", `${app.score} ${t.rule[branch]} → ${output}: ${state}`],
    ["Normalizacion1", t.normalized],
    ["Append or update row in sheet", t.row(ticket)],
    ["Confirmacion Candidato", t.mailCandidate(app.name, ticket)],
    ["Notificacion RRHH", t.mailHr],
    ["Enviar a Telegram", `🚨 Nueva Postulación Recibida · Score ${app.score}%`],
  ];
  for (const [node, detail] of steps) {
    if (!(await step(true, node, detail))) return;
  }
  io.write(`${t.end}\n`);
}
