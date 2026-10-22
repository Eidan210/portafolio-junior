import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { projects } from "../src/data/projects";
import { liveCopy } from "../src/data/ui";

/** Abre la terminal en vivo de un proyecto desde su tarjeta. */
async function openLive(page: Page, id: string) {
  const project = projects.find((p) => p.id === id);
  if (!project?.live) throw new Error(`el proyecto ${id} no tiene terminal en vivo`);
  await page.goto(`./#proyecto-${id}`);
  await page.locator(`#proyecto-${id}`).getByRole("button", { name: liveCopy.openAria(project.title) }).click();

  const dialog = page.locator("dialog[open]");
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText(project.title);
  await expect(dialog.getByText(liveCopy.kind[project.live])).toBeVisible();
  const input = dialog.getByRole("textbox", { name: liveCopy.inputLabel });
  const send = async (text: string) => {
    await input.fill(text);
    await input.press("Enter");
  };
  return { dialog, output: dialog.getByRole("log"), input, send };
}

test("«Probar en vivo» sale solo en las tarjetas con un programa que corre en el navegador", async ({ page }) => {
  await page.goto("./#proyectos");
  await expect(page.getByRole("button", { name: liveCopy.open })).toHaveCount(projects.filter((p) => p.live).length);
});

test("Taller de Java corre el Cajero real: inicia sesión, consulta el saldo y Reiniciar lo arranca de cero", async ({ page }) => {
  const { dialog, output, input, send } = await openLive(page, "taller-java");
  await expect(input).toBeFocused();
  await expect(output).toContainText("Elija una opcion:");

  await send("1");
  await expect(output).toContainText("Ingrese el titular:");
  await send("Ana");
  await send("1234");
  await expect(output).toContainText("Acceso Permitido. Bienvenido Ana (Cuenta de Ahorro)");
  await send("1");
  await expect(output).toContainText("Su saldo es: 500000.0");

  await dialog.getByRole("button", { name: liveCopy.restart }).click();
  await expect(output).toContainText("Elija una opcion:");
  await expect(output).not.toContainText("Cajero Electronico");

  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("Cafetería ejecuta su Main y su PatronesPrueba, el código del repo", async ({ page }) => {
  const { dialog, output, send } = await openLive(page, "cafeteria");
  await expect(output).toContainText("Total: 4240");
  await expect(output).toContainText(liveCopy.ended);

  await send("clear");
  await expect(output).toHaveText("");
  await dialog.getByRole("button", { name: "java -cp target/classes org.example.PatronesPrueba" }).click();
  await expect(output).toContainText("[PANTALLA] Pedido N.1 Listo.");
});

test("la condición de carrera se declara simulación: sin protección pierde depósitos y AtomicInteger no", async ({ page }) => {
  const { dialog, output, send } = await openLive(page, "carrera");

  await dialog.getByRole("button", { name: "simular sin-proteccion" }).click();
  await expect(output).toContainText(liveCopy.ended);
  const real = Number(/Real: (\d+)/.exec((await output.textContent()) ?? "")?.[1]);
  expect(real).toBeLessThan(500_000);

  await send("clear");
  await send("simular atomicinteger");
  await expect(output).toContainText("Esperado: 500000");
  await expect(output).toContainText("Real: 500000");
});

test("CampusTech corre en Python dentro del navegador y lista el inventario con tabulate", async ({ page }) => {
  // La primera vez descarga Pyodide (≈13 MB) desde el propio sitio.
  test.slow();
  const { output, send } = await openLive(page, "campustech");
  await expect(output).toContainText("Cual Opcion desea usar hoy:", { timeout: 60_000 });

  await send("2");
  await expect(output).toContainText("Smartwatch");
  await expect(output).toContainText("TOTAL Precios: $305000.0");
});

test("Preselección simula su flujo de n8n con los nodos del repo: rama alta y postulación sin PDF", async ({ page }) => {
  const { dialog, output, send } = await openLive(page, "preseleccion");

  await dialog.getByRole("button", { name: "postular laura" }).click();
  await expect(output).toContainText("Switch1 — 86 ≥ 80 → Compatibilidad Alta: RECOMENDADO PARA REVISIÓN PRIORITARIA");
  await expect(output).toContainText(liveCopy.n8n.end);

  await send("clear");
  await send("postular sin-pdf");
  await expect(output).toContainText("✘ Stop and Error - Validacion");
  await expect(output).toContainText(liveCopy.ended);
  await expect(output).not.toContainText("Analyze document1");
});
