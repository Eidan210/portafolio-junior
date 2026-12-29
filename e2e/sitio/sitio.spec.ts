import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Errores de la página y archivos del propio sitio que no llegan. */
function vigilar(page: Page): string[] {
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("localhost")) fallos.push(`${r.status()} ${r.url()}`);
  });
  return fallos;
}

test("carga sin errores, con sus secciones y sin desbordar a lo ancho", async ({ page }) => {
  const fallos = vigilar(page);
  await page.goto("./");
  await expect(page).toHaveTitle("Eidan Carreño — Desarrollador de Software");
  for (const id of ["inicio", "elige", "carnet", "sobre", "trayectoria", "stack", "proyectos", "proyecto", "contacto"]) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Software que funciona");
  await expect(page.locator("#cuentaP")).toHaveText("1 de 14");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  // Todas las imágenes de la página existen.
  const rotas = await page.evaluate(async () => {
    const urls = [...new Set([...document.images].map((i) => i.src))];
    const r = await Promise.all(urls.map(async (u) => ((await fetch(u)).ok ? "" : u)));
    return r.filter(Boolean);
  });
  expect(rotas).toEqual([]);
  expect(fallos).toEqual([]);
});

test("sin elegir idioma abre en español, también con el navegador en inglés", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ locale: "en-US", baseURL });
  await page.goto("./");
  await expect(page.locator(".ficha [data-t=role], .tarjeta [data-t=role]").first()).toHaveText("Desarrollador de Software Junior");
  await page.close();
});

test("la elección abre Eidan OS y salir devuelve a la página", async ({ page }) => {
  await page.goto("./");
  await page.locator("#irOS").click();
  await expect(page.locator("#os")).toBeVisible();
  await expect(page.locator("#os")).toContainText("Proyectos");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
});

/** Anota cada número de la cuenta atrás y cuántos milisegundos estuvo en la pantalla. */
async function anotarCuenta(page: Page) {
  await page.evaluate(() => {
    const fija = document.querySelector<HTMLElement>("#fija")!;
    const vistos: { n: string; ms: number }[] = [];
    let desde = 0;
    new MutationObserver(() => {
      const ahora = performance.now();
      const ultimo = vistos.at(-1);
      if (desde && ultimo) ultimo.ms = ahora - desde;
      desde = fija.dataset.cuenta ? ahora : 0;
      if (fija.dataset.cuenta) vistos.push({ n: fija.dataset.cuenta, ms: 0 });
    }).observe(fija, { attributes: true, attributeFilter: ["data-cuenta"] });
    Object.assign(window, { vistos });
  });
  // El último número se da por visto cuando se quita, así todos llevan su duración.
  return () => page.evaluate(() => (window as unknown as { vistos: { n: string; ms: number }[] }).vistos.filter((v) => v.ms > 0));
}

test("cada charla empieza con 3, 2, 1 el tiempo suficiente para verlo", async ({ page }) => {
  await page.goto("./");
  const cuenta = await anotarCuenta(page);
  await page.evaluate(() => document.querySelector("#proyectos")!.scrollIntoView({ behavior: "instant" }));
  await expect.poll(async () => (await cuenta()).map((v) => v.n).join(" "), { timeout: 30_000 }).toBe("3 2 1");
  // Y otra vez en el cambio de proyecto, no solo al abrir.
  await page.locator('.quien[data-i="1"]').click();
  await expect(page.locator("#infoP h3")).toHaveText("CampusTech Hub");
  const vistos = await cuenta();
  expect(vistos.map((v) => v.n).join(" ")).toBe("3 2 1 3 2 1");
  for (const v of vistos) expect(v.ms).toBeGreaterThan(400);
});

test("la sala cambia de charla y abre el caso de estudio", async ({ page }) => {
  await page.goto("./#proyectos");
  await expect(page.locator("#proyectos")).toHaveAttribute("data-lista", "");
  await page.locator('.quien[data-i="1"]').click();
  await expect(page.locator("#infoP h3")).toHaveText("CampusTech Hub");
  await expect(page.locator("#cuentaP")).toHaveText("2 de 14");
  await page.locator("#abreE").click();
  await expect(page.locator("#estudio")).toBeVisible();
  await page.locator("#cierraE").click();
  await expect(page.locator("#estudio")).toBeHidden();
});

