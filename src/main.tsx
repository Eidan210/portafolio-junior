import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/silkscreen";
import "@/styles/globals.css";
import "@/styles/idcard.css";
import "@/styles/coming.css";
import "@/styles/xmas.css";
import "@/styles/halloween.css";
import "@/styles/normal.css";
import "@/styles/western.css";
import "@/styles/logo.css";
import "@/styles/island.css";
import "@/buddy/buddy.css";
import "@/scene/scene.css";
import "@/scene/dock.css";
import { App } from "@/App";
import { meta } from "@/data/ui";
import { lang } from "@/i18n/lang";

// El HTML estático está en español: idioma, título y descripción siguen al idioma elegido.
document.documentElement.lang = lang;
document.title = meta.title;
document.querySelector('meta[name="description"]')?.setAttribute("content", meta.description);

const root = document.getElementById("root");
if (!root) throw new Error("No se encontró #root en index.html");

const params = new URLSearchParams(window.location.search);
// `?escritorio=1`: el escritorio del computador a pantalla completa, sin la escena (enlace compartible y capturas).
const standalone = params.get("escritorio") === "1";
// `?perf=1`: medidor de fps y tiempo de cuadro en una esquina (`@/lib/perfMeter`); sin el parámetro ni se descarga.
if (params.get("perf") === "1") void import("@/lib/perfMeter").then((m) => m.startPerfMeter());
const Standalone = lazy(() => import("@/os/Standalone"));

createRoot(root).render(
  <StrictMode>
    {standalone ? (
      <Suspense fallback={null}>
        <Standalone />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
