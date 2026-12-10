/**
 * El escritorio en pantalla de teléfono (o muy baja): en vez de ventanas flotantes, una pantalla de inicio como la de
 * iOS (saludo de Clawd, cuadrícula de aplicaciones y, abajo, los enlaces: GitHub, LinkedIn si hay URL, Gmail y el CV) y
 * cada app a pantalla completa, con su botón «Atrás» y la barra de inicio para volver. Las apps son las mismas del
 * escritorio ancho; solo cambia el marco.
 */
import { ChevronLeft } from "lucide-react";
import { socialAria, useSocialLinks } from "@/components/social";
import { osApps, osCopy } from "@/data/os-copy";
import { AppBody, appTitle } from "./Apps";
import type { TerminalCommand } from "./Apps";
import { useClock } from "./hooks";
import { AppIcon } from "./icons";
import type { OsApi } from "./types.ts";
import { DOCK_APPS } from "./types.ts";

const CLAWD = `${import.meta.env.BASE_URL}clawd/clawd-happy.png`;

export type MobileEntry = { app: import("./wm.ts").AppId; arg?: string };

type Props = {
  stack: readonly MobileEntry[];
  api: OsApi;
  command: TerminalCommand | null;
  onBack: () => void;
  onHome: () => void;
};

export function Mobile({ stack, api, command, onBack, onHome }: Props) {
  const { time } = useClock();
  const links = useSocialLinks();
  const top = stack[stack.length - 1];

  return (
    <div className="os-phone" data-view={top ? "app" : "home"}>
      <header className="os-status">
        <time className="os-status-time" aria-label={osCopy.clockAria(time)}>
          {time}
        </time>
        <button type="button" className="os-leave" onClick={api.leave} aria-label={osCopy.leave}>
          {osCopy.leaveShort}
        </button>
      </header>

      {top ? (
        <section className="os-phone-app" aria-label={appTitle(top.app, top.arg)}>
          <header className="os-phone-nav">
            <button type="button" className="os-phone-back" onClick={onBack}>
              <ChevronLeft aria-hidden="true" /> {osCopy.mobileBack}
            </button>
            <h2 className="os-phone-title">{appTitle(top.app, top.arg)}</h2>
          </header>
          <div className="os-phone-body">
            <AppBody key={`${top.app}:${top.arg ?? ""}`} app={top.app} {...(top.arg !== undefined ? { arg: top.arg } : {})} api={api} command={command} />
          </div>
        </section>
      ) : (
        <div className="os-home">
          <div className="os-widget">
            <img src={CLAWD} alt="" draggable={false} className="os-widget-clawd" />
            <div>
              <p className="os-widget-title">{osCopy.mobileGreeting}</p>
              <p className="os-widget-sub">{osCopy.mobileGreetingSub}</p>
            </div>
          </div>
          <ul className="os-app-grid" aria-label={osCopy.mobileAppsAria}>
            {DOCK_APPS.map((app) => (
              <li key={app}>
                <button type="button" className="os-app" data-dock={app} onClick={() => api.open(app)}>
                  <AppIcon app={app} />
                  <span>{osApps[app]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <nav className="os-phone-dock" aria-label={osCopy.mobileDockAria}>
        {links.map((l) => (
          <a
            key={l.id}
            className="os-app os-app-link"
            data-link={l.id}
            href={l.href}
            aria-label={socialAria(l)}
            {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}
            {...(l.download ? { download: "" } : {})}
          >
            <span className="os-icon" data-link={l.id}>
              {l.icon("os-icon-brand")}
            </span>
          </a>
        ))}
      </nav>

      <button type="button" className="os-home-bar" onClick={onHome} aria-label={osCopy.mobileHome} data-hidden={top ? undefined : ""} />
    </div>
  );
}
