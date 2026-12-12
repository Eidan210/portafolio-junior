/** Guion de Buddy en inglés: mismas claves que `../buddy-script.ts`. */
import { projects } from "@/data/projects";
import { techsInUse } from "@/data/skills";
import type { BuddyScriptCopy } from "@/data/buddy-script";
import { isHalloweenDeco, isXmasDeco } from "@/lib/season";

export const en: BuddyScriptCopy = {
  intro: {
    skip: "Skip intro",
  },

  introGreetings: [
    { mood: "wave", hello: "HELLO!", line: "I'm Buddy, your guide through Eidan's portfolio" },
    { mood: "cool", hello: "HOWDY!", line: "Buddy in charge: let me show you what Eidan builds" },
    { mood: "love", hello: "HIYA!", line: "Great to see you here! I'm Buddy, your guide" },
    { mood: "happy", hello: "HEY!", line: "I'm Buddy, and today the tour is on me" },
    { mood: "coding", hello: "<HELLO/>", line: "Hello, world: I'm Buddy, Eidan's guide" },
    { mood: "surprised", hello: "OH!", line: "A visitor! I'm Buddy, let me show you around" },
  ],

  welcome: {
    title: "Hi! I'm Buddy 👋",
    body: "I'm the guide for this portfolio. Eidan is a junior software developer: he automates workflows with AI, builds in Python and JavaScript, and sweats the details. Want a one-minute tour?",
  },

  sectionLines: {
    inicio: {
      mood: "wave",
      lines: ["Back to the start. If you like, I can give you the guided tour from here."],
    },
    "sobre-mi": {
      mood: "talk",
      lines: [
        "Here's how he works: diagnosis before patchwork, and always the 'why' behind every decision.",
        "Quick fact: he passed 4 out of 4 Campuslands modules at 100%, each with its repo and commit history.",
      ],
    },
    stack: {
      mood: "coding",
      lines: [
        `His inventory: ${techsInUse.length} technologies. Click any of them and I'll tell you how he uses it and where to see it.`,
        "His strong suit is automation: n8n + Gemini orchestrating Sheets, Gmail, and Telegram.",
      ],
    },
    proyectos: {
      mood: "cool",
      lines: [
        "My favorite part! Click \"What does Buddy say?\" on any card and I'll break down the technical challenge.",
        "Start with CampusControl: full-stack with React, Express, PostgreSQL, and AI, led by Eidan at a hackathon.",
        "Right at the top there is a notice: Eidan is building a project of his own that is bigger than all of these.",
      ],
    },
    contacto: {
      mood: "love",
      lines: [
        "Convinced? Drop him a line: he's available for junior roles, internships, and projects.",
      ],
    },
  },

  tour: [
    {
      section: "inicio",
      mood: "wave",
      text: "Let's begin. Eidan Carreño, from Floridablanca (Colombia): AI automation, Python, and JavaScript.",
    },
    {
      section: "sobre-mi",
      mood: "talk",
      text: "His philosophy: reproduce the bug before touching code, deliver in increments, and document the 'why'.",
    },
    {
      section: "stack",
      mood: "coding",
      text: "Five areas: Frontend with React, Backend with Node.js and Python, Databases, AI Automation, and Workflow tools.",
    },
    {
      section: "proyectos",
      mood: "cool",
      text: `${projects.length} real projects, each with its own repository. Click "What does Buddy say?" on any of them and I'll break it down.`,
    },
    {
      section: "contacto",
      mood: "love",
      text: "And that's it! If he's a fit for your team, he's just a click away. I'll stick around in the corner if you need me.",
    },
  ],

  faq: [
    {
      q: "Is he available?",
      a: "Yes: looking for junior roles, internships, or projects. He's based in Floridablanca, Santander (Colombia).",
    },
    {
      q: "What's his strongest skill?",
      a: "Automating with AI. He built n8n workflows where Gemini evaluates documents and the output is distributed across Sheets, Gmail, and Telegram, with a person making the final call.",
    },
    {
      q: "What does he want to become?",
      a: "A software developer who builds from start to finish and can explain the why behind every decision. Right now he's looking for a first junior role to learn inside a team and grow from there.",
    },
    {
      q: "What does he want to specialize in?",
      a: "Backend and AI automation: services in Python and Node.js, well-thought-out databases, and workflows that take manual work off people's hands, with a person making the final call.",
    },
    {
      q: "What is he studying?",
      a: "Relational databases and automated testing, so what he ships can be verified. C1 English (already certified B2) and, next on the list, TypeScript and Go.",
    },
    {
      q: "Does he work well in teams?",
      a: 'At the Campuslands hackathon he was tech lead of the Los Bots team (4 people), and in the "If I Were CEO" challenge he served as the leader\'s right hand: coordinated 5 teammates for a proposal dossier and an 8-minute pitch.',
    },
    {
      q: "What is he building now?",
      a: "A big project of his own, from start to finish. There are no details to share yet: when it's ready it shows up first in \"Featured projects\".",
    },
    {
      q: "How do I reach him fastest?",
      a: "The \"Contact\" section has a form that opens your email with the message already written, or you can copy his email from Buddy's menu.",
    },
    {
      q: "Is anything hidden in the portfolio?",
      a: "Yes, a couple of winks. Tap \"Secrets\" in my menu and I'll give you the hint.",
    },
  ],

  skillsSummary:
    "In short: JavaScript and Python as core languages, React and Node.js with Express for full apps, Java for object-oriented programming, design patterns, and concurrency, PostgreSQL and SQL for data, n8n + Gemini for automation, and Git with Conventional Commits for complete traceability.",

  idleQuips: [
    "Still here. Click me if you need anything.",
    "Did you know this portfolio respects prefers-reduced-motion? Eidan cares about those details.",
    "Psst… several projects can be tried from their card: live terminals and demos, without leaving the portfolio.",
    // Tres frases más según la decoración elegida (Navidad, Halloween o Normal).
    ...(isXmasDeco()
      ? [
          "Happy holidays! My Santa hat is officially in festive mode. 🎅",
          "Lights, snow, and a portfolio ready for the season. Happy holidays! 🎄",
          "Wishing you good code and even better holidays. 🎁",
        ]
      : isHalloweenDeco()
        ? [
            "My witch hat comes with a spell included: zero bugs tonight. 🎃",
            "Don't be scared: the spiders here only weave component trees. 🕷️",
            "Trick or treat? The treat is that every project can be tried from its card. 🦇",
          ]
        : [
            "The Normal decorations bring fireflies, petals, and a rubber duck hidden among the cards. 🦆",
            "See the fireflies in the background? You can switch to Christmas or Halloween from the island up top.",
          ]),
  ],

  completion: {
    mood: "happy",
    title: "Tour complete! 5/5",
    text: "You explored the portfolio from start to finish. If Eidan fits your team, he's just a message away.",
  },

  surprises: [
    "CampusTech v2.0 came from rewriting his own monolithic v1 into 5 single-responsibility modules.",
    "The AI screening workflow saves 13 data points per candidate… and the final decision is always made by a human.",
    "The video game search app is just 9.7 KB in total. Zero libraries.",
    "His Java workshop packs 25 exercises into a single console menu: from an ATM with PIN to an address book saved to a file.",
    "Without synchronization, 5 threads depositing 100,000 times each lose more than half: in one of Eidan's tests, only 137,552 of 500,000 made it.",
    "At the hackathon, CampusControl's 7 business rules could be changed live in front of the jury in under 3 minutes.",
    "In his Java coffee shop, a coffee with an extra shot, cinnamon, and milk is one object wrapped in 3 decorators: 3000 + 1500 + 300 + 500 = 5300.",
    "The Mym Designsx store lets you write up to 50 characters on a garment, in 6 typefaces, and adds the 19% VAT in the cart.",
    "This portfolio isn't published if a single test fails: every deployment runs them first in a real browser.",
    'In the "If I Were CEO" challenge, he coordinated 5 people and delivered an 8-minute pitch.',
    "He passed 4 out of 4 Campuslands modules at 100%, each with its repo and commit history.",
    "Eidan is building a project of his own that is bigger than any of the ones you see here; when it's ready it shows up first in the list.",
    "The menu logo is Clawd, my very own mascot, and it copies my mood: if you see me happy, so is he.",
  ],

  contactThanks: 'All set! Your message is already written for Eidan: just press "Send" in your email.',
  contactBlocked: "Your email didn't open. Use the button in the notice or copy Eidan's email: your message is still here.",
  contactSent: "Sent! Your message is now in Eidan's inbox and he'll reply to your email.",
  contactFailed: "Automatic sending failed, but your message is still here: open it in your email using the button in the notice.",
  copiedEmail: "Email copied to clipboard. 📋",

  konamiLine: "Konami Code! 🕶️ Legend mode activated. Eidan cares about the details no one sees, too.",
  /** Guiño oculto: escribir «arthur» (Salvaje Oeste), al activarse y al desactivarse. */
  westernOnLine: "Howdy, stranger! 🤠 Welcome to the Wild West: out here a good commit is worth more than a fast horse.",
  westernOffLine: "End of the ride. 🌵 Back to civilization (and the usual dark mode).",
};
