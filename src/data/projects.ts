/**
 * Proyectos destacados. Las capturas salen de la carpeta `docs/` de cada repo
 * o de la app real corriendo en local, y las sesiones de consola, de ejecutar
 * el programa real. Fuente de los textos: README de cada repositorio y
 * `Portafolio v3/data/projects.ts` (verificado 2026-09-08). El taller de Java
 * (`Cajero`) se contrastó con su código el 2026-10-13: 19 clases en 6
 * paquetes. CampusControl (`Mini-Hackaton-Grupo-Los-Bots`), la cafetería y la
 * condición de carrera se contrastaron con su README y su código el
 * 2026-10-22: las 57 pruebas salen de ejecutar `npm test` en el repo. Ese día
 * se recapturaron al doble de resolución CampusControl (su servidor con PGlite
 * y el acceso de demostración), Exámenes (la demo de `public/demos/`) y
 * Preselección (el portal del repo, en su modo oscuro). El orden del array es
 * el de relevancia: el primero es el destacado. Las métricas son cifras del
 * propio repo o del flujo, nunca estimaciones. `Campus-Libreria` no tiene
 * README: sus cifras salen de su código y de `build.gradle`, contrastadas el
 * 2026-11-27. `Frescura-Total-Proyecto-Java` (proyecto de equipo de tres personas)
 * se contrastó con su README y su código ese día; no lleva `caseStudy` porque el
 * README no documenta el proceso ni los aprendizajes del equipo. El 2026-12-05 Eidan
 * confirmó su parte —el módulo de inventario— y las cifras de la tarjeta pasaron a ser
 * las de ese módulo (`role`). `libreria-jdbc-mvc` se contrastó ese día con su README y su
 * código: 5 clases Java; su sesión de consola es la salida documentada del propio README.
 *
 * El bloque `buddy` es lo que cuenta la mascota en el explicador: reformula
 * problema → arquitectura → aprendizaje sin añadir datos nuevos.
 *
 * El bloque `caseStudy` sale del README de cada repo: cada afirmación se
 * contrastó con una cita literal del README o de sus metadatos (2026-10-14; el de
 * CampusTech Hub, con su README el 2026-12-10).
 */
import { pick } from "@/i18n/lang";
import { en } from "@/data/en/projects";
import type { Project } from "@/lib/types";

