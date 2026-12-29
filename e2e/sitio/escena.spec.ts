import { expect, test } from "@playwright/test";

// La portada 3D del sitio, con WebGL por software. Va en el proyecto «escena», que corre estas pruebas de una en una.
test("la escena 3D de la portada arranca sin errores", async ({ page }) => {
  test.slow();
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.goto("../?3d=1");
  await expect(page.locator("#inicio")).toHaveAttribute("data-lista", "", { timeout: 90_000 });
  await expect(page.locator("html")).not.toHaveClass(/sin3d/);
  expect(fallos).toEqual([]);
});

test("la sala de proyectos se monta en 3D sin errores", async ({ page }) => {
  test.setTimeout(240_000);
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.goto("../?3d=1#proyectos");
  await expect(page.locator("#proyectos")).toHaveAttribute("data-lista", "", { timeout: 180_000 });
  await expect(page.locator("#proyectos")).not.toHaveAttribute("data-plana", "");
  expect(fallos).toEqual([]);
});

test("al bajar con la rueda la sala espera a la charla, y al subir se recoge", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("../?3d=1#proyectos");
  const sala = page.locator("#proyectos"), fija = page.locator("#fija"), html = page.locator("html");
  await expect(sala).toHaveAttribute("data-lista", "", { timeout: 180_000 });
  const baja = (parte: number) => page.evaluate((k) => { const s = document.querySelector<HTMLElement>("#proyectos")!; scrollTo({ top: s.offsetTop + (s.offsetHeight - innerHeight) * k, behavior: "instant" }); }, parte);
  await baja(0.05);
  await expect(html).not.toHaveAttribute("data-funcion", "");
  // Un salto rápido no se come la cuenta: va por tiempo.
  await baja(0.36);
  await expect(html).toHaveAttribute("data-funcion", "", { timeout: 60_000 });
  await expect(fija).toHaveAttribute("data-cuenta", /[321]/, { timeout: 60_000 });
  // Cinco pasos de rueda después de abrirse, la sala sigue llenando la pantalla.
  await page.mouse.move(400, 300);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100);
  await expect(fija).not.toHaveAttribute("data-espera", "", { timeout: 120_000 });
  expect(await fija.evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(0);
  // Subir en plena presentación la corta y deja el telón listo para empezar de cero.
  await baja(0.05);
  await expect(fija).toHaveAttribute("data-espera", "", { timeout: 60_000 });
  await expect(fija).not.toHaveAttribute("data-cambia", "");
  await expect(page.locator("#saltar")).toBeHidden();
  await expect(html).not.toHaveAttribute("data-funcion", "");
});

test("la maqueta del stack se monta y la grúa abre una torre sin errores", async ({ page }) => {
  test.setTimeout(240_000);
  const fallos: string[] = [];
  page.on("pageerror", (e) => fallos.push(e.message));
  await page.goto("../?3d=1#stack");
  const taller = page.locator("#stack .taller");
  await expect(taller).toHaveAttribute("data-lista", "", { timeout: 180_000 });
  await expect(taller).not.toHaveAttribute("data-plana", "");
  await page.locator('.her[data-t="spring"]').dispatchEvent("click");
  await expect(page.locator("#visor .prueba")).toContainText("EnrollmentService.java", { timeout: 60_000 });
  await page.waitForTimeout(4_000);
  expect(fallos).toEqual([]);
});

for (const [id, que] of [["trayectoria", "la montaña de la trayectoria"], ["proyecto", "el plano del proyecto más grande"], ["contacto", "la pared de casilleros de contacto"]] as const) {
  test(`${que} se monta en 3D sin errores`, async ({ page }) => {
    test.setTimeout(240_000);
    const fallos: string[] = [];
    page.on("pageerror", (e) => fallos.push(e.message));
    await page.goto(`../?3d=1#${id}`);
    await expect(page.locator(`#${id}`)).toHaveAttribute("data-lista", "", { timeout: 180_000 });
    if (id === "trayectoria") {
      // Cada parada lleva la chiva a su tiquete.
      const parada = page.locator("#paradas button").nth(2);
      await parada.dispatchEvent("click");
      await expect(parada).toHaveAttribute("aria-current", "step", { timeout: 90_000 });
    }
    expect(fallos).toEqual([]);
  });
}
