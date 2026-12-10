/**
 * Iconos del escritorio: cada aplicación es un cuadrado de esquinas redondas con degradado y su glifo (el color de cada
 * una está en `os.css` por `data-app`), más los iconos de documento (PDF y texto) del escritorio.
 */
import { FolderGit2, Folder, Mail, NotebookPen, Settings, SquareTerminal } from "lucide-react";
import { GitHubIcon } from "@/components/icons";
import { osApps } from "@/data/os-copy";
import type { AppId } from "./wm.ts";

const CLAWD = `${import.meta.env.BASE_URL}clawd/clawd-happy.png`;

function Glyph({ app }: { app: AppId }) {
  switch (app) {
    case "proyectos":
      return <Folder fill="currentColor" strokeWidth={1.4} aria-hidden="true" />;
    case "terminal":
      return <SquareTerminal strokeWidth={2} aria-hidden="true" />;
    case "notas":
      return <NotebookPen strokeWidth={1.8} aria-hidden="true" />;
    case "correo":
      return <Mail strokeWidth={1.8} aria-hidden="true" />;
    case "github":
      return <GitHubIcon className="os-icon-brand" />;
    case "acerca":
      return <img src={CLAWD} alt="" draggable={false} className="os-icon-clawd" />;
    case "ajustes":
      return <Settings strokeWidth={1.8} aria-hidden="true" />;
    case "ficha":
      return <FolderGit2 strokeWidth={1.8} aria-hidden="true" />;
  }
}

/** Icono de una app; el tamaño lo da `--size` del contenedor (o la clase de quien lo use). */
export function AppIcon({ app, label = false }: { app: AppId; label?: boolean }) {
  return (
    <span className="os-icon" data-app={app} title={label ? osApps[app] : undefined}>
      <Glyph app={app} />
    </span>
  );
}

/** Icono de documento del escritorio: una hoja con su etiqueta (PDF) o con renglones (texto). */
export function DocIcon({ kind }: { kind: "pdf" | "txt" }) {
  return (
    <span className="os-doc" data-kind={kind} aria-hidden="true">
      <svg viewBox="0 0 48 60" width="100%" height="100%">
        <path d="M6 4a4 4 0 0 1 4-4h22l10 10v46a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V4Z" fill="#fff" />
        <path d="M32 0l10 10H36a4 4 0 0 1-4-4V0Z" fill="#d6d6d6" />
        {kind === "pdf" ? (
          <>
            <rect x="6" y="30" width="36" height="14" rx="2" fill="#e5483f" />
            <text x="24" y="40.4" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
              PDF
            </text>
            <rect x="12" y="14" width="20" height="2.4" rx="1.2" fill="#c9c9c9" />
            <rect x="12" y="20" width="14" height="2.4" rx="1.2" fill="#c9c9c9" />
          </>
        ) : (
          <>
            <rect x="12" y="16" width="24" height="2.6" rx="1.3" fill="#b9b9b9" />
            <rect x="12" y="23" width="24" height="2.6" rx="1.3" fill="#b9b9b9" />
            <rect x="12" y="30" width="18" height="2.6" rx="1.3" fill="#b9b9b9" />
            <rect x="12" y="37" width="22" height="2.6" rx="1.3" fill="#b9b9b9" />
            <rect x="12" y="44" width="12" height="2.6" rx="1.3" fill="#b9b9b9" />
          </>
        )}
      </svg>
    </span>
  );
}

/** Carpeta azul de macOS: el icono de la carpeta Proyectos y la miniatura de un proyecto sin captura. */
export function FolderGlyph() {
  return (
    <svg viewBox="0 0 64 52" aria-hidden="true" focusable="false" className="os-folder">
      <path d="M4 8a5 5 0 0 1 5-5h14l6 6h26a5 5 0 0 1 5 5v30a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" fill="#6cb4f5" />
      <path d="M4 17a5 5 0 0 1 5-5h46a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V17Z" fill="#8fcaff" />
    </svg>
  );
}