const es = {
  projects: [
  {
    id: "campuscontrol",
    title: "CampusControl",
    repo: "Mini-Hackaton-Grupo-Los-Bots",
    summary:
      "App full-stack hecha en una hackatón como líder técnico de un equipo de 4: reservas de espacios, préstamo de equipos e incidencias que una IA clasifica y prioriza.",
    stack: ["React", "Node.js", "Express", "PostgreSQL", "Zod", "Nemotron (IA)"],
    metrics: [
      { value: "7", label: "reglas de negocio" },
      { value: "57", label: "pruebas automatizadas" },
      { value: "5", label: "roles" },
    ],
    repoUrl: "https://github.com/Eidan210/Mini-Hackaton-Grupo-Los-Bots",
    demoUrl: "https://mini-hackaton-grupo-los-bots.onrender.com",
    image: "./proyectos/campuscontrol.webp",
    category: "Full-stack · IA",
    buddy: {
      challenge:
        "Campuslands crece rápido y las aulas, los equipos y las incidencias dependían de registros dispersos: aulas reservadas dos veces, equipos dañados que se seguían prestando e incidencias que nadie priorizaba.",
      architecture:
        "React 19 con Vite en el frontend y una API en Express 5 que valida con Zod y guarda en PostgreSQL (Supabase). Las 7 reglas de negocio viven en un solo archivo y se pueden cambiar en vivo; la IA (Nemotron) solo clasifica incidencias y sugiere un espacio alternativo, y su JSON se valida antes de usarse.",
      takeaway:
        "La IA propone y la persona confirma: si el modelo falla, el sistema lo dice y deja clasificar a mano, nunca inventa una respuesta. Y Eidan lideró la parte técnica de un equipo de 4.",
    },
    caseStudy: {
      problem: "Junto a mi equipo identifiqué que en Campuslands las aulas se reservaban dos veces, los equipos dañados se seguían prestando y nadie priorizaba las incidencias, porque todo dependía de registros dispersos.",
      solution: "Construimos en una hackatón un sistema único para reservar espacios, prestar equipos y reportar incidencias; como líder técnico me encargué del backend, la base de datos y las reglas de negocio.",
      decisions: [
        "Concentré las 7 reglas de negocio en un único archivo, puras y testeadas, para poder cambiarlas en vivo ante el jurado y que la IA nunca pudiera saltarse una regla.",
        "Validé con Zod cada respuesta de la IA contra los catálogos de categorías, prioridades y áreas, con un reintento si el formato no cumple y respaldo a otro modelo Nemotron si el principal no responde.",
        "Hice que la carga de los CSV oficiales valide fila por fila: lo válido se guarda y lo inconsistente se rechaza con su motivo para revisarlo en Datos importados.",
      ],
      results: [
        "Entregamos 7 reglas de negocio (R1–R7) que el administrador puede activar o desactivar en vivo desde la pantalla Reglas activas.",
        "El sistema quedó con 5 roles validados en el servidor y 57 pruebas automatizadas sobre las reglas y el importador de datos.",
      ],
      learnings: [
        "Aprendí a poner a la IA dentro de límites: propone, las reglas deterministas deciden las consecuencias y la persona confirma.",
        "Practiqué coordinar a 4 personas con una rama por integrante y la integración de todas en main.",
      ],
    },
  },
  {
    id: "campustech-hub",
    title: "CampusTech Hub",
    repo: "campustech-workshops-hub",
    summary:
      "Plataforma full stack para publicar talleres y mentorías técnicas e inscribirse a ellos: API REST en Spring Boot con JWT y roles, PostgreSQL y un cliente web sin frameworks. Proyecto de equipo de cuatro personas.",
    stack: ["Java", "Spring Boot", "Spring Security", "JWT", "PostgreSQL", "JPA"],
    // Cifras del repo (contrastadas con su README y su código el 2026-12-10): los endpoints de los controladores de
    // talleres (5) e inscripciones (4), los estados de `WorkshopStatus` y los @Test de `backend/src/test`.
    role: "Talleres e inscripciones: cupos, estados del taller, inscribirse y cancelar; además, el esqueleto del repo y el esquema SQL.",
    metrics: [
      { value: "9", label: "endpoints de talleres e inscripciones" },
      { value: "4", label: "estados del taller" },
      { value: "31", label: "pruebas JUnit y MockMvc del equipo" },
    ],
    repoUrl: "https://github.com/Eidan210/campustech-workshops-hub",
    category: "Backend · Spring Boot · Equipo",
    buddy: {
      challenge:
        "Un campus que publica talleres necesita que nadie se inscriba cuando ya no hay cupo, que un taller terminado o cancelado no acepte a nadie más y que solo un administrador pueda crear talleres y cuentas.",
      architecture:
        "API REST en Spring Boot por capas (controladores con DTOs, servicios transaccionales y repositorios JPA) sobre PostgreSQL, protegida con Spring Security y JWT con dos roles, ADMIN y USER. El cliente es HTML, CSS y JavaScript con fetch, sin frameworks.",
      takeaway:
        "Eidan hizo talleres e inscripciones: un taller pasa de programado a en curso o cancelado, y de en curso a terminado, sin saltos; inscribirse ocupa un cupo y cancelar antes de empezar lo libera, y una inscripción cancelada se puede reactivar.",
    },
    caseStudy: {
      problem:
        "Un campus necesitaba publicar talleres y mentorías técnicas con cupos limitados, sin inscripciones duplicadas ni sobrecupos, y con cuentas que solo crea un administrador.",
      solution:
        "Construimos en equipo de cuatro una API REST en Spring Boot con JWT y roles sobre PostgreSQL, más un cliente web sin frameworks; yo me encargué de talleres e inscripciones, del esqueleto del repositorio y del esquema SQL.",
      decisions: [
        "Hice que la inscripción valide sus reglas y descuente el cupo en una sola transacción, con el taller bloqueado durante la operación, para que dos personas no ocupen el último cupo a la vez.",
        "Definí las transiciones permitidas entre estados: de programado a en curso o cancelado, y de en curso a finalizado; cancelar una inscripción solo se puede mientras el taller sigue programado.",
        "En el esquema, una restricción única por usuario y taller impide inscripciones duplicadas, y los cupos disponibles se calculan en vez de guardarse.",
      ],
      results: [
        "Entregué 9 endpoints de talleres e inscripciones, protegidos por rol, y documentados en Swagger junto con el resto de la API.",
        "El equipo dejó 31 pruebas con JUnit y MockMvc en el backend.",
      ],
      learnings: [
        "Practiqué llevar las reglas de negocio a la capa de servicio y a la base de datos, no solo al formulario.",
        "Trabajamos con una rama por integrante que se integra a develop mediante Pull Requests, con commits pequeños y con convención.",
      ],
    },
  },
  {
    id: "preseleccion",
    title: "Preselección Inteligente de Candidatos",
    repo: "Proyecto_n8n",
    summary:
      "Automatización de reclutamiento de punta a punta: Google Gemini evalúa el CV en PDF contra la vacante y n8n reparte el resultado entre Sheets, Gmail y Telegram.",
    stack: ["n8n", "Google Gemini", "JavaScript", "Google Sheets", "Gmail", "Telegram"],
    metrics: [
      { value: "13", label: "datos por candidato" },
      { value: "39", label: "nodos en n8n" },
      { value: "3", label: "niveles de compatibilidad" },
    ],
    repoUrl: "https://github.com/Eidan210/Proyecto_n8n",
    image: "./proyectos/preseleccion-n8n.webp",
    live: "simulation",
    category: "IA · Automatización",
    buddy: {
      challenge:
        "RR. HH. recibe decenas o cientos de CV en PDF por vacante. Revisarlos a mano toma días, y lo que el candidato escribe en el formulario no siempre coincide con su hoja de vida.",
      architecture:
        "Un flujo de 39 nodos en n8n donde Gemini puntúa la compatibilidad del CV con la vacante y la clasifica en tres niveles: revisión prioritaria desde el 80 %, manual entre el 60 y el 79 % y secundaria por debajo. Se guardan 13 datos por candidato en Sheets, se notifica por Gmail y Telegram, y un bot deja la decisión final en manos del reclutador.",
      takeaway:
        "Lo que más me gusta: la IA propone, pero el humano decide. Es human-in-the-loop por diseño, no por accidente.",
    },
    caseStudy: {
      problem: "Identifiqué que Recursos Humanos tardaba días revisando cientos de hojas de vida en PDF de forma manual.",
      solution: "Construí un flujo en n8n que evalúa el PDF con Google Gemini, registra el resultado en Google Sheets y notifica a RR. HH.",
      decisions: [
        "Configuré un nodo de código para limpiar y validar el JSON devuelto por Gemini, porque no se debe confiar a ciegas en las salidas estructuradas del LLM.",
        "Implementé el bot de Telegram con herramientas de solo lectura y acoté el prompt a modificar únicamente la columna Revision_RRHH, para mantener la decisión final en manos humanas.",
        "Diseñé webhooks con respuesta inmediata 200 y procesamiento posterior, para evitar demoras en la respuesta al portal de postulación.",
      ],
      results: [
        "Implementé el flujo completo en n8n mediante 39 nodos orquestados y persistencia en Google Sheets con 13 columnas.",
        "Establecí tres niveles de compatibilidad: revisión prioritaria con 80 % o más, manual entre 60 y 79 %, y secundaria con menos de 60 %.",
      ],
      learnings: [
        "Aprendí a estructurar prompts para exigir JSON estricto a un LLM y a limpiar el markdown antes de procesarlo.",
        "Reforcé la integración de frontends con automatizaciones mediante webhooks, gestión de CORS y estados de carga.",
      ],
    },
  },
  {
    id: "campus-libreria",
    title: "Librería Campus API",
    repo: "Campus-Libreria",
    summary:
      "API REST en Spring Boot para gestionar libros y préstamos a socios, con multas por retraso y dos canales de aviso: correo y SMS.",
    stack: ["Java", "APIs REST", "Spring Boot", "Spring Data JPA", "MySQL", "Lombok", "springdoc OpenAPI"],
    metrics: [
      { value: "10", label: "endpoints REST" },
      { value: "14", label: "días de préstamo" },
      { value: "32", label: "archivos Java" },
    ],
    repoUrl: "https://github.com/Eidan210/Campus-Libreria",
    category: "Backend · Java",
    buddy: {
      challenge:
        "Prestar libros a socios exige controlar tres cosas a la vez: si el libro está disponible, cuándo vence el préstamo y cuánto cobrar por el retraso, que cambia según el socio sea estudiante o no.",
      architecture:
        "Con Java 25 y Spring Boot 4.1.2: dos controladores REST, de libros y de préstamos, cada uno con su servicio, repositorios JPA y DTOs como records; los de entrada se validan con Bean Validation. Las multas (CalculadoraMulta: MultaEstandar y MultaEstudiante) y los avisos (Notificador: EmailNotificador y SmsNotificador) son estrategias detrás de su interfaz que hoy solo devuelven el texto con el prefijo del canal. La documentación la genera springdoc OpenAPI y la colección de Postman está en docs/.",
      takeaway:
        "La multa y el aviso son reglas que cambian según el caso: cada una vive tras su interfaz con dos implementaciones, y Spring elige cuál usar con @Primary o @Qualifier.",
    },
  },
  {
    id: "mym",
    title: "Mym Designsx",
    repo: "Proyecto-Automatizacion-mym",
    summary:
      "Tienda de prendas personalizables como SPA en JavaScript puro, con backend de automatización en n8n, PostgreSQL, Gmail y Google Sheets.",
    stack: ["JavaScript", "n8n", "PostgreSQL", "Gmail", "Google Sheets"],
    metrics: [
      { value: "8", label: "módulos JS" },
      { value: "19 %", label: "IVA en checkout" },
    ],
    repoUrl: "https://github.com/Eidan210/Proyecto-Automatizacion-mym",
    demoUrl: "https://eidan210.github.io/Proyecto-Automatizacion-mym/app/index.html",
    image: "./proyectos/mym-designsx.webp",
    category: "Live · Full flow",
    buddy: {
      challenge:
        "Una tienda de productos personalizados necesita que el cliente diseñe su prenda, compre y reciba su recibo sin depender de una plataforma de e-commerce de terceros.",
      architecture:
        "SPA sin frameworks en 8 módulos de responsabilidad única: catálogo, personalizador, carrito con IVA, auth y panel admin. n8n hace de backend: persiste usuarios en PostgreSQL, envía el recibo por Gmail y registra pedidos en Sheets.",
      takeaway: "Un frontend grande en JavaScript vanilla que habla con servicios reales. Y está desplegado: puedes probarlo.",
    },
    caseStudy: {
      problem: "Identifiqué la necesidad de vender prendas personalizadas sin asumir comisiones de plataformas de terceros ni catálogos cerrados.",
      solution: "Construí una SPA en JavaScript puro sin frameworks, respaldada por flujos en n8n para usuarios, recibos y pedidos.",
      decisions: [
        "Estructuré la navegación mediante un router propio que muestra u oculta secciones dentro de una sola página sin recargar.",
        "Utilicé n8n como backend mediante tres webhooks especializados, para evitar el desarrollo y mantenimiento de un servidor dedicado.",
        "Almacené carrito, favoritos, pedidos y sesión en localStorage y sessionStorage, para conservar el estado en el cliente sin base de datos en frontend.",
      ],
      results: [
        "Integré un personalizador con texto de hasta 50 caracteres, selección de 6 tipografías y vista previa interactiva.",
        "Añadí cálculo automático del IVA del 19 % en el carrito y completé el flujo con confirmación por correo.",
      ],
      learnings: [
        "Aprendí a coordinar una arquitectura frontend sin dependencias externas dividida en ocho módulos con responsabilidad única.",
        "Identifiqué que codificar credenciales en Base64 no equivale a cifrado y requiere algoritmos de hash como bcrypt en producción.",
      ],
    },
  },
  {
    id: "cafeteria",
    title: "Cafetería con patrones",
    repo: "cafeteria-patrones",
    summary:
      "App de consola en Java que modela los pedidos de una cafetería con tres patrones de diseño: Decorator para los extras, Strategy para los descuentos y Observer para avisar que el pedido está listo.",
    stack: ["Java", "Patrones de diseño", "Maven"],
    metrics: [
      { value: "3", label: "patrones" },
      { value: "5", label: "pedidos de prueba" },
      { value: "16", label: "clases e interfaces" },
    ],
    repoUrl: "https://github.com/Eidan210/cafeteria-patrones",
    category: "Java · Patrones",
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
        "Una cafetería con extras que se combinan, varias reglas de descuento y avisos de pedido listo. Con if/else y una clase por combinación, cada extra o descuento nuevo obligaría a tocar el código que ya funciona.",
      architecture:
        "Decorator: cada extra (leche, canela, shot) envuelve a la bebida y suma su precio. Strategy: el pedido recibe la regla de descuento y solo le pide el resultado. Observer: al marcarlo listo, avisa al cliente y a la pantalla sin conocer sus clases.",
      takeaway:
        "Los tres patrones se apoyan en lo mismo: programar contra interfaces. Un extra o un descuento nuevo es una clase nueva, sin tocar las que ya existen.",
    },
    caseStudy: {
      problem: "Me propuse modelar los pedidos de una cafetería con extras combinables, descuentos variables y avisos de pedido listo sin llenar el código de if/else ni crear una clase por cada combinación.",
      solution: "Construí una app de consola en Java que combina tres patrones de diseño: Decorator para los extras, Strategy para los descuentos y Observer para los avisos.",
      decisions: [
        "Hice que cada extra extienda ExtraDecorator y envuelva a otra Bebida, para combinar y repetir extras sin una clase por cada combinación.",
        "Definí la interfaz Descuento para que Pedido aplique la estrategia que recibe sin ningún if/else entre tipos de descuento.",
        "Implementé PedidoListoObserver para que cada pedido elija a quién avisar: al cliente, a la pantalla, a ambos o a ninguno.",
      ],
      results: [
        "Validé el diseño con 5 pedidos de prueba; dos usan la misma estrategia de descuento con resultados opuestos según el monto mínimo.",
        "Añadí PatronesPrueba para comprobar cada patrón por separado, además del Main con los 5 pedidos.",
      ],
      learnings: [
        "Comprobé que Decorator, Strategy y Observer se apoyan en lo mismo: programar contra interfaces en vez de clases concretas.",
        "Aprendí que agregar una regla de descuento nueva es crear una clase, sin modificar Pedido.",
      ],
    },
  },
  {
    id: "frescura-total-proyecto-java",
    title: "ERP Frescura Total",
    repo: "Frescura-Total-Proyecto-Java",
    summary:
      "ERP de consola en Java 21 y MySQL para una bodega de alimentos, desarrollado por un equipo de tres personas: lotes FEFO, ventas, proveedores y logística.",
    stack: ["Java", "MySQL", "JDBC", "Maven", "ZXing"],
    // Las cifras son las del módulo de Eidan (inventario): salen del README (9 opciones, 4 estados de lote) y de
    // `LotStatus.forExpiration`, que marca «por vencer» a 7 días o menos.
    role: "Módulo de inventario: lotes FEFO, cuarentena, inspección de calidad, mermas y trazabilidad.",
    metrics: [
      { value: "9", label: "opciones de inventario" },
      { value: "4", label: "estados de lote" },
      { value: "7", label: "días de alerta de vencimiento" },
    ],
    repoUrl: "https://github.com/Eidan210/Frescura-Total-Proyecto-Java",
    category: "Backend · Java · Equipo",
    buddy: {
      challenge:
        "En una bodega de alimentos, un lote que vence sin venderse es dinero perdido: hay que sacar primero el que vence antes, aislar los lotes con problemas de calidad y saber a qué clientes llegó cada uno.",
      architecture:
        "Menú de consola con cuatro módulos (inventario, ventas, proveedores y logística) en patrón MVC con DAO sobre MySQL por JDBC. Solo inventario y ventas tienen capa de servicio con las reglas de negocio; los demás módulos llaman directamente al DAO.",
      takeaway:
        "Eidan hizo el módulo de inventario: el estado de un lote sale solo de su fecha (disponible, por vencer a 7 días o menos, vencido), la cuarentena es un estado aparte con inspección y mermas, y la trazabilidad llega hasta los clientes.",
    },
  },
  {
    id: "examenes",
    title: "Plataforma de Exámenes",
    repo: "examen",
    summary: "Creación y resolución de exámenes con temporizador y acceso controlado, sin frameworks.",
    stack: ["JavaScript ES6+", "HTML5", "CSS3"],
    metrics: [
      { value: "3", label: "módulos" },
      { value: "66 KB", label: "de JavaScript" },
    ],
    repoUrl: "https://github.com/Eidan210/examen",
    demoUrl: "./demos/examenes/index.html",
    image: "./proyectos/examenes.webp",
    category: "Frontend",
    buddy: {
      challenge: "Evaluar con formularios sueltos no permite controlar el tiempo de respuesta ni quién accede.",
      architecture:
        "Tres módulos independientes —login, portal de creación y resolución con cuenta atrás— que comparten estado por almacenamiento local.",
      takeaway: "Estado, temporizadores y render dinámico, todo sin librerías. Aquí se aprende cómo funciona lo que los frameworks esconden.",
    },
    caseStudy: {
      problem: "Detecté que evaluar con formularios sin control impedía limitar el tiempo, restringir accesos o calificar objetivamente.",
      solution: "Desarrollé una plataforma web en JavaScript puro para administrar exámenes y resolverlos bajo cuenta regresiva.",
      decisions: [
        "Encapsulé el login y la resolución en Web Components con Shadow DOM para aislar lógica y estructura visual.",
        "Calculé el tiempo restante a partir de la marca temporal inicial para impedir que una recarga reinicie la cuenta atrás.",
        "Centralicé la persistencia en localStorage para almacenar usuarios, catálogo de exámenes y resultados sin dependencias de backend.",
      ],
      results: [
        "Configuré la entrega obligatoria del examen al llegar a cero el cronómetro y el cálculo inmediato de la nota.",
        "Estructuré la solución en módulos que separan login, portal docente y entorno de presentación de pruebas.",
      ],
      learnings: [
        "Comprobé la viabilidad de gestionar estados complejos, render dinámico y vistas sin recurrir a frameworks.",
        "Reconocí el riesgo de almacenar contraseñas en texto plano dentro de localStorage como limitación para entornos productivos.",
      ],
    },
  },
  {
    id: "carrera",
    title: "Condición de carrera en Java",
    repo: "condicion-de-carrera-java",
    summary:
      "Práctica de concurrencia: 5 hilos depositan en la misma cuenta, se provoca una condición de carrera que pierde depósitos y se corrige de dos formas, con synchronized y con AtomicInteger.",
    stack: ["Java", "Concurrencia", "Maven"],
    metrics: [
      { value: "5", label: "hilos" },
      { value: "500.000", label: "depósitos" },
      { value: "2", label: "soluciones" },
    ],
    repoUrl: "https://github.com/Eidan210/condicion-de-carrera-java",
    category: "Java · Concurrencia",
    live: "simulation",
    // Sesión real (2026-10-22, mvn compile): primero depositar() sin synchronized, la prueba de 100.000
    // depósitos por hilo del README; después la versión final con AtomicInteger.
    terminal: {
      title: "condicion-de-carrera-java — java",
      lines: [
        { out: "# sin protección: saldo += monto" },
        { out: "$ ", input: "java -cp target/classes org.example.Main" },
        { out: "Esperado: 500000" },
        { out: "Real: 242882" },
        { out: "$ ", input: "java -cp target/classes org.example.Main" },
        { out: "Esperado: 500000" },
        { out: "Real: 237610" },
        { out: "" },
        { out: "# con AtomicInteger: addAndGet(monto)" },
        { out: "$ ", input: "java -cp target/classes org.example.Main" },
        { out: "Esperado: 500000" },
        { out: "Real: 500000" },
      ],
    },
    buddy: {
      challenge:
        "Cinco hilos depositan 1 en la misma cuenta, 100.000 veces cada uno. Debería dar 500.000, pero sin protección el saldo sale mal, y distinto en cada ejecución, sin que salte ningún error.",
      architecture:
        "saldo += monto parece una sola operación, pero son tres: leer, sumar y escribir. Primero lo protege con synchronized, un hilo a la vez; luego lo reemplaza por AtomicInteger, que hace las tres en una operación indivisible.",
      takeaway:
        "Una condición de carrera no lanza excepciones: el programa termina normal con un resultado equivocado. Por eso Eidan la prueba con mucha carga y varias veces.",
    },
    caseStudy: {
      problem: "Quise entender por qué un saldo compartido entre hilos pierde depósitos: con 5 hilos que depositaban 100.000 veces cada uno, de 500.000 esperados solo se registraron 137.552.",
      solution: "Construí una cuenta bancaria compartida por 5 hilos que primero provoca la condición de carrera y después la corrige de dos formas: con synchronized y con AtomicInteger.",
      decisions: [
        "Dejé la versión con el error en el primer commit para que el historial cuente el recorrido: el fallo, la corrección con synchronized y el reemplazo por AtomicInteger.",
        "Protegí depositar() con synchronized para que un solo hilo a la vez ejecute leer, sumar y escribir.",
        "Reemplacé el int por un AtomicInteger con addAndGet, que hace la operación indivisible con compare-and-swap y se reintenta sola si otro hilo cambió el valor.",
      ],
      results: [
        "Documenté el fallo con capturas: con 1000 depósitos por hilo el saldo cambiaba en cada ejecución y con 100.000 se perdía más de la mitad.",
        "Con las dos soluciones el saldo final coincide de forma consistente con los 500.000 esperados.",
      ],
      learnings: [
        "Aprendí que una condición de carrera es intermitente: una ejecución correcta no prueba que el código sea seguro.",
        "Comparé cuándo conviene cada solución: synchronized para proteger varias operaciones relacionadas y AtomicInteger para contadores y valores simples.",
      ],
    },
  },
  {
    id: "videojuegos",
    title: "Buscador de Videojuegos",
    repo: "Control-De-Apis-JS",
    summary: "Cliente de la API REST de RAWG con async/await y manejo explícito de errores.",
    stack: ["JavaScript", "APIs REST", "async/await"],
    metrics: [
      { value: "3", label: "criterios de filtrado" },
      { value: "9,7 KB", label: "peso total" },
    ],
    repoUrl: "https://github.com/Eidan210/Control-De-Apis-JS",
    demoUrl: "./demos/videojuegos/index.html",
    image: "./proyectos/videojuegos.webp",
    category: "API REST",
    buddy: {
      challenge: "Mostrar datos de un servicio externo sin recargar la página ni romperse cuando la API falla.",
      architecture:
        "Valida la API key y el identificador, verifica el estado HTTP, procesa el JSON y muestra un mensaje distinto para cada tipo de fallo.",
      takeaway: "El detalle clave: controla errores en la respuesta, no solo en la petición. Un fetch que no lanza no es un fetch que funcionó.",
    },
    caseStudy: {
      problem: "Necesitaba consumir una API pública de videojuegos asegurando renderizado dinámico y tolerancia a errores de red o parámetros.",
      solution: "Construí un buscador web en JavaScript que consulta la API REST de RAWG con peticiones asíncronas sin recargar la página.",
      decisions: [
        "Validé respuesta.ok y el contenido devuelto además del bloque try-catch, para detectar fallos HTTP que no disparan errores en fetch.",
        "Configuré el parámetro metacritic enviando el mismo valor como mínimo y máximo, para filtrar puntajes exactos según la documentación.",
        "Asigné textos sustitutos mediante el operador lógico or en las plantillas, para prevenir valores indefinidos ante campos ausentes.",
      ],
      results: [
        "Implementé tres modalidades de búsqueda: identificador único, rango de fechas de lanzamiento y calificación de Metacritic.",
        "Añadí validación de presencia de la API key y avisos visuales en rojo ante búsquedas sin coincidencias o entradas inválidas.",
      ],
      learnings: [
        "Adopté la sintaxis async y await para estructurar llamadas asíncronas más limpias frente a promesas encadenadas con then.",
        "Reforcé la práctica de leer a fondo la documentación de APIs para aprovechar filtros específicos como rangos coincidentes.",
      ],
    },
  },
  {
    id: "taller-java",
    title: "Taller de Java",
    repo: "Cajero",
    summary:
      "Consola en Java con 5 casos en un solo menú —cajero automático, registro académico, tienda online, agenda y notas con curva— que resuelve 25 ejercicios de POO.",
    stack: ["Java", "POO", "Maven"],
    metrics: [
      { value: "25", label: "ejercicios" },
      { value: "5", label: "casos" },
      { value: "19", label: "clases" },
    ],
    repoUrl: "https://github.com/Eidan210/Cajero",
    category: "Java · POO",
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
        "Una guía de práctica con 25 ejercicios repartidos en 5 casos distintos. Resueltos por separado serían 25 programas sueltos, difíciles de ejecutar y de revisar.",
      architecture:
        "Un menú de consola y un paquete por caso. El cajero modela la herencia con una Cuenta abstracta de la que salen cuentas de ahorro con interés y corrientes con sobregiro; la agenda se guarda y se carga desde un archivo, el registro académico exporta su reporte a .txt y las entradas numéricas capturan InputMismatchException para volver a pedir el dato.",
      takeaway:
        "Es su primer repositorio en Java y ya usa POO de verdad: clases abstractas, herencia, colecciones con ArrayList y validación de cada entrada.",
    },
    caseStudy: {
      problem: "Me propuse consolidar 25 ejercicios prácticos de programación orientada a objetos en un único programa ejecutable.",
      solution: "Construí un menú interactivo por consola que agrupa los ejercicios en paquetes temáticos independientes.",
      decisions: [
        "Diseñé una jerarquía con la clase abstracta Cuenta para reutilizar lógica común entre cuentas corrientes y de ahorro.",
        "Implementé persistencia en archivos planos para guardar y recuperar la agenda de contactos al iniciar o cerrar la aplicación.",
        "Apliqué control de excepciones con try-catch para capturar InputMismatchException cuando el usuario introduce caracteres no numéricos.",
      ],
      results: [
        "Resolví los 25 ejercicios de expansión distribuidos en 19 clases y 6 paquetes organizados.",
        "Configuré la lectura de números con coma decimal conforme al estándar regional colombiano con reintento automático.",
      ],
      learnings: [
        "Practiqué la aplicación de abstracción y polimorfismo para modelar comportamientos bancarios diferenciados.",
        "Reforcé la gestión dinámica de colecciones en memoria empleando ArrayList para registros y contactos sin límite prefijado.",
      ],
    },
  },
  {
    id: "libreria-jdbc-mvc",
    title: "Librería JDBC",
    repo: "libreria-jdbc-mvc",
    summary:
      "CRUD de libros en consola con Java 21, JDBC puro y MySQL, organizado en MVC con DAO: el SQL vive en una sola clase y los datos se validan antes de tocar la base.",
    stack: ["Java", "JDBC", "MySQL", "Maven"],
    metrics: [
      { value: "5", label: "clases Java" },
      { value: "5", label: "operaciones del DAO" },
      { value: "4", label: "capas" },
    ],
    repoUrl: "https://github.com/Eidan210/libreria-jdbc-mvc",
    category: "Java · JDBC",
    // Salida del README del repo (la misma de su captura en docs/capturas/consola.png), contrastada el 2026-12-05.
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
        "Hablar con una base de datos desde Java sin mezclar el SQL con la lógica ni con lo que se imprime, y sin que un dato inválido llegue a MySQL.",
      architecture:
        "Cuatro capas: Libro es un record inmutable; LibroDao es la única clase con SQL y JDBC (insertar, listar, buscarPorAutor, actualizar y eliminar) y declara la SQLException con throws; LibroView solo imprime; LibroController valida, llama al DAO y convierte los errores en mensajes. Todas las consultas usan PreparedStatement y la contraseña sale de la variable de entorno DB_PASS.",
      takeaway:
        "executeUpdate() devuelve las filas afectadas: así el controlador sabe si un id existía y avisa «no existe» en lugar de fallar en silencio.",
    },
    caseStudy: {
      problem: "Quise aprender a conectar Java con MySQL mediante JDBC puro y a separar responsabilidades, con una aplicación de consola que gestiona los libros de una librería.",
      solution: "Construí un CRUD completo con MVC y DAO: registrar, listar, buscar por autor, actualizar y eliminar libros.",
      decisions: [
        "Concentré todo el SQL y el JDBC en LibroDao, que no imprime nada y propaga la SQLException; solo el controlador la convierte en un mensaje para el usuario.",
        "Usé PreparedStatement con ? en todas las consultas para evitar la inyección SQL, y try-with-resources para cerrar Connection, PreparedStatement y ResultSet.",
        "Validé en el controlador con métodos privados reutilizables (datosValidos e idValido): registrar y actualizar validan lo mismo y los datos inválidos nunca llegan a MySQL.",
      ],
      results: [
        "Quedó un CRUD completo sobre MySQL en 5 clases Java organizadas en 4 capas.",
        "Actualizar o eliminar un id que no existe no da error: executeUpdate() devuelve 0 filas y el controlador avisa que no existe.",
      ],
      learnings: [
        "Aprendí la diferencia entre executeUpdate() (INSERT, UPDATE y DELETE) y executeQuery() (SELECT), y que los parámetros de JDBC empiezan en 1.",
        "Aprendí a separar responsabilidades con MVC + DAO: el DAO declara la excepción con throws y el controlador la atrapa con try/catch.",
      ],
    },
  },
  {
    id: "campustech",
    title: "CampusTech v2.0",
    repo: "CampusTech-V2.0-Eidan",
    summary: "Gestión de inventario en Python con arquitectura modular, validación y persistencia en JSON.",
    stack: ["Python", "JSON", "Arquitectura modular"],
    metrics: [
      { value: "5", label: "módulos" },
      { value: "v2.0", label: "reescritura" },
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
      challenge: "Un inventario llevado a mano genera datos inconsistentes, sin trazabilidad ni agrupación por categoría.",
      architecture:
        "Cinco módulos de responsabilidad única —registro, visualización, reportes, datos y menú— con validación de entrada y confirmación explícita antes de guardar.",
      takeaway: "Nació de reescribir una v1 monolítica. La refactorización ES el proyecto: Eidan revisa lo que ya funciona.",
    },
    caseStudy: {
      problem: "El registro manual generaba inconsistencias y la versión original del inventario era un script monolítico difícil de mantener.",
      solution: "Reescribí el sistema en Python distribuyendo las funciones en cinco módulos independientes con persistencia en JSON.",
      decisions: [
        "Centralicé la gestión de datos y almacenamiento en Productos.py para que modificaciones en la persistencia no alteren los demás módulos.",
        "Implementé manualmente el ordenamiento por burbuja en lugar de delegar en funciones nativas para ejercitar la algoritmia interna.",
        "Incorporé un mecanismo de recuperación ante archivos JSON dañados para arrancar con lista vacía en lugar de detener la ejecución.",
      ],
      results: [
        "Estructuré el sistema en cinco módulos dedicados a menú, altas, visualización ordenada, categorías únicas y almacenamiento.",
        "Formateé los listados y reportes en terminal mediante tablas fancy_grid generadas con la biblioteca tabulate.",
      ],
      learnings: [
        "Refactoricé código preexistente para transicionar de una estructura monolítica a un esquema desacoplado y mantenible.",
        "Practiqué la validación de datos en la frontera del sistema controlando tipos numéricos, rangos positivos y excepciones ValueError.",
      ],
    },
  },
  {
    id: "gastos",
    title: "Reporte de Gastos",
    repo: "Moneda",
    summary: "CLI en Python para registrar gastos y agregarlos por día, semana y mes, con persistencia en JSON.",
    stack: ["Python", "JSON", "CLI"],
    metrics: [
      { value: "6", label: "módulos" },
      { value: "3", label: "periodos" },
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
      challenge: "Los apuntes sueltos de gastos no se pueden sumar por periodo, filtrar ni convertir en reporte.",
      architecture: "Seis módulos dedicados —registro, listado, cálculo, reporte, datos y menú— con salida en tablas en la terminal.",
      takeaway: "Agregación de datos por periodo y separación estricta de responsabilidades, en un proyecto pequeño y bien cortado.",
    },
    caseStudy: {
      problem: "Registrar gastos sin estructura impedía totalizar por fechas, filtrar categorías o conciliar movimientos en distintas monedas.",
      solution: "Desarrollé una CLI en Python distribuida en seis módulos que convierte divisas a COP y totaliza por día, semana y mes.",
      decisions: [
        "Aislé la carga y guardado en gastos_data.py para que todos los submódulos operen sobre una única fuente de verdad.",
        "Estandaricé la conversión con tasas de cambio fijas a COP para posibilitar comparaciones sin perder el valor ni la divisa original.",
        "Empleé fechas con formato ISO YYYY-MM-DD para calcular filtros y rangos temporales mediante comparaciones directas de cadenas.",
      ],
      results: [
        "Construí seis módulos de funcionalidad específica protegidos con el bloque condicional if __name__ == '__main__':.",
        "Generé reportes diarios, semanales y mensuales presentados en tablas con formato fancy_grid o exportados a ficheros JSON.",
      ],
      learnings: [
        "Practiqué la separación de responsabilidades distribuyendo menús, operaciones matemáticas y persistencia en módulos independientes.",
        "Reforcé la lógica de agregación temporal mediante filtrado de fechas exactas e intervalos para cálculos periódicos.",
      ],
    },
  },
  ] as readonly Project[],
};

/** Forma común de los proyectos: la versión inglesa debe tener exactamente las mismas claves. */
export type ProjectsCopy = typeof es;

export const { projects } = pick({ es, en });

export const projectById = (id: string) => projects.find((p) => p.id === id);
