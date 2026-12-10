/**
 * Enlaces de contacto compartidos por la isla del menú y la barra de tareas del inicio: GitHub, LinkedIn (solo si
 * `profile.linkedin` tiene URL: nunca se inventa una), Gmail y el CV. Un solo sitio decide a dónde lleva cada uno.
 *
 * Gmail sigue la misma división que el formulario de contacto (`lib/contact`): redactor web en escritorio y `mailto:`
 * en teléfono, donde el redactor web no prellena.
 */
import { FileDown } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { GitHubIcon, GmailIcon, LinkedInIcon } from "@/components/icons";
import { profile } from "@/data/profile";
import { dockCopy } from "@/data/ui";
import { isPhone, quickMailUrl } from "@/lib/contact";

export type SocialId = "github" | "linkedin" | "gmail" | "cv";

export type SocialLink = {
  id: SocialId;
  label: string;
  href: string;
  /** Se abre en otra pestaña (los de Gmail y GitHub); el CV se descarga en la misma. */
  external: boolean;
  download: boolean;
  icon: (className: string) => ReactNode;
};

export function useSocialLinks(): readonly SocialLink[] {
  const [phone] = useState(() => isPhone(navigator.userAgent));
  return useMemo(() => {
    const list: SocialLink[] = [
      { id: "github", label: dockCopy.github, href: profile.github, external: true, download: false, icon: (c) => <GitHubIcon className={c} /> },
    ];
    if (profile.linkedin) {
      list.push({ id: "linkedin", label: dockCopy.linkedin, href: profile.linkedin, external: true, download: false, icon: (c) => <LinkedInIcon className={c} /> });
    }
    list.push(
      // En teléfono `mailto:` abre la app de correo en esta misma pestaña; en escritorio, el redactor web en otra.
      { id: "gmail", label: dockCopy.gmail, href: quickMailUrl(profile.email, phone), external: !phone, download: false, icon: (c) => <GmailIcon className={c} /> },
      { id: "cv", label: dockCopy.cv, href: profile.cv, external: false, download: true, icon: (c) => <FileDown className={c} aria-hidden="true" /> },
    );
    return list;
  }, [phone]);
}

/** Nombre accesible de un enlace: lo que hace y, si abre otra pestaña o descarga, también eso. */
export function socialAria(link: SocialLink): string {
  if (link.download) return `${link.label} (${dockCopy.download})`;
  return link.external ? `${link.label} (${dockCopy.newTab})` : link.label;
}
