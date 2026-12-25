/** Perfil personal en inglés: mismas claves que `../profile.ts`. */
import githubStats from "@/data/github-stats.json" with { type: "json" };
import type { ProfileCopy } from "@/data/profile";

export const en: ProfileCopy = {
  profile: {
    name: "Eidan Alexander Carreño",
    shortName: "Eidan Carreño",
    firstName: "Eidan",
    role: "Junior Software Developer",
    headline: "Software that works,",
    headlineAccent: "details that stand out.",
    tagline: "Spring Boot, Python and AI automation",
    location: "Floridablanca, Santander — Colombia",
    email: "eidanalexander210@gmail.com",
    githubUser: "Eidan210",
    github: "https://github.com/Eidan210",
    linkedin: "https://www.linkedin.com/in/eidan-alexander-carreño-cuadros-19b260403",
    cv: "./cv/CV-Eidan-Carreno-EN.pdf",
    availability: "Available for Junior roles · Internships · Projects",
    contactEndpoint: "",
    valueProp:
      "I build REST APIs with Java and Spring Boot, AI automations on n8n, and applications in Python and JavaScript. I prefer native solutions over extra dependencies, and understanding the 'why' before the 'how'.",
    bio: [
      "My background was built at Campuslands, an intensive program where every module is passed by delivering working software, not theory. I passed the first four modules at 100% and defended my Spring Boot project with a 98 out of 100, each with its own repository and commit history.",
      "I work with Java (Spring Boot), Python, JavaScript, HTML, CSS, and SQL, with Docker and Git every day, moving comfortably across databases, APIs, and workflow automation. I care about the details: the bug no one can spot, the contrast that fails AA, the delivery that actually arrives on time.",
    ],
    objective:
      "To grow into full stack with a focus on backend, the cloud (AWS), and cybersecurity, in projects that challenge me to learn and contribute while consolidating relational databases, agile methodologies, and automated testing.",
  },

  profileCode: [
    { key: "rol", label: "Role", value: "Junior Dev" },
    { key: "base", label: "Location", value: "Floridablanca, CO" },
    { key: "campuslands", label: "Campuslands modules", value: "4/4 at 100%" },
    { key: "repos", label: "Public repositories", value: githubStats.repos, comment: "public" },
    { key: "contribuciones", label: "Contributions in the last year", value: githubStats.contributions, comment: "last year" },
    { key: "ingles", label: "English", value: "B2 → C1" },
    { key: "disponible", label: "Available", value: true, live: true },
  ],

  principles: [
    {
      area: "How I fix bugs",
      claim: "I understand it first, then I fix it",
      detail:
        "When something breaks, the first thing I do is make it break myself: if I can't see it fail, I can't tell whether I fixed it. Then I look for where it really comes from, not where it shows up, fix it there, and run the case that was failing to see it pass.",
    },
    {
      area: "Agile / Scrum",
      claim: "I deliver in increments",
      detail:
        "I break work down into sprints and backlogs, prioritizing releasable partial deliveries. Atomic commits over a massive dump at the end of the sprint.",
    },
    {
      area: "Documentation",
      claim: "I document the 'why'",
      detail:
        "README files that explain the decisions made, not just how to install. Conventional Commits so git history reads like a changelog.",
    },
    {
      area: "Ownership",
      claim: "I revisit what already works",
      detail:
        "A working version isn't the finish line: CampusTech v2.0 came from rewriting my own monolithic v1 into single-responsibility modules.",
    },
  ],

  timeline: [
    {
      period: "Feb 2026 — Mar 2027",
      title: "Hands-on Software Development Training",
      org: "Campuslands · Floridablanca",
      detail:
        "Four modules passed at 100% (algorithms, frontend, backend with Python, and Git) and now Java with Spring Boot: the qualifying project, CampusTech Hub, was defended with a 98 out of 100.",
    },
    {
      period: "Nov 2026",
      title: "Software Development with AI-assisted Python",
      org: "Campuslands · Eurecat Academy",
      detail: "80-hour certificate.",
    },
    {
      period: "2026",
      title: '"If I Were CEO" challenge',
      org: "Campuslands",
      detail: "Right hand to the team lead: I coordinated 5 people, the proposal dossier, and an 8-minute pitch to a jury.",
    },
    {
      period: "2025",
      title: "B2 English Certificate",
      org: "Celai Institute",
      detail: "Currently pursuing C1 level. I read technical documentation in English every day.",
    },
    {
      period: "2023 — 2025",
      title: "Teleinformatics Systems Technician",
      org: "SENA",
      detail: "Fundamentals of networking, computer systems, and teleinformatics support.",
    },
  ],
};
