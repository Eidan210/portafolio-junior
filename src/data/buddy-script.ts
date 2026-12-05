/**
 * Guion de Buddy. Todo lo que la mascota dice vive aquí: los componentes solo
 * deciden cuándo hablar, nunca qué decir. Las frases se apoyan en datos de
 * `profile.ts`, `projects.ts` y `skills.ts`; no añaden hechos nuevos.
 */
import { projects } from "@/data/projects";
import { techsInUse } from "@/data/skills";
import { pick } from "@/i18n/lang";
import { isChristmasSeason } from "@/lib/season";
import { en } from "@/data/en/buddy-script";
import type { BuddyMood, FaqEntry, SectionId } from "@/lib/types";

export type IntroGreeting = { mood: BuddyMood; hello: string; line: string };
export type SectionLine = { mood: BuddyMood; lines: readonly string[] };
export type TourStep = { section: SectionId; mood: BuddyMood; text: string };

const es = {
  /** Intro de escritorio a pantalla completa, antes de que Clawd vuele a su sitio del hero. */
  intro: {
    skip: "Saltar intro",
  },

  /**
   * Saludo de Clawd al aterrizar en la intro: pose, globo y frase rotan por
   * visita. El globo usa la fuente pixel a 48–60 px: máximo 7 caracteres para
   * que quepa junto a Clawd en una pantalla de 1024 px.
   */
  introGreetings: [
    { mood: "wave", hello: "¡HOLA!", line: "Soy Buddy, el guía del portafolio de Eidan" },
    { mood: "cool", hello: "¡EPA!", line: "Buddy al mando: te enseño lo que construye Eidan" },
    { mood: "love", hello: "¡HOLI!", line: "Qué bueno verte por aquí. Soy Buddy, tu guía" },
    { mood: "happy", hello: "¡HEY!", line: "Soy Buddy, y hoy el recorrido corre por mi cuenta" },
    { mood: "coding", hello: "<HOLA/>", line: "Hello, world: soy Buddy, el guía de Eidan" },
    { mood: "surprised", hello: "¡OH!", line: "¡Una visita! Soy Buddy, déjame enseñarte todo" },
  ] as readonly IntroGreeting[],

  welcome: {
    title: "¡Hola! Soy Buddy 👋",
    body: "Soy el guía de este portafolio. Eidan es desarrollador de software junior: automatiza procesos con IA, construye en Python y JavaScript, y cuida los detalles. ¿Te lo enseño en un recorrido de un minuto?",
  },

  /** Comentarios al entrar en cada sección por scroll. Rotan para no repetirse. */
  sectionLines: {
    inicio: {
      mood: "wave",
      lines: ["De vuelta al inicio. Si quieres, puedo hacerte el tour guiado desde aquí."],
    },
    "sobre-mi": {
      mood: "talk",
      lines: [
        "Aquí está su forma de trabajar: diagnóstico antes que parche, y siempre el porqué de cada decisión.",
        "Un dato: aprobó 4 de 4 módulos de Campuslands al 100 %, cada uno con su repo y su historial de commits.",
      ],
    },
    stack: {
      mood: "coding",
      lines: [
        `Su inventario: ${techsInUse.length} tecnologías. Pulsa cualquiera y te digo para qué la usa y en qué proyecto se ve.`,
        "Su fuerte es la automatización: n8n + Gemini orquestando Sheets, Gmail y Telegram.",
      ],
    },
    proyectos: {
      mood: "cool",
      lines: [
        "¡Mi parte favorita! Pulsa \"¿Qué dice Buddy?\" en cualquier tarjeta y te explico el reto técnico.",
        "Empieza por CampusControl: full-stack con React, Express, PostgreSQL e IA, liderado por Eidan en una hackatón.",
      ],
    },
    contacto: {
      mood: "love",
      lines: [
        "¿Te convenció? Escríbele: está disponible para roles junior, pasantías y proyectos.",
      ],
    },
  } as Record<SectionId, SectionLine>,

  tour: [
    {
      section: "inicio",
      mood: "wave",
      text: "Empezamos. Eidan Carreño, de Floridablanca (Colombia): automatización con IA, Python y JavaScript.",
    },
    {
      section: "sobre-mi",
      mood: "talk",
      text: "Su filosofía: reproducir el fallo antes de tocar código, entregar en incrementos y documentar el porqué.",
    },
    {
      section: "stack",
      mood: "coding",
      text: "Cinco frentes: Frontend con React, Backend con Node.js y Python, Bases de Datos, Automatización con IA y Herramientas de flujo.",
    },
    {
      section: "proyectos",
      mood: "cool",
      text: `${projects.length} proyectos reales, cada uno con su repositorio. Pulsa "¿Qué dice Buddy?" en cualquiera y te lo desgloso.`,
    },
    {
      section: "contacto",
      mood: "love",
      text: "¡Y eso es todo! Si encaja con tu equipo, aquí lo tienes a un clic. Yo me quedo en la esquina por si me necesitas.",
    },
  ] as readonly TourStep[],

  faq: [
    {
      q: "¿Está disponible?",
      a: "Sí: busca roles junior, pasantías o proyectos. Está en Floridablanca, Santander (Colombia).",
    },
    {
      q: "¿Cuál es su fuerte?",
      a: "La automatización con IA: flujos en n8n donde Gemini evalúa documentos y el resultado se reparte entre Sheets, Gmail y Telegram, con un humano decidiendo al final.",
    },
    {
      q: "¿Qué está aprendiendo?",
      a: "Consolida bases de datos relacionales y testing automatizado, y cursa inglés C1 (ya tiene B2 certificado).",
    },
    {
      q: "¿Trabaja en equipo?",
      a: 'En la hackatón de Campuslands fue líder técnico del grupo Los Bots (4 personas), y en el reto "Si yo fuera el CEO" fue mano derecha del líder: coordinó a 5 personas en un dossier y un pitch de 8 minutos.',
    },
  ] as readonly FaqEntry[],

  skillsSummary:
    "En corto: JavaScript y Python como lenguajes base, React y Node.js con Express para aplicaciones completas, Java para POO, patrones de diseño y concurrencia, PostgreSQL y SQL para datos, n8n + Gemini para automatizar, y Git con Conventional Commits para que todo quede trazable.",

  /** Frases para cuando el visitante hace clic en Buddy repetidamente o se queda quieto. */
  idleQuips: [
    "Sigo aquí. Haz clic en mí si necesitas algo.",
    "¿Sabías que este portafolio respeta prefers-reduced-motion? Eidan cuida esos detalles.",
    "Psst… varios proyectos se pueden probar desde su tarjeta: terminales en vivo y demos, sin salir del portafolio.",
    // Solo en temporada (noviembre y diciembre): tres frases navideñas más. Fuera de ella, la lista queda igual.
    ...(isChristmasSeason()
      ? [
          "¡Feliz temporada! Mi gorro de Papá Noel ya está en modo fiesta. 🎅",
          "Luces, nieve y un portafolio listo para la temporada. ¡Felices fiestas! 🎄",
          "Que estas fiestas te traigan buen código y mejores descansos. 🎁",
        ]
      : []),
  ] as readonly string[],

  /** Al completar las 5 paradas de la ruta. */
  completion: {
    mood: "happy" as BuddyMood,
    title: "¡Ruta completada! 5/5",
    text: "Recorriste el portafolio de punta a punta. Si Eidan encaja con tu equipo, está a un mensaje de distancia.",
  },

  /**
   * "Sorpréndeme" del menú: solo datos curiosos, sacados de profile.ts, projects.ts y los README de
   * cada repo. Nunca la explicación de un proyecto: esa vive en "Proyectos" y en las tarjetas.
   */
  surprises: [
    "CampusTech v2.0 nació de reescribir su propia v1 monolítica en 5 módulos de responsabilidad única.",
    "La preselección con IA guarda 13 datos por candidato… y la decisión final siempre la toma una persona.",
    "El buscador de videojuegos pesa 9,7 KB en total. Sin librerías.",
    "Su taller de Java mete 25 ejercicios en un solo menú de consola: de un cajero con PIN a una agenda que se guarda en un archivo.",
    "Sin sincronizar, 5 hilos que depositan 100.000 veces cada uno pierden más de la mitad: en una prueba de Eidan, de 500.000 solo llegaron 137.552.",
    "En la hackatón, las 7 reglas de negocio de CampusControl se podían cambiar en vivo frente al jurado en menos de 3 minutos.",
    "En su cafetería en Java, un café con shot, canela y leche es un objeto envuelto en 3 decoradores: 3000 + 1500 + 300 + 500 = 5300.",
    "La tienda de Mym Designsx deja escribir hasta 50 caracteres en la prenda, con 6 tipografías, y calcula el IVA del 19 % en el carrito.",
    "Este portafolio no se publica si falla una sola de sus pruebas: cada despliegue las corre antes en un navegador real.",
    "En el reto \"Si yo fuera el CEO\" coordinó a 5 personas y defendió un pitch de 8 minutos.",
    "Aprobó 4 de 4 módulos de Campuslands al 100 %, cada uno con su repo y su historial de commits.",
  ] as readonly string[],

  contactThanks: "¡Listo! Tu mensaje ya está escrito para Eidan: solo falta que pulses «Enviar» en tu correo.",
  contactBlocked: "No se abrió tu correo. Usa el botón del aviso o copia el email de Eidan: tu mensaje sigue aquí.",
  contactSent: "¡Enviado! Tu mensaje ya está en la bandeja de Eidan y te responderá a tu email.",
  contactFailed: "El envío automático falló, pero tu mensaje sigue aquí: ábrelo en tu correo con el botón del aviso.",
  copiedEmail: "Email copiado al portapapeles. 📋",

  /** Guiño oculto: código Konami (↑↑↓↓←→←→BA). */
  konamiLine: "¡Código Konami! 🕶️ Modo leyenda activado. Eidan también cuida los detalles que nadie ve.",
};

/** Forma común del guion de Buddy: la versión inglesa debe tener exactamente las mismas claves. */
export type BuddyScriptCopy = typeof es;

export const {
  intro,
  introGreetings,
  welcome,
  sectionLines,
  tour,
  faq,
  skillsSummary,
  idleQuips,
  completion,
  surprises,
  contactThanks,
  contactBlocked,
  contactSent,
  contactFailed,
  copiedEmail,
  konamiLine,
} = pick({ es, en });
