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

test("con el navegador en inglés sigue entero en español", async ({ browser, baseURL }) => {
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

test("una herramienta del stack cuenta para qué la uso y lleva a sus charlas", async ({ page }) => {
  await page.goto("./#stack");
  await page.locator('.her[data-t="python"]').click();
  await expect(page.locator("#visor h3")).toHaveText("Python");
  const charla = page.locator("#visor [data-p]").first();
  await expect(charla).toContainText("CampusTech v2.0");
  await charla.click();
  await expect(page.locator("#infoP h3")).toContainText("CampusTech v2.0");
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

test("los enlaces ya compartidos siguen sirviendo", async ({ page }) => {
  await page.goto("./#proyecto-examenes");
  await expect(page.locator("#infoP h3")).toContainText("Ex");
  await page.goto("./?lang=en");
  await expect(page).toHaveURL(/\/clasico\/\?lang=en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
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
