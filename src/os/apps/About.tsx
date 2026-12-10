/**
 * Acerca de mí: la ficha del «sistema» (qué es este escritorio y con qué está hecho) y la de la persona que lo hizo. Es
 * lo que muestra macOS en «Acerca de este Mac», con Clawd en el sitio del logotipo.
 */
import { ArrowUpRight, Download, Mail } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/icons";
import { osAbout, osCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import type { OsApi } from "../types";

const CLAWD = `${import.meta.env.BASE_URL}clawd/clawd-sunglasses.png`;

export function About({ api }: { api: OsApi }) {
  return (
    <div className="os-about">
      <header className="os-about-head">
        <img src={CLAWD} alt="" draggable={false} className="os-about-clawd" />
        <h2 className="os-about-title">{osAbout.system}</h2>
        <p className="os-dim">{osAbout.systemSub}</p>
      </header>

      <dl className="os-kv">
        {osAbout.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>{osCopy.appearance}</dt>
          <dd>{api.night ? osCopy.dark : osCopy.light}</dd>
        </div>
      </dl>

      <h3 className="os-h3">{osAbout.personTitle}</h3>
      <p className="os-about-name">{profile.name}</p>
      <p className="os-dim">{profile.role}</p>
      <dl className="os-kv">
        <div>
          <dt>{osAbout.location}</dt>
          <dd>{profile.location}</dd>
        </div>
        <div>
          <dt>{osAbout.availability}</dt>
          <dd>{profile.availability}</dd>
        </div>
      </dl>

      <div className="os-actions">
        <a className="os-btn" data-kind="primary" href={profile.cv} download>
          <Download className="os-btn-icon" aria-hidden="true" /> {osAbout.cv}
        </a>
        <a className="os-btn" href={profile.github} target="_blank" rel="noreferrer">
          <GitHubIcon className="os-btn-icon" /> {osAbout.github} <ArrowUpRight className="os-btn-icon" aria-hidden="true" />
        </a>
        {profile.linkedin && (
          <a className="os-btn" href={profile.linkedin} target="_blank" rel="noreferrer">
            <LinkedInIcon className="os-btn-icon" /> LinkedIn <ArrowUpRight className="os-btn-icon" aria-hidden="true" />
          </a>
        )}
        <button type="button" className="os-btn" onClick={() => api.open("correo")}>
          <Mail className="os-btn-icon" aria-hidden="true" /> {osAbout.mail}
        </button>
      </div>
    </div>
  );
}
