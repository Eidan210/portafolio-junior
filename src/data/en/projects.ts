/** Proyectos destacados en inglés: mismas claves que `../projects.ts`. */
import type { ProjectsCopy } from "@/data/projects";

export const en: ProjectsCopy = {
  projects: [
    {
      id: "campuscontrol",
      title: "CampusControl",
      repo: "Mini-Hackaton-Grupo-Los-Bots",
      summary:
        "Full-stack app built at a hackathon as tech lead of a 4-person team: room bookings, equipment loans, and incidents that an AI classifies and prioritizes.",
      stack: ["React", "Node.js", "Express", "PostgreSQL", "Zod", "Nemotron (AI)"],
      metrics: [
        { value: "7", label: "business rules" },
        { value: "57", label: "automated tests" },
        { value: "5", label: "roles" },
      ],
      repoUrl: "https://github.com/Eidan210/Mini-Hackaton-Grupo-Los-Bots",
      demoUrl: "https://mini-hackaton-grupo-los-bots.onrender.com",
      image: "./proyectos/campuscontrol.webp",
      category: "Full-stack · AI",
      buddy: {
        challenge:
          "Campuslands is growing fast, and rooms, equipment, and incidents depended on scattered records: rooms booked twice, damaged equipment still being lent out, and incidents nobody prioritized.",
        architecture:
          "React 19 with Vite on the frontend and an Express 5 API that validates with Zod and stores data in PostgreSQL (Supabase). The 7 business rules live in a single file and can be changed live; the AI (Nemotron) only classifies incidents and suggests an alternative room, and its JSON is validated before use.",
        takeaway:
          "The AI proposes and a person confirms: if the model fails, the system says so and allows manual classification—it never makes up an answer. And Eidan led the technical side of a 4-person team.",
      },
      caseStudy: {
        problem: "Together with my team, I identified that at Campuslands rooms were booked twice, damaged equipment kept being lent out, and nobody prioritized incidents, because everything depended on scattered records.",
        solution: "At a hackathon we built a single system to book rooms, lend equipment, and report incidents; as tech lead I handled the backend, the database, and the business rules.",
        decisions: [
          "I concentrated the 7 business rules in a single file, pure and tested, so they could be changed live in front of the jury and the AI could never bypass a rule.",
          "I validated every AI response with Zod against the category, priority, and area catalogs, retrying once if the format fails and falling back to another Nemotron model if the main one doesn't respond.",
          "I made the import of the official CSV files validate row by row: valid rows are saved and inconsistent ones are rejected with their reason, ready for review under Imported Data.",
        ],
        results: [
          "We delivered 7 business rules (R1–R7) that the administrator can enable or disable live from the Active Rules screen.",
          "The system ended up with 5 server-validated roles and 57 automated tests covering the rules and the data importer.",
        ],
        learnings: [
          "I learned to keep AI within limits: it proposes, deterministic rules decide the consequences, and a person confirms.",
          "I practiced coordinating 4 people with one branch per member and integrating them all into main.",
        ],
      },
    },
    {
      id: "campustech-hub",
      title: "CampusTech Hub",
      repo: "campustech-workshops-hub",
      summary:
        "Full stack platform to publish technical workshops and mentoring sessions and enroll in them: a Spring Boot REST API with JWT and roles, PostgreSQL, and a framework-free web client. A four-person team project.",
      stack: ["Java", "Spring Boot", "Spring Security", "JWT", "PostgreSQL", "JPA"],
      role: "Workshops and enrollments: seats, workshop states, enrolling and canceling; plus the repo skeleton and the SQL schema.",
      metrics: [
        { value: "9", label: "workshop and enrollment endpoints" },
        { value: "4", label: "workshop states" },
        { value: "31", label: "team JUnit and MockMvc tests" },
      ],
      repoUrl: "https://github.com/Eidan210/campustech-workshops-hub",
      category: "Backend · Spring Boot · Team",
      buddy: {
        challenge:
          "A campus that publishes workshops needs nobody to enroll once the seats run out, a finished or canceled workshop to stop accepting people, and only an administrator to create workshops and accounts.",
        architecture:
          "A layered Spring Boot REST API (controllers with DTOs, transactional services, and JPA repositories) over PostgreSQL, secured with Spring Security and JWT with two roles, ADMIN and USER. The client is HTML, CSS, and JavaScript with fetch, no frameworks.",
        takeaway:
          "Eidan built workshops and enrollments: a workshop moves from scheduled to in progress or canceled, and from in progress to finished, with no skipping; enrolling takes a seat, canceling before it starts frees it, and a canceled enrollment can be reactivated.",
      },
      caseStudy: {
        problem:
          "A campus needed to publish technical workshops and mentoring sessions with limited seats, with no duplicate enrollments or overbooking, and with accounts that only an admin creates.",
        solution:
          "As a team of four we built a Spring Boot REST API with JWT and roles over PostgreSQL, plus a framework-free web client; I owned workshops and enrollments, the repository skeleton, and the SQL schema.",
        decisions: [
          "I made enrollment check its rules and take the seat in a single transaction, with the workshop locked during the operation, so two people can't grab the last seat at once.",
          "I defined the allowed transitions between states: from scheduled to in progress or canceled, and from in progress to finished; an enrollment can only be canceled while the workshop is still scheduled.",
          "In the schema, a unique constraint per user and workshop prevents duplicate enrollments, and available seats are computed instead of stored.",
        ],
        results: [
          "I delivered 9 workshop and enrollment endpoints, protected by role and documented in Swagger along with the rest of the API.",
          "The team left 31 JUnit and MockMvc tests in the backend.",
        ],
        learnings: [
          "I practiced putting business rules in the service layer and the database, not just in the form.",
          "We worked with one branch per teammate merged into develop through Pull Requests, with small, conventional commits.",
        ],
      },
    },
    {
      id: "preseleccion",
      title: "AI Candidate Screening",
      repo: "Proyecto_n8n",
      summary:
        "End-to-end recruitment automation: Google Gemini evaluates PDF resumes against job postings, and n8n distributes the results across Sheets, Gmail, and Telegram.",
      stack: ["n8n", "Google Gemini", "JavaScript", "Google Sheets", "Gmail", "Telegram"],
      metrics: [
        { value: "13", label: "data points per candidate" },
        { value: "39", label: "n8n nodes" },
        { value: "3", label: "compatibility tiers" },
      ],
      repoUrl: "https://github.com/Eidan210/Proyecto_n8n",
      image: "./proyectos/preseleccion-n8n.webp",
      live: "simulation",
      category: "AI · Automation",
      buddy: {
        challenge:
          "HR receives dozens or hundreds of PDF resumes per opening. Reviewing them manually takes days, and what candidates enter in the form doesn't always match their resume.",
        architecture:
          "A 39-node n8n workflow where Gemini scores resume compatibility against the job opening and classifies it into three tiers: priority review from 80%, manual between 60% and 79%, and secondary below that. 13 data points per candidate are stored in Sheets, notifications are sent via Gmail and Telegram, and a bot leaves the final call in the recruiter's hands.",
        takeaway:
          "What I like most: AI proposes, but a human decides. It's human-in-the-loop by design, not by accident.",
      },
      caseStudy: {
        problem: "I identified that HR spent days manually reviewing hundreds of PDF resumes.",
        solution: "I built an n8n workflow that evaluates PDFs with Google Gemini, logs results in Google Sheets, and notifies HR.",
        decisions: [
          "I configured a code node to clean and validate the JSON returned by Gemini, because structured LLM outputs should never be trusted blindly.",
          "I implemented the Telegram bot with read-only tools and scoped the prompt to modify only the Revision_RRHH column, keeping the final decision in human hands.",
          "I designed webhooks with an immediate 200 response and deferred processing to prevent response delays on the job application portal.",
        ],
        results: [
          "I implemented the complete workflow in n8n using 39 orchestrated nodes and persistence in Google Sheets across 13 columns.",
          "I established three compatibility tiers: priority review at 80% or more, manual between 60% and 79%, and secondary with less than 60%.",
        ],
        learnings: [
          "I learned how to structure prompts to enforce strict JSON from an LLM and strip markdown code blocks before processing.",
          "I reinforced frontend integration with automations using webhooks, CORS management, and loading states.",
        ],
      },
    },
    {
      id: "campus-libreria",
      title: "Campus Library API",
      repo: "Campus-Libreria",
      summary:
        "Spring Boot REST API to manage books and loans to members, with late fees and two notice channels: email and SMS.",
      stack: ["Java", "APIs REST", "Spring Boot", "Spring Data JPA", "MySQL", "Lombok", "springdoc OpenAPI"],
      metrics: [
        { value: "10", label: "REST endpoints" },
        { value: "14", label: "loan days" },
        { value: "32", label: "Java files" },
      ],
      repoUrl: "https://github.com/Eidan210/Campus-Libreria",
      category: "Backend · Java",
      buddy: {
        challenge:
          "Lending books to members means keeping three things in check at once: whether the book is available, when the loan is due, and how much to charge for a late return, which changes depending on whether the member is a student.",
        architecture:
          "With Java 25 and Spring Boot 4.1.2: two REST controllers, for books and loans, each with its own service, JPA repositories, and DTOs as records; the input ones are validated with Bean Validation. Late fees (CalculadoraMulta: MultaEstandar and MultaEstudiante) and notices (Notificador: EmailNotificador and SmsNotificador) are strategies behind their interfaces that today only return the text with the channel prefix. springdoc OpenAPI generates the documentation, and the Postman collection is in docs/.",
        takeaway:
          "Late fees and notices are rules that change by case: each one sits behind its interface with two implementations, and Spring picks which one to use with @Primary or @Qualifier.",
      },
    },
    {
      id: "mym",
      title: "Mym Designsx",
      repo: "Proyecto-Automatizacion-mym",
      summary:
        "Customizable apparel store built as a pure JavaScript SPA, with an automation backend powered by n8n, PostgreSQL, Gmail, and Google Sheets.",
      stack: ["JavaScript", "n8n", "PostgreSQL", "Gmail", "Google Sheets"],
      metrics: [
        { value: "8", label: "JS modules" },
        { value: "19 %", label: "VAT at checkout" },
      ],
      repoUrl: "https://github.com/Eidan210/Proyecto-Automatizacion-mym",
      demoUrl: "https://eidan210.github.io/Proyecto-Automatizacion-mym/app/index.html",
      image: "./proyectos/mym-designsx.webp",
      category: "Live · Full flow",
      buddy: {
        challenge:
          "A custom product store needs customers to design their apparel, check out, and receive a receipt without relying on third-party e-commerce platforms.",
        architecture:
          "Framework-free SPA across 8 single-responsibility modules: catalog, customizer, cart with VAT, auth, and admin panel. n8n acts as the backend: persists users in PostgreSQL, sends receipts via Gmail, and logs orders in Sheets.",
        takeaway: "A large vanilla JavaScript frontend talking to real services. And it's live: you can try it.",
      },
      caseStudy: {
        problem: "I identified the need to sell custom garments without paying third-party platform commissions or being locked into closed catalogs.",
        solution: "I built a pure JavaScript SPA without frameworks, backed by n8n workflows for users, receipts, and orders.",
        decisions: [
          "I structured navigation using a custom router that toggles section visibility on a single page without reloading.",
          "I used n8n as the backend via three specialized webhooks to avoid developing and maintaining a dedicated server.",
          "I stored cart, favorites, orders, and session state in localStorage and sessionStorage to preserve client-side state without a frontend database.",
        ],
        results: [
          "I integrated a customizer supporting up to 50 characters of text, 6 selectable fonts, and an interactive preview.",
          "I added automatic 19% VAT calculation in the cart and completed the checkout loop with email confirmations.",
        ],
        learnings: [
          "I learned to coordinate a dependency-free frontend architecture divided into eight single-responsibility modules.",
          "I recognized that Base64-encoding credentials is not encryption and requires hashing algorithms like bcrypt in production.",
        ],
      },
    },
    {
      id: "cafeteria",
      title: "Coffee Shop Design Patterns",
      repo: "cafeteria-patrones",
      summary:
        "Java console app that models a coffee shop's orders with three design patterns: Decorator for add-ons, Strategy for discounts, and Observer to announce when an order is ready.",
      stack: ["Java", "Design patterns", "Maven"],
      metrics: [
        { value: "3", label: "patterns" },
        { value: "5", label: "test orders" },
        { value: "16", label: "classes and interfaces" },
      ],
      repoUrl: "https://github.com/Eidan210/cafeteria-patrones",
      category: "Java · Patterns",
      live: "java",
      // Sesión real: compilado con mvn compile y ejecutado el 2026-10-22; es la salida del programa, sin editar.
      terminal: {
        title: "cafeteria-patrones — java",
        lines: [
          { out: "$ ", input: "java -cp target/classes org.example.Main" },
          { out: "--- Pedido 1 ---" },
          { out: "Bebida: Café" },
          { out: "Total: 3000" },
          { out: "Hola Ana, tu pedido #1 está listo: Café" },
          { out: " " },
          { out: "" },
          { out: "--- Pedido 2 ---" },
          { out: "Bebida: Café + Leche" },
          { out: "Total: 3150" },
          { out: "Hola Luis, tu pedido #2 está listo: Café + Leche" },
          { out: "[PANTALLA] Pedido N.2 Listo." },
          { out: " " },
          { out: "" },
          { out: "--- Pedido 3 ---" },
          { out: "Bebida: Café + Shot Extra + Shot Extra + Leche" },
          { out: "Total: 5500" },
          { out: "Hola Marta, tu pedido #3 está listo: Café + Shot Extra + Shot Extra + Leche" },
          { out: "[PANTALLA] Pedido N.3 Listo." },
          { out: " " },
          { out: "" },
          { out: "--- Pedido 4 ---" },
          { out: "Bebida: Café + Shot Extra + Canela" },
          { out: "Total: 4800" },
          { out: "[PANTALLA] Pedido N.4 Listo." },
          { out: " " },
          { out: "" },
          { out: "--- Pedido 5 ---" },
          { out: "Bebida: Café + Shot Extra + Canela + Leche" },
          { out: "Total: 4240" },
          { out: "Hola Pedro, tu pedido #5 está listo: Café + Shot Extra + Canela + Leche" },
          { out: "[PANTALLA] Pedido N.5 Listo." },
        ],
      },
      buddy: {
        challenge:
          "A coffee shop with add-ons that combine, several discount rules, and order-ready notices. With if/else and one class per combination, every new add-on or discount would mean touching code that already works.",
        architecture:
          "Decorator: each add-on (milk, cinnamon, extra shot) wraps the drink and adds its price. Strategy: the order receives the discount rule and just asks it for the result. Observer: when marked ready, it notifies the customer and the display without knowing their classes.",
        takeaway:
          "All three patterns rest on the same idea: programming against interfaces. A new add-on or discount is a new class, without touching the existing ones.",
      },
      caseStudy: {
        problem: "I set out to model a coffee shop's orders with combinable add-ons, variable discounts, and order-ready notices without filling the code with if/else or creating a class for every combination.",
        solution: "I built a Java console app that combines three design patterns: Decorator for add-ons, Strategy for discounts, and Observer for notifications.",
        decisions: [
          "I made each add-on extend ExtraDecorator and wrap another Bebida, so add-ons can be combined and repeated without a class for every combination.",
          "I defined the Descuento interface so Pedido applies the strategy it receives without any if/else between discount types.",
          "I implemented PedidoListoObserver so each order chooses whom to notify: the customer, the display, both, or neither.",
        ],
        results: [
          "I validated the design with 5 test orders; two use the same discount strategy with opposite results depending on the minimum amount.",
          "I added PatronesPrueba to check each pattern separately, alongside the Main class with the 5 orders.",
        ],
        learnings: [
          "I confirmed that Decorator, Strategy, and Observer rest on the same idea: programming against interfaces instead of concrete classes.",
          "I learned that adding a new discount rule means creating a class, without modifying Pedido.",
        ],
      },
    },
    {
      id: "frescura-total-proyecto-java",
      title: "Frescura Total ERP",
      repo: "Frescura-Total-Proyecto-Java",
      summary:
        "Console ERP in Java 21 and MySQL for a food warehouse, built by a three-person team: FEFO lots, sales, suppliers, and logistics.",
      stack: ["Java", "MySQL", "JDBC", "Maven", "ZXing"],
      role: "Inventory module: FEFO lots, quarantine, quality inspection, waste, and traceability.",
      metrics: [
        { value: "9", label: "inventory options" },
        { value: "4", label: "lot states" },
        { value: "7", label: "days of expiry warning" },
      ],
      repoUrl: "https://github.com/Eidan210/Frescura-Total-Proyecto-Java",
      category: "Backend · Java · Team",
      buddy: {
        challenge:
          "In a food warehouse, a lot that expires unsold is lost money: the lot that expires first has to go out first, lots with quality problems must be isolated, and it has to be possible to trace which customers received each lot.",
        architecture:
          "A console menu with four modules (inventory, sales, suppliers, and logistics) following MVC with DAO over MySQL through JDBC. Only inventory and sales have a service layer for business rules; the other modules call the DAO directly.",
        takeaway:
          "Eidan built the inventory module: a lot's state comes from its date alone (available, near expiry at 7 days or fewer, expired), quarantine is a separate state with inspection and waste records, and traceability reaches the customers.",
      },
    },
    {
      id: "examenes",
      title: "Exam Platform",
      repo: "examen",
      summary: "Exam creation and taking with countdown timer and controlled access, built without frameworks.",
      stack: ["JavaScript ES6+", "HTML5", "CSS3"],
      metrics: [
        { value: "3", label: "modules" },
        { value: "66 KB", label: "of JavaScript" },
      ],
      repoUrl: "https://github.com/Eidan210/examen",
      demoUrl: "./demos/examenes/index.html?lang=en",
      image: "./proyectos/examenes.webp",
      category: "Frontend",
      buddy: {
        challenge: "Assessing students with standalone forms doesn't allow controlling response time or restricting access.",
        architecture:
          "Three independent modules—login, test creation portal, and timed exam environment—sharing state via local storage.",
        takeaway: "State management, timers, and dynamic rendering, all without libraries. This is where you learn how what frameworks hide really works.",
      },
      caseStudy: {
        problem: "I identified that evaluating students with uncontrolled forms prevented setting time limits, restricting access, or grading objectively.",
        solution: "I developed a pure JavaScript web platform to manage exams and take them under a countdown timer.",
        decisions: [
          "I encapsulated login and exam taking into Web Components with Shadow DOM to isolate logic and visual styling.",
          "I calculated remaining time from the initial timestamp to prevent page refreshes from resetting the countdown.",
          "I centralized persistence in localStorage to store users, exam catalogs, and test results without backend dependencies.",
        ],
        results: [
          "I configured mandatory exam submission when the countdown reaches zero alongside instant score calculation.",
          "I structured the solution into modules separating login, instructor portal, and the testing environment.",
        ],
        learnings: [
          "I proved the viability of managing complex state, dynamic rendering, and views without relying on frameworks.",
          "I recognized the security risk of storing plaintext passwords in localStorage as a limitation for production environments.",
        ],
      },
    },
    {
      id: "carrera",
      title: "Race Condition in Java",
      repo: "condicion-de-carrera-java",
      summary:
        "Concurrency practice: 5 threads deposit into the same account, triggering a race condition that loses deposits, then fixing it two ways—with synchronized and with AtomicInteger.",
      stack: ["Java", "Concurrency", "Maven"],
      metrics: [
        { value: "5", label: "threads" },
        { value: "500,000", label: "deposits" },
        { value: "2", label: "fixes" },
      ],
      repoUrl: "https://github.com/Eidan210/condicion-de-carrera-java",
      category: "Java · Concurrency",
      live: "simulation",
      // Sesión real (2026-10-22, mvn compile): primero depositar() sin synchronized, la prueba de 100.000
      // depósitos por hilo del README; después la versión final con AtomicInteger.
      terminal: {
        title: "condicion-de-carrera-java — java",
        lines: [
          { out: "# unprotected: saldo += monto" },
          { out: "$ ", input: "java -cp target/classes org.example.Main" },
          { out: "Esperado: 500000" },
          { out: "Real: 242882" },
          { out: "$ ", input: "java -cp target/classes org.example.Main" },
          { out: "Esperado: 500000" },
          { out: "Real: 237610" },
          { out: "" },
          { out: "# with AtomicInteger: addAndGet(monto)" },
          { out: "$ ", input: "java -cp target/classes org.example.Main" },
          { out: "Esperado: 500000" },
          { out: "Real: 500000" },
        ],
      },
      buddy: {
        challenge:
          "Five threads deposit 1 into the same account, 100,000 times each. It should total 500,000, but without protection the balance comes out wrong—and different on every run—without a single error being thrown.",
        architecture:
          "saldo += monto looks like one operation, but it's three: read, add, and write. He first protects it with synchronized, one thread at a time; then he replaces it with AtomicInteger, which does all three in a single indivisible operation.",
        takeaway:
          "A race condition throws no exceptions: the program ends normally with a wrong result. That's why Eidan tests it under heavy load and several times.",
      },
      caseStudy: {
        problem: "I wanted to understand why a balance shared between threads loses deposits: with 5 threads depositing 100,000 times each, only 137,552 of the expected 500,000 were recorded.",
        solution: "I built a bank account shared by 5 threads that first triggers the race condition and then fixes it in two ways: with synchronized and with AtomicInteger.",
        decisions: [
          "I kept the buggy version in the first commit so the history tells the story: the failure, the synchronized fix, and the switch to AtomicInteger.",
          "I protected depositar() with synchronized so only one thread at a time runs read, add, and write.",
          "I replaced the int with an AtomicInteger and addAndGet, which makes the operation indivisible using compare-and-swap and retries on its own if another thread changed the value.",
        ],
        results: [
          "I documented the failure with screenshots: with 1,000 deposits per thread the balance changed on every run, and with 100,000 more than half was lost.",
          "With both fixes, the final balance consistently matches the expected 500,000.",
        ],
        learnings: [
          "I learned that a race condition is intermittent: one correct run doesn't prove the code is safe.",
          "I compared when each fix fits best: synchronized to protect several related operations and AtomicInteger for counters and simple values.",
        ],
      },
    },
    {
      id: "videojuegos",
      title: "Video Game Search App",
      repo: "Control-De-Apis-JS",
      summary: "RAWG REST API client built with async/await and explicit error handling.",
      stack: ["JavaScript", "APIs REST", "async/await"],
      metrics: [
        { value: "3", label: "filter criteria" },
        { value: "9,7 KB", label: "total size" },
      ],
      repoUrl: "https://github.com/Eidan210/Control-De-Apis-JS",
      demoUrl: "./demos/videojuegos/index.html?lang=en",
      image: "./proyectos/videojuegos.webp",
      category: "REST API",
      buddy: {
        challenge: "Displaying data from an external service without reloading the page or crashing when the API fails.",
        architecture:
          "Validates the API key and identifier, verifies the HTTP status, parses JSON, and displays distinct messages for each type of error.",
        takeaway: "The key detail: handling errors in the response, not just the request. A fetch that doesn't throw isn't necessarily a fetch that succeeded.",
      },
      caseStudy: {
        problem: "I needed to consume a public video game API ensuring dynamic rendering and resilience to network or parameter errors.",
        solution: "I built a web search app in JavaScript that queries the RAWG REST API with asynchronous requests without reloading the page.",
        decisions: [
          "I validated response.ok and payload content alongside the try-catch block to catch HTTP failures that do not trigger fetch errors.",
          "I configured the metacritic parameter by sending the same value as minimum and maximum to filter exact scores per the documentation.",
          "I assigned fallback text using the logical OR operator in templates to prevent undefined values when fields were missing.",
        ],
        results: [
          "I implemented three search modes: unique identifier, release date range, and Metacritic score.",
          "I added API key validation and red visual warnings for empty query results or invalid inputs.",
        ],
        learnings: [
          "I adopted async/await syntax to write cleaner asynchronous calls compared to chained promises with then.",
          "I reinforced the habit of reading API documentation thoroughly to take advantage of specific filters like matching ranges.",
        ],
      },
    },
    {
      id: "taller-java",
      title: "Java Workshop",
      repo: "Cajero",
      summary:
        "Java console application with 5 use cases in a single menu—ATM, academic records, online store, address book, and curved grading—solving 25 OOP exercises.",
      stack: ["Java", "POO", "Maven"],
      metrics: [
        { value: "25", label: "exercises" },
        { value: "5", label: "use cases" },
        { value: "19", label: "classes" },
      ],
      repoUrl: "https://github.com/Eidan210/Cajero",
      category: "Java · OOP",
      live: "java",
      // Sesión real: compilado con javac y ejecutado con la cuenta de prueba del README (2026-10-13).
      terminal: {
        title: "Cajero — java",
        lines: [
          { out: "$ ", input: "java -cp target/classes com.mycompany.cajero.Cajero" },
          { out: "----------- MENU OPCIONES -----------" },
          { out: "1. Cajero Automatico" },
          { out: "2. Registro Academico" },
          { out: "3. Simulación de Tienda Online" },
          { out: "4. Agenda de Contactos" },
          { out: "5. Sistema de Notas con Curva" },
          { out: "6. Salir" },
          { out: "======================================" },
          { out: "Elija una opcion: ", input: "1" },
          { out: "" },
          { out: "        Cajero Electronico" },
          { out: "Ingrese el titular: ", input: "Ana" },
          { out: "Ingrese su pin: ", input: "1234" },
          { out: "Acceso Permitido. Bienvenido Ana (Cuenta de Ahorro)" },
          { out: "" },
          { out: " ----- MENU CAJERO -----" },
          { out: "1. Consultar Saldo" },
          { out: "2. Depositar" },
          { out: "3. Retirar" },
          { out: "4. Transferir" },
          { out: "5. Estadisticas" },
          { out: "6. Consultar Movimientos" },
          { out: "7. Salir" },
          { out: "================================" },
          { out: "", input: "2" },
          { out: "================================" },
          { out: "Ingrese el monto a depositar: ", input: "50000" },
          { out: "Deposito Realizado Correctamente" },
          { out: "Interes ganado: +$500,00" },
          { out: "Nuevo saldo: 550500.0" },
          { out: "================================" },
        ],
      },
      buddy: {
        challenge:
          "A practice guide with 25 exercises spread across 5 distinct use cases. Solved separately, they would be 25 standalone programs, difficult to run and review.",
        architecture:
          "A console menu and one package per use case. The ATM models inheritance with an abstract Cuenta class yielding savings accounts with interest and checking accounts with overdraft; the address book saves to and loads from a file, academic records export reports to .txt, and numeric inputs catch InputMismatchException to prompt for input again.",
        takeaway:
          "It's his first Java repository and it already uses genuine OOP: abstract classes, inheritance, collections with ArrayList, and validation on every input.",
      },
      caseStudy: {
        problem: "I set out to consolidate 25 practical object-oriented programming exercises into a single executable program.",
        solution: "I built an interactive console menu that groups the exercises into independent thematic packages.",
        decisions: [
          "I designed a class hierarchy with the abstract Cuenta class to reuse shared logic between checking and savings accounts.",
          "I implemented flat-file persistence to save and load the contact address book when opening or closing the application.",
          "I applied exception handling with try-catch to catch InputMismatchException whenever the user enters non-numeric input.",
        ],
        results: [
          "I solved all 25 extension exercises distributed across 19 classes and 6 organized packages.",
          "I configured decimal reading with comma separators according to the Colombian regional standard with automatic retries.",
        ],
        learnings: [
          "I practiced applying abstraction and polymorphism to model differentiated banking behaviors.",
          "I reinforced dynamic in-memory collection management using ArrayList for records and contacts without predefined size limits.",
        ],
      },
    },
    {
      id: "libreria-jdbc-mvc",
      title: "JDBC Bookstore",
      repo: "libreria-jdbc-mvc",
      summary:
        "Console CRUD for books with Java 21, plain JDBC, and MySQL, organized as MVC with DAO: the SQL lives in a single class and data is validated before it touches the database.",
      stack: ["Java", "JDBC", "MySQL", "Maven"],
      metrics: [
        { value: "5", label: "Java classes" },
        { value: "5", label: "DAO operations" },
        { value: "4", label: "layers" },
      ],
      repoUrl: "https://github.com/Eidan210/libreria-jdbc-mvc",
      category: "Java · JDBC",
      // Same output as the repo README (and its docs/capturas/consola.png screenshot). The program prints in Spanish.
      terminal: {
        title: "libreria-jdbc-mvc — Main",
        lines: [
          { out: "Libro registrado exitosamente: Noches Blancas" },
          { out: "Libro registrado exitosamente: Habitos Atomicos" },
          { out: "Libro actualizado exitosamente: Noches Blancas" },
          { out: "No existe un libro con id 99" },
          { out: "Debes ingresar un Autor" },
          { out: "Libro eliminado exitosamente: 2" },
          { out: "No existe el libro con id 99" },
          { out: "Debes ingresar un ID" },
          { out: "--- Libros ---" },
          { out: "1. Noches Blancas - Fiódor Dostoyevski - $25,00" },
          { out: "--- Libros ---" },
          { out: "1. Noches Blancas - Fiódor Dostoyevski - $25,00" },
        ],
      },
      buddy: {
        challenge:
          "Talking to a database from Java without mixing the SQL with the logic or with what gets printed, and without letting invalid data reach MySQL.",
        architecture:
          "Four layers: Libro is an immutable record; LibroDao is the only class with SQL and JDBC (insertar, listar, buscarPorAutor, actualizar, and eliminar) and declares SQLException with throws; LibroView only prints; LibroController validates, calls the DAO, and turns errors into messages. Every query uses PreparedStatement and the password comes from the DB_PASS environment variable.",
        takeaway:
          "executeUpdate() returns the affected rows: that's how the controller knows whether an id existed and reports \"it doesn't exist\" instead of failing silently.",
      },
      caseStudy: {
        problem: "I wanted to learn how to connect Java to MySQL with plain JDBC and how to separate responsibilities, using a console application that manages a bookstore's books.",
        solution: "I built a complete CRUD with MVC and DAO: register, list, search by author, update, and delete books.",
        decisions: [
          "I concentrated all the SQL and JDBC in LibroDao, which prints nothing and propagates the SQLException; only the controller turns it into a message for the user.",
          "I used PreparedStatement with ? in every query to prevent SQL injection, and try-with-resources to close Connection, PreparedStatement, and ResultSet.",
          "I validated in the controller with reusable private methods (datosValidos and idValido): register and update validate the same things and invalid data never reaches MySQL.",
        ],
        results: [
          "The result is a complete CRUD over MySQL in 5 Java classes organized in 4 layers.",
          "Updating or deleting an id that doesn't exist raises no error: executeUpdate() returns 0 rows and the controller reports that it doesn't exist.",
        ],
        learnings: [
          "I learned the difference between executeUpdate() (INSERT, UPDATE, and DELETE) and executeQuery() (SELECT), and that JDBC parameters start at 1.",
          "I learned to separate responsibilities with MVC + DAO: the DAO declares the exception with throws and the controller catches it with try/catch.",
        ],
      },
    },
    {
      id: "campustech",
      title: "CampusTech v2.0",
      repo: "CampusTech-V2.0-Eidan",
      summary: "Inventory management in Python with modular architecture, input validation, and JSON persistence.",
      stack: ["Python", "JSON", "Arquitectura modular"],
      metrics: [
        { value: "5", label: "modules" },
        { value: "v2.0", label: "rewrite" },
      ],
      repoUrl: "https://github.com/Eidan210/CampusTech-V2.0-Eidan",
      // Sesión real: el programa del repo ejecutado con Python 3.13 el 2026-10-22; la misma salida que da la terminal en vivo.
      terminal: {
        title: "CampusTech v2.0 \u2014 python",
        lines: [
          { out: "$ ", input: "python menu.py" },
          { out: "Se cargaron 5 producto(s) desde 'Productos.json'." },
          { out: "" },
          { out: "==========================================================" },
          { out: "        Sistema Modular de Gestión \"CampusTech v2.0\"" },
          { out: "==========================================================" },
          { out: "Seleccione una opción:" },
          { out: "" },
          { out: "1. Registrar Producto Tecnologico" },
          { out: "2. Visualizar Productos" },
          { out: "3. Reporte de Categorías" },
          { out: "4. Salir" },
          { out: "==========================================================" },
          { out: "Cual Opcion desea usar hoy: ", input: "2" },
          { out: "" },
          { out: "=============================================" },
          { out: "            Visualizar Productos" },
          { out: "=============================================" },
          { out: "Los Productos se mostraran ordenados por precio de menor a mayor" },
          { out: "" },
          { out: "" },
          { out: "Se mostraran los datos en la terminal a continuacion: " },
          { out: "" },
          { out: "╒══════════╤═════════╤══════════════╤═══════════════╕" },
          { out: "│  Precio  │  Stock  │  Categoria   │   Producto    │" },
          { out: "╞══════════╪═════════╪══════════════╪═══════════════╡" },
          { out: "│  20000   │    5    │  Audifonos   │    Airpods    │" },
          { out: "├──────────┼─────────┼──────────────┼───────────────┤" },
          { out: "│  45000   │   10    │  Celulares   │    Iphone     │" },
          { out: "├──────────┼─────────┼──────────────┼───────────────┤" },
          { out: "│  50000   │   15    │  Cargadores  │ 120w cargador │" },
          { out: "├──────────┼─────────┼──────────────┼───────────────┤" },
          { out: "│  90000   │   20    │ Computadores │    Victus     │" },
          { out: "├──────────┼─────────┼──────────────┼───────────────┤" },
          { out: "│  100000  │   40    │   Relojes    │  Smartwatch   │" },
          { out: "╘══════════╧═════════╧══════════════╧═══════════════╛" },
          { out: "=============================================" },
          { out: "       TOTAL Precios: $305000.0" },
          { out: "=============================================" },
          { out: "" },
          { out: "¿Desea Intentarlo denuevo S/N ? " },
        ],
      },
      category: "Backend · Python",
      live: "python",
      buddy: {
        challenge: "Manual inventory tracking produces inconsistent data, with no traceability or grouping by category.",
        architecture:
          "Five single-responsibility modules—registration, display, reports, data, and menu—with input validation and explicit confirmation before saving.",
        takeaway: "Born from rewriting a monolithic v1. The refactor IS the project: Eidan revisits what already works.",
      },
      caseStudy: {
        problem: "Manual record-keeping led to inconsistencies, and the original inventory version was a monolithic script that was difficult to maintain.",
        solution: "I rewrote the system in Python, distributing functionality across five independent modules with JSON persistence.",
        decisions: [
          "I centralized data management and storage in Productos.py so changes to persistence would not affect other modules.",
          "I manually implemented bubble sort instead of delegating to built-in functions to exercise core algorithms.",
          "I incorporated a recovery mechanism for corrupted JSON files to start with an empty list instead of crashing execution.",
        ],
        results: [
          "I structured the system into five modules dedicated to menu, product creation, sorted display, unique categories, and storage.",
          "I formatted terminal listings and reports using fancy_grid tables generated with the tabulate library.",
        ],
        learnings: [
          "I refactored legacy code to transition from a monolithic structure to a decoupled, maintainable architecture.",
          "I practiced data validation at system boundaries by verifying numeric types, positive ranges, and handling ValueError exceptions.",
        ],
      },
    },
    {
      id: "gastos",
      title: "Expense Tracker",
      repo: "Moneda",
      summary: "Python CLI to track expenses and aggregate them by day, week, and month, with JSON persistence.",
      stack: ["Python", "JSON", "CLI"],
      metrics: [
        { value: "6", label: "modules" },
        { value: "3", label: "periods" },
      ],
      repoUrl: "https://github.com/Eidan210/Moneda",
      // Sesión real: el programa del repo ejecutado con Python 3.13 el 2026-10-22; la misma salida que da la terminal en vivo.
      terminal: {
        title: "Moneda \u2014 python",
        lines: [
          { out: "$ ", input: "python proyecto_python.py" },
          { out: "Se cargaron 2 gasto(s) desde 'gastos.json'." },
          { out: "" },
          { out: "=============================================" },
          { out: "        Simulador de Gasto Diario" },
          { out: "=============================================" },
          { out: "Seleccione una opción:" },
          { out: "" },
          { out: "1. Registrar nuevo gasto" },
          { out: "2. Listar gastos" },
          { out: "3. Calcular total de gastos" },
          { out: "4. Generar reporte de gastos" },
          { out: "5. Salir" },
          { out: "=============================================" },
          { out: "Cual Opcion desea usar hoy: ", input: "3" },
          { out: "" },
          { out: "=============================================" },
          { out: "          Calcular Total de Gastos" },
          { out: "=============================================" },
          { out: "Seleccione el periodo de cálculo:" },
          { out: "" },
          { out: "1. Calcular total diario" },
          { out: "2. Calcular total semanal" },
          { out: "3. Calcular total mensual" },
          { out: "4. Regresar al menú principal" },
          { out: "=============================================" },
          { out: "" },
          { out: "Que Opcion Desea Usar: ", input: "1" },
          { out: "Ingrese la fecha que desea para mostrar los gastos de esa fecha: Formato YYYY-MM-DD: ", input: "2026-03-27" },
          { out: "" },
          { out: "╒════════════╤══════════════════════════════╕" },
          { out: "│   Fecha    │  Total Gastos Diarios (COP)  │" },
          { out: "╞════════════╪══════════════════════════════╡" },
          { out: "│ 2026-03-27 │           1140000            │" },
          { out: "╘════════════╧══════════════════════════════╛" },
          { out: "" },
          { out: "Desea volver al menu principal? S/N: " },
        ],
      },
      category: "CLI · Python",
      live: "python",
      buddy: {
        challenge: "Loose expense notes can't be totaled by time period, filtered, or turned into reports.",
        architecture: "Six dedicated modules—entry, listing, calculation, reporting, data, and menu—with terminal table output.",
        takeaway: "Time-period data aggregation and strict separation of concerns in a compact, well-structured project.",
      },
      caseStudy: {
        problem: "Unstructured expense tracking made it impossible to total by date, filter categories, or reconcile transactions across different currencies.",
        solution: "I developed a Python CLI across six modules that converts currencies to COP and totals expenses by day, week, and month.",
        decisions: [
          "I isolated loading and saving in gastos_data.py so all submodules operate on a single source of truth.",
          "I standardized conversion using fixed COP exchange rates to enable comparisons without losing the original currency or value.",
          "I used ISO YYYY-MM-DD dates to calculate filters and time ranges through direct string comparisons.",
        ],
        results: [
          "I built six single-purpose modules protected with the if __name__ == '__main__': conditional block.",
          "I generated daily, weekly, and monthly reports presented in fancy_grid tables or exported to JSON files.",
        ],
        learnings: [
          "I practiced separation of concerns by distributing menus, mathematical operations, and persistence across independent modules.",
          "I reinforced time-based aggregation logic using exact date matching and range filtering for periodic calculations.",
        ],
      },
    },
  ],
};
