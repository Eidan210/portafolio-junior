/**
 * Arma `src/sitio/evidencia.json`: un trozo de código real por cada cubo de las torres.
 * Uso: node scripts/evidencia.mjs <carpeta con los repos clonados>
 * Nada se escribe a mano: las líneas salen del repo, en su commit actual, y el enlace apunta a esas mismas líneas.
 * Se detiene si un trozo no es mayormente de Eidan (git blame) o si parece llevar una clave.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = process.argv[2], YO = /^Eidan/;
if (!RAIZ) { console.error("Falta la carpeta de los repos."); process.exit(1); }
const git = (r, ...a) => execFileSync("git", ["-C", join(RAIZ, r), ...a], { encoding: "utf8" });

const HUB = "backend/src/main/java/com/campustech/hub/", LIB = "src/main/java/com/campus/libreria/", FRE = "src/main/java/com/frescuratotal/erp/inventory/model/", EXA = "ProyectoJavaScript/Proyecto JavaScript/ResolverExamen-contador/";
const REPO = { campuscontrol: "Mini-Hackaton-Grupo-Los-Bots", "campustech-hub": "campustech-workshops-hub", preseleccion: "Proyecto_n8n", "campus-libreria": "Campus-Libreria", mym: "Proyecto-Automatizacion-mym", cafeteria: "cafeteria-patrones", "frescura-total-proyecto-java": "Frescura-Total-Proyecto-Java", examenes: "examen", carrera: "condicion-de-carrera-java", videojuegos: "Control-De-Apis-JS", "taller-java": "Cajero", "libreria-jdbc-mvc": "libreria-jdbc-mvc", campustech: "CampusTech-V2.0-Eidan", gastos: "Moneda" };

/* herramienta · proyecto · archivo · líneas · líneas clave · qué mirar (es, en) */
const PRUEBAS = [
  ["java", "campustech-hub", HUB + "model/WorkshopStatus.java", 12, 18, [14], "Un taller solo puede pasar a los estados que le tocan.", "A workshop can only move to the states it's allowed to."],
  ["java", "campus-libreria", LIB + "multa/MultaEstudiante.java", 5, 12, [10], "La multa de un estudiante nunca pasa de 5.000 pesos.", "A student's late fee never goes over 5,000 pesos."],
  ["java", "frescura-total-proyecto-java", FRE + "InventoryService.java", 87, 94, [87, 90], "Recorre los lotes y marca los vencidos y los que están por vencer.", "Goes through the lots and flags the expired and nearly expired ones."],
  ["java", "cafeteria", "src/main/java/org/example/Main.java", 36, 40, [37], "Decorator: el café se envuelve en leche y dos shots, sin crear otra clase.", "Decorator: the coffee gets wrapped in milk and two shots, with no extra class."],
  ["java", "carrera", "src/main/java/org/example/CuentaBancaria.java", 5, 19, [6, 17], "AtomicInteger evita que cinco hilos se pisen al depositar.", "AtomicInteger keeps five threads from overwriting each other's deposits."],
  ["java", "taller-java", "src/main/java/caso1/CuentaAhorro.java", 11, 22, [11, 21], "Hereda de la cuenta bancaria y cambia solo el cálculo del interés.", "Inherits from the bank account and only changes how interest is worked out."],
  ["java", "libreria-jdbc-mvc", "src/main/java/org/example/dao/LibroDao.java", 41, 54, [46], "Convierte cada fila de la base en un objeto Libro y cierra sola la conexión.", "Turns each database row into a Libro object and closes the connection by itself."],
  ["spring", "campustech-hub", HUB + "service/EnrollmentService.java", 31, 44, [31, 44], "Aparta el cupo en una sola transacción y rechaza a quien ya estaba inscrito.", "Takes the seat in a single transaction and turns away anyone already enrolled."],
  ["spring", "campus-libreria", LIB + "service/PrestamoService.java", 69, 82, [75, 78], "Al devolver un libro calcula los días de retraso y su multa.", "When a book comes back, it works out the days late and the fee."],
  ["jpa", "campustech-hub", HUB + "repository/WorkshopRepository.java", 24, 26, [24], "Bloquea la fila del taller para que dos personas no tomen el último cupo.", "Locks the workshop row so two people can't take the last seat."],
  ["jpa", "campus-libreria", LIB + "repository/PrestamoRepository.java", 11, 18, [16], "Consultas por nombre de método y una propia para los préstamos vencidos.", "Queries by method name, plus a custom one for overdue loans."],
  ["api", "campuscontrol", "server/routes/spaces.js", 95, 100, [95, 100], "Reservar pide permiso, valida los datos y responde 404 si el espacio no existe.", "Booking checks permission, validates the data and answers 404 if the space doesn't exist."],
  ["api", "campustech-hub", HUB + "controller/EnrollmentController.java", 34, 38, [35], "Solo un usuario con rol USER se inscribe, y recibe un 201.", "Only a user with the USER role can enroll, and gets a 201."],
  ["api", "campus-libreria", LIB + "controller/PrestamoController.java", 24, 37, [35], "Prestar responde 201 y dice en qué dirección quedó el préstamo.", "Lending answers 201 and says where the new loan lives."],
  ["api", "videojuegos", "Consumo de apis/script.js", 58, 64, [62], "Revisa el estado HTTP y también que hayan llegado juegos.", "Checks the HTTP status and also that some games came back."],
  ["postgresql", "campuscontrol", "server/routes/spaces.js", 97, 100, [99], "FOR UPDATE pone en fila las reservas del mismo espacio.", "FOR UPDATE queues up bookings for the same space."],
  ["postgresql", "campustech-hub", "database/schema.sql", 34, 45, [43], "Una persona no puede inscribirse dos veces en el mismo taller.", "One person can't enroll twice in the same workshop."],
  ["postgresql", "mym", "app/n8n.json", 92, 99, [95], "El registro de la tienda llega a PostgreSQL campo por campo.", "The store's sign-ups reach PostgreSQL field by field."],
  ["mysql", "campus-libreria", "build.gradle", 20, 25, [25], "El conector de MySQL, entre las dependencias del proyecto.", "The MySQL connector, listed in the project's dependencies."],
  ["mysql", "frescura-total-proyecto-java", "docs/database.sql", 104, 111, [105, 108], "Cada lote apunta a su producto y a su proveedor, con índice por vencimiento.", "Each lot points to its product and supplier, indexed by expiry date."],
  ["mysql", "libreria-jdbc-mvc", "libreria.sql", 6, 11, [10], "La tabla de libros, con el precio en DECIMAL para no perder centavos.", "The books table, with DECIMAL prices so no cents get lost."],
  ["sql", "campuscontrol", "server/routes/spaces.js", 25, 27, [26], "Une reservas, espacios y usuarios en una sola consulta.", "Joins bookings, spaces and users in a single query."],
  ["sql", "campustech-hub", "database/schema.sql", 22, 29, [27], "La base misma impide más inscritos que cupos.", "The database itself blocks more enrollments than seats."],
  ["sql", "campus-libreria", LIB + "repository/PrestamoRepository.java", 16, 17, [16], "La consulta de los préstamos vencidos, escrita en JPQL.", "The overdue loans query, written in JPQL."],
  ["sql", "mym", "README.md", 117, 125, [121], "La tabla de clientes, con el correo único.", "The customers table, with unique emails."],
  ["sql", "frescura-total-proyecto-java", FRE + "QualityDaoImpl.java", 27, 32, [31], "Cierra la cuarentena de un lote con parámetros, sin pegar texto en la consulta.", "Closes a lot's quarantine using parameters, never by gluing text into the query."],
  ["sql", "libreria-jdbc-mvc", "src/main/java/org/example/dao/LibroDao.java", 58, 65, [59], "Busca libros por autor con un parámetro, a salvo de inyección SQL.", "Finds books by author with a parameter, safe from SQL injection."],
  ["javascript", "campuscontrol", "server/rules.js", 112, 118, [113], "Encuentra la reserva que choca y dice con cuál.", "Finds the booking that clashes and says which one it is."],
  ["javascript", "preseleccion", "app.js", 98, 107, [100], "Acepta la hoja de vida solo si es PDF y muestra cuánto pesa.", "Accepts the résumé only if it's a PDF, and shows its size."],
  ["javascript", "mym", "app/js/cart.js", 23, 33, [28], "Si la prenda ya está igual en el carrito, suma cantidad en vez de repetirla.", "If the same garment is already in the cart, it adds to the quantity instead of repeating it."],
  ["javascript", "examenes", EXA + "RealizarExamen.js", 131, 140, [138], "Recargar la página no regala tiempo: cuenta desde que empezó el examen.", "Reloading the page doesn't buy time: it counts from when the exam started."],
  ["javascript", "videojuegos", "Consumo de apis/script.js", 68, 74, [68], "Dibuja cada juego en pantalla con map, sin frameworks.", "Draws each game on screen with map, no frameworks."],
  ["nodejs", "campuscontrol", "server/auth.js", 13, 25, [15, 24], "Las contraseñas se guardan con scrypt y se comparan en tiempo constante.", "Passwords are stored with scrypt and compared in constant time."],
  ["html5", "examenes", EXA + "RealizarExamen.html", 44, 54, [52], "El encabezado del examen, con su título y el reloj.", "The exam header, with its title and the clock."],
  ["css3", "examenes", EXA + "RealizarExamen.css", 402, 416, [404, 412], "Dos columnas con Grid que pasan a una en el celular.", "Two Grid columns that become one on a phone."],
  ["python", "campustech", "ProductosRegistro.py", 11, 22, [13, 17], "Valida precio y existencias antes de registrar el producto.", "Checks price and stock before saving the product."],
  ["python", "gastos", "gastos_data.py", 12, 23, [21], "Si el archivo está dañado avisa y sigue con la lista vacía.", "If the file is corrupt, it says so and carries on with an empty list."],
  ["json", "campustech", "Productos.py", 35, 47, [47], "Guarda el inventario en un archivo JSON legible.", "Saves the inventory to a readable JSON file."],
  ["json", "gastos", "gastos.json", 1, 9, [4, 5], "Un gasto guardado, con su monto original y en pesos.", "One saved expense, with its original amount and in pesos."],
  ["n8n", "preseleccion", "n8n.json", 395, 406, [396], "El nodo que separa a los candidatos con menos de 60 puntos.", "The node that splits off candidates scoring under 60."],
  ["n8n", "mym", "app/js/n8n.js", 52, 61, [52], "La tienda le manda cada compra a n8n.", "The store sends every purchase to n8n."],
  ["gemini", "preseleccion", "n8n.json", 227, 240, [235], "Gemini recibe la hoja de vida en PDF y la compara con la vacante.", "Gemini gets the résumé as a PDF and compares it with the opening."],
];

