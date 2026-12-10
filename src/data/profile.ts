/**
 * Perfil personal. Fuente: CV `CV-Eidan-Carreno.pdf` y `Portafolio v3/data`
 * (verificado 2026-09-23); la etapa de Spring Boot, la nota de CampusTech Hub, el certificado con Eurecat y la meta
 * profesional los contó Eidan (actualizado 2026-12-10); repos y contribuciones, de `github-stats.json`, que
 * el CI actualiza con la API de GitHub en cada build. LinkedIn: antes se omitía a propósito; Eidan pidió
 * ponerlo en la barra de tareas del inicio, y la URL no está en el CV ni en el repositorio. `linkedin` queda
 * vacío hasta que la dé: con él vacío, el dock no pinta ese icono (nunca se inventa una URL).
 */
import githubStats from "@/data/github-stats.json" with { type: "json" };
import { pick } from "@/i18n/lang";
import { en } from "@/data/en/profile";
import type { CodeEntry, Milestone, Principle } from "@/lib/types";

const es = {
  profile: {
    name: "Eidan Alexander Carreño",
    shortName: "Eidan Carreño",
    firstName: "Eidan",
    role: "Desarrollador de Software Junior",
    headline: "Software que funciona,",
    headlineAccent: "detalles que se notan.",
    tagline: "Spring Boot, Python y automatización con IA",
    location: "Floridablanca, Santander — Colombia",
    email: "eidanalexander210@gmail.com",
    githubUser: "Eidan210",
    github: "https://github.com/Eidan210",
    /** URL completa del perfil de LinkedIn (https://www.linkedin.com/in/…); vacía = sin icono en el dock. */
    linkedin: "",
    // Misma ruta que el sitio anterior: los enlaces ya compartidos al CV siguen funcionando.
    cv: "./cv/CV-Eidan-Carreno.pdf",
    availability: "Disponible para roles Junior · Pasantías · Proyectos",
    /**
     * URL /exec del Apps Script de contacto (`apps-script/README.md`). Vacía: el
     * formulario abre Gmail con el mensaje escrito en lugar de enviarlo solo.
     */
    contactEndpoint: "",
    valueProp:
      "Construyo APIs REST con Java y Spring Boot, automatizaciones con IA sobre n8n y aplicaciones en Python y JavaScript. Prefiero lo nativo antes que una dependencia, y el porqué antes que el cómo.",
    bio: [
      "Mi perfil se construyó dentro de Campuslands, un programa intensivo donde cada módulo se aprueba entregando software que funciona, no teoría. Los cuatro primeros módulos, aprobados al 100 %, y el proyecto de Spring Boot sustentado con 98 sobre 100, cada uno con su repositorio y su historial de commits.",
      "Trabajo con Java (Spring Boot), Python, JavaScript, HTML, CSS y SQL, con Docker y Git en el día a día, y me muevo con soltura entre bases de datos, APIs y automatización de flujos. Me interesa el detalle: el error que nadie encuentra, el contraste que no pasa AA, la entrega que sí llega a tiempo.",
    ] as readonly string[],
    objective:
      "Crecer hacia full stack con foco en backend, la nube (AWS) y la ciberseguridad, en proyectos que me obliguen a aprender y aportar mientras consolido bases de datos relacionales, metodologías ágiles y testing automatizado.",
  },

  /**
   * Ficha del hero escrita como objeto TypeScript (`ProfileCode`), visible cuando
   * Buddy salta a su ruta. Mismos datos que el CV; valores cortos para que cada
   * línea quepa en 360 px sin scroll horizontal.
   */
  profileCode: [
    { key: "rol", label: "Rol", value: "Dev Junior" },
    { key: "base", label: "Ubicación", value: "Floridablanca, CO" },
    { key: "campuslands", label: "Módulos de Campuslands", value: "4/4 al 100 %" },
    { key: "repos", label: "Repositorios públicos", value: githubStats.repos, comment: "públicos" },
    { key: "contribuciones", label: "Contribuciones en el último año", value: githubStats.contributions, comment: "último año" },
    { key: "ingles", label: "Inglés", value: "B2 → C1" },
    { key: "disponible", label: "Disponible", value: true, live: true },
  ] as readonly CodeEntry[],

  /** Filosofía de trabajo: qué hago, no qué adjetivo soy. */
  principles: [
    {
      area: "Cómo resuelvo errores",
      claim: "Primero lo entiendo, luego lo arreglo",
      detail:
        "Cuando algo falla, lo primero que hago es hacerlo fallar yo: si no lo veo, no sé si lo arreglé. Después busco de dónde viene en realidad, no donde se nota, lo corrijo ahí y vuelvo a correr el caso que rompía para ver que ya pasa.",
    },
    {
      area: "Agile / Scrum",
      claim: "Entrego en incrementos",
      detail:
        "Divido el trabajo en sprints y backlog, priorizando entregas parciales publicables. Commits atómicos antes que un volcado al final del sprint.",
    },
    {
      area: "Documentación",
      claim: "Escribo el porqué",
      detail:
        "README que explica la decisión tomada, no solo cómo se instala. Conventional Commits para que el historial se lea como un changelog.",
    },
    {
      area: "Ownership",
      claim: "Reviso lo que ya funciona",
      detail:
        "Una versión que funciona no es el final: CampusTech v2.0 nació de reescribir mi propia v1 monolítica en módulos de responsabilidad única.",
    },
  ] as readonly Principle[],

  timeline: [
    {
      period: "Feb 2026 — Mar 2027",
      title: "Formación práctica en Desarrollo de Software",
      org: "Campuslands · Floridablanca",
      detail:
        "Cuatro módulos aprobados al 100 % (algoritmia, frontend, backend con Python y Git) y ahora Java con Spring Boot: el proyecto del filtro, CampusTech Hub, se sustentó con 98 sobre 100.",
    },
    {
      period: "Nov 2026",
      title: "Desarrollo de Software con Python apoyado por IA",
      org: "Campuslands · Eurecat Academy",
      detail: "Certificado de 80 horas.",
    },
    {
      period: "2026",
      title: 'Reto "Si yo fuera el CEO"',
      org: "Campuslands",
      detail: "Mano derecha del líder: coordinación de 5 personas, dossier de propuesta y pitch de 8 minutos ante jurado.",
    },
    {
      period: "2025",
      title: "Certificado B2 en Inglés",
      org: "Celai Institute",
      detail: "Actualmente cursando nivel C1. Leo documentación técnica en inglés a diario.",
    },
    {
      period: "2023 — 2025",
      title: "Técnico en Sistemas Teleinformáticos",
      org: "SENA",
      detail: "Fundamentos de redes, sistemas y soporte teleinformático.",
    },
  ] as readonly Milestone[],
};

/** Forma común del perfil: la versión inglesa debe tener exactamente las mismas claves. */
export type ProfileCopy = typeof es;

export const { profile, profileCode, principles, timeline } = pick({ es, en });