test("una herramienta del stack enseña código real y lleva a sus charlas", async ({ page }) => {
  await page.goto("./#stack");
  await page.locator('.her[data-t="python"]').click();
  await expect(page.locator("#visor h3")).toHaveText("Python");
  const cubo = (nombre: string) => page.locator("#visor .cubos button", { hasText: nombre });
  await expect(cubo("CampusTech v2.0")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#visor .prueba")).toContainText("ProductosRegistro.py");
  // Cada proyecto trae su propio trozo, con el enlace a esas mismas líneas.
  await cubo("Reporte de Gastos").click();
  await expect(page.locator("#visor .prueba")).toContainText("json.JSONDecodeError");
  await expect(page.locator("#visor .prueba a")).toHaveAttribute("href", /^https:\/\/github\.com\/Eidan210\/Moneda\/blob\/[0-9a-f]{40}\/gastos_data\.py#L\d+-L\d+$/);
  await cubo("CampusTech v2.0").click();
  await page.locator("#visor").getByRole("button", { name: "Ver su charla" }).click();
  await expect(page.locator("#infoP h3")).toContainText("CampusTech v2.0");
});

test("cada cubo del stack tiene su prueba", async ({ page }) => {
  await page.goto("./#stack");
  await expect(page.locator('.her[data-t="react"]')).toHaveCount(0);
  for (const id of ["java", "spring", "jpa", "mysql", "sql", "api", "postgresql", "javascript"]) {
    await page.locator(`.her[data-t="${id}"]`).click();
    const cubos = page.locator("#visor .cubos button");
    for (let i = 0, n = await cubos.count(); i < n; i++) {
      await cubos.nth(i).click();
      await expect(cubos.nth(i)).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("#visor .prueba .ln").first()).toBeVisible();
    }
  }
});

test("la carta valida, se guarda en el sobre y queda lista para enviarla", async ({ page, isMobile }) => {
  await page.goto("./#contacto");
  await page.getByRole("button", { name: "Cerrar el sobre" }).click();
  await expect(page.locator("#cN-e")).toHaveText("Escribe tu nombre.");
  await page.locator("#cN").fill("Laura Méndez");
  await page.locator("#cE").fill("laura@ejemplo.com");
  await page.locator("#cM").fill("Hola Eidan, me gustaría hablar contigo sobre una vacante.");
  await page.getByRole("button", { name: "Cerrar el sobre" }).click();
  await expect(page.locator("#listaT")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#sobreDe")).toHaveText("De Laura Méndez");
  await expect(page.locator("#listaA")).toHaveAttribute("href", isMobile ? /^mailto:/ : /^https:\/\/mail\.google\.com\//);
  await page.locator("#otraC").click();
  await expect(page.locator("#cN")).toBeVisible();
  await expect(page.locator("#cN")).toHaveValue("");
});

test("la trayectoria muestra sus cinco tiquetes, también sin 3D", async ({ page }) => {
  await page.goto("./#trayectoria");
  const tiquetes = page.locator("#tiquetes .tiq");
  await expect(tiquetes).toHaveCount(5);
  await expect(page.locator("#paradas button")).toHaveCount(5);
  await expect(page.locator("#tiquetes .sello").last()).toHaveText("Hoy");
  // Aquí no hay gráfica: van todos a la vista, uno tras otro, y sobra la barra de paradas (la montaña se prueba en escena.spec.ts).
  await expect(page.locator("#trayectoria")).toHaveAttribute("data-lista-sola", "");
  await expect(page.locator("#paradas")).toBeHidden();
  for (const t of await tiquetes.all()) await expect(t).toHaveAttribute("data-est", "ahora");
  await tiquetes.nth(2).scrollIntoViewIfNeeded();
  await expect(tiquetes.nth(2).getByRole("heading")).toBeVisible();
});

test("el plano del proyecto más grande registra a Ana y no la deja repetir", async ({ page }) => {
  await page.goto("./#proyecto");
  await expect(page.locator("#proyecto")).toContainText("TalentoHub");
  const registrar = page.locator("#registrar");
  // Con el teclado, la página baja sola hasta la toma del botón.
  await registrar.focus();
  await registrar.press("Enter");
  await expect(page.locator("#respuesta")).toContainText("201", { timeout: 30_000 });
  await registrar.press("Enter");
  await expect(page.locator("#respuesta")).toContainText("409", { timeout: 30_000 });
});

test("cada canal de contacto tiene su casillero", async ({ page }) => {
  await page.goto("./#contacto");
  await expect(page.locator("#canales li")).toHaveCount(4);
  await expect(page.locator('#canales a[href^="https://github.com/"]')).toBeAttached();
  await expect(page.locator('#canales a[href*="linkedin.com/"]')).toBeAttached();
  await page.locator("#copiaE").click();
  await expect(page.locator("#copiaE .placa span")).not.toHaveText("Copiar");
});

test("los enlaces ya compartidos siguen sirviendo", async ({ page }) => {
  await page.goto("./#proyecto-examenes");
  await expect(page.locator("#infoP h3")).toContainText("Ex");
  await page.goto("./?deco=halloween");
  await expect(page).toHaveURL(/\/clasico\/\?deco=halloween$/);
  await expect(page.locator("#proyectos")).toBeAttached();
});

test("el pie lleva a la versión anterior", async ({ page }) => {
  await page.goto("./");
  const enlace = page.getByRole("contentinfo").getByRole("link", { name: "Ver la versión anterior" });
  await enlace.scrollIntoViewIfNeeded();
  await enlace.click();
  await expect(page).toHaveURL(/\/clasico\//);
  await expect(page.locator("#proyectos")).toBeAttached();
});

/** Abre la isla, ya con la forma de quien va bajando, y pulsa su botón de idioma. */
async function cambiarIdioma(page: Page) {
  await expect(page.locator("#isla")).toHaveAttribute("data-forma", "viva");
  await page.locator(".rViva .aqui").click();
  await expect(page.locator("#isla")).toHaveAttribute("data-forma", "panel");
  await page.locator("#panelI [data-idioma]").click();
}

test("con ?lang=en todo el sitio sale en inglés y el botón vuelve al español en la misma sección", async ({ page }) => {
  const fallos = vigilar(page);
  await page.goto("./?lang=en#trayectoria");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Eidan Carreño — Software Developer");
  await expect(page.locator("#rutaT")).toHaveText("Background");
  await expect(page.locator("#tiquetes .sello").last()).toHaveText("Now");
  // La sala se monta al acercarse a ella.
  await page.evaluate(() => document.querySelector("#proyectos")!.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator("#cuentaP")).toHaveText("1 of 14");
  await page.evaluate(() => document.querySelector("#trayectoria")!.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator("#vT")).toHaveText("Background");
  // El CV también se abre en inglés, desde cualquier botón, y el archivo está publicado.
  await expect(page.locator('a[href$="CV-Eidan-Carreno.pdf"]')).toHaveCount(0);
  expect(await page.locator('a[href$="CV-Eidan-Carreno-EN.pdf"]').count()).toBeGreaterThan(2);
  for (const pdf of ["CV-Eidan-Carreno.pdf", "CV-Eidan-Carreno-EN.pdf"]) expect((await page.request.get(`./cv/${pdf}`)).headers()["content-type"]).toContain("pdf");
  // Lo que se ve no deja textos en español a medias.
  const texto = await page.evaluate(() => document.body.innerText);
  expect(texto).not.toMatch(/Trayectoria|Cómo trabajo|Escríbeme|Ver CV|Resumen rápido|Hoy\b/);
  await cambiarIdioma(page);
  await expect(page).toHaveURL(/lang=es#trayectoria$/);
  await expect(page.locator("#rutaT")).toHaveText("Trayectoria");
  // Se recuerda en la visita siguiente, aunque la dirección no lo diga.
  await cambiarIdioma(page);
  await expect(page).toHaveURL(/lang=en/);
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(fallos).toEqual([]);
});

test("la isla dice dónde estás, se abre, lleva a una charla y se vuelve su mando", async ({ page }) => {
  await page.goto("./#carnet");
  await expect(page.locator("#vT")).toHaveText("Carnet");
  await expect(page.locator("#vA")).toContainText("Ver CV");
  await page.locator(".rViva .aqui").click();
  const panel = page.locator("#panelI");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#isla")).toHaveAttribute("data-forma", "viva");
  await page.locator(".rViva .aqui").click();
  await panel.getByRole("button", { name: "CampusTech Hub" }).click();
  await expect(page.locator("#infoP h3")).toHaveText("CampusTech Hub");
  await expect(page.locator("#isla")).toHaveAttribute("data-forma", "charla", { timeout: 30_000 });
  await expect(page.locator("#cT")).toHaveText("CampusTech Hub", { timeout: 30_000 });
});

for (const [idioma, ruta, boton, titulo, volver] of [
  ["español", "resumen", "Resumen rápido", "Desarrollador de Software Junior", "Ver el portafolio completo"],
  ["inglés", "summary", "Quick summary", "Junior Software Developer", "See the full portfolio"],
] as const) {
  test(`el resumen rápido en ${idioma} abre desde la portada, cabe y devuelve al portafolio`, async ({ page }) => {
    const fallos = vigilar(page);
    await page.goto(ruta === "summary" ? "./?lang=en" : "./");
    await page.locator("#inicio").getByRole("link", { name: boton }).click();
    await expect(page).toHaveURL(new RegExp(`/${ruta}/$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Eidan Carreño");
    await expect(page.locator(".yo header p")).toHaveText(titulo);
    await expect(page.getByRole("article")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
    await page.getByRole("link", { name: volver }).click();
    await expect(page.locator("#inicio")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", ruta === "summary" ? "en" : "es");
    expect(fallos).toEqual([]);
  });
}