const LENG = { java: "java", js: "js", sql: "sql", py: "py", json: "json", html: "html", css: "css", gradle: "java", md: "sql" };
const CLAVE = /(sk-|ghp_|AIza|secreto|password\s*=\s*["'][^"']+|eyJ[A-Za-z0-9_-]{8}|[\w.]+@[\w-]+\.\w{2,}|ngrok-free\.)/i, ANCHO = 104;
const salida = {}, sha = {}; let malas = 0;

for (const [t, p, archivo, a, b, clave, es, en] of PRUEBAS) {
  const r = REPO[p]; sha[r] ??= git(r, "rev-parse", "HEAD").trim();
  const todas = readFileSync(join(RAIZ, r, archivo), "utf8").replace(/\r/g, "").split("\n").slice(a - 1, b).map((l) => l.replace(/\t/g, "    ").trimEnd());
  const autores = git(r, "blame", "--line-porcelain", "-L", `${a},${b}`, "--", archivo).split("\n").filter((l) => l.startsWith("author ")).map((l) => l.slice(7)), mias = autores.filter((x) => YO.test(x)).length / autores.length;
  const sangria = Math.min(...todas.filter(Boolean).map((l) => l.match(/^ */)[0].length)), lineas = todas.map((l) => l.slice(sangria)).map((l) => (l.length > ANCHO ? l.slice(0, ANCHO - 1) + "…" : l));
  if (mias < 0.8) { malas++; console.error(`No es suyo (${Math.round(mias * 100)} %): ${r}/${archivo} ${a}-${b}`); }
  if (CLAVE.test(lineas.join("\n"))) { malas++; console.error(`Parece llevar una clave: ${r}/${archivo} ${a}-${b}`); }
  (salida[t] ??= {})[p] = { r, a: archivo, n: a, l: LENG[archivo.split(".").pop()], k: clave, c: lineas, u: `https://github.com/Eidan210/${r}/blob/${sha[r]}/${archivo.split("/").map(encodeURIComponent).join("/")}${archivo.endsWith(".md") ? "?plain=1" : ""}#L${a}-L${b}`, es, en };
}

/* Git no tiene cubos, pero sí historial: los últimos commits de un repo suyo, tal como están. */
{ const r = "Campus-Libreria", L = git(r, "log", "--author=Eidan", "--no-merges", "--format=%h %s", "--", "src").trim().split("\n").slice(0, 7);
  salida.git = { _: { r, a: "git log --oneline", n: 0, l: "log", k: [], c: L.map((l) => (l.length > ANCHO ? l.slice(0, ANCHO - 1) + "…" : l)), u: `https://github.com/Eidan210/${r}/commits`, es: "Un commit por cambio, y el mensaje dice qué cambió.", en: "One commit per change, and the message says what changed." } }; }

if (malas) process.exit(1);
writeFileSync(new URL("../src/sitio/evidencia.json", import.meta.url), JSON.stringify(salida));
console.log(`${PRUEBAS.length + 1} pruebas de ${Object.keys(sha).length} repos.`);
for (const [t, q] of Object.entries(salida)) for (const [p, e] of Object.entries(q)) if (process.argv[3]) console.log(`\n## ${t} · ${p} · ${e.a} (máx ${Math.max(...e.c.map((l) => l.length))})\n${e.c.map((l, i) => (e.k.includes(e.n + i) ? "»" : " ") + l).join("\n")}`);
