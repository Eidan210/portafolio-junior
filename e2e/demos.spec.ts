import { expect, test } from "@playwright/test";
import { projects } from "../src/data/projects";
import { projectsCopy } from "../src/data/ui";

/** La tarjeta enlaza a la página de entrada de su demo, servida por el propio portafolio. */
async function demoHref(page: import("@playwright/test").Page, id: string) {
  const project = projects.find((p) => p.id === id);
  if (!project?.demoUrl) throw new Error(`el proyecto ${id} no tiene demo`);
  await page.goto(`./#proyecto-${id}`);
  const link = page.locator(`#proyecto-${id}`).getByRole("link", { name: projectsCopy.demoAria(project.title) });
  await expect(link).toHaveAttribute("href", project.demoUrl);
  return project.demoUrl;
}

test("la demo de Exámenes corre la app del repo: examen de ejemplo, login, cuenta atrás y nota", async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto(await demoHref(page, "examenes"));

  await page.getByRole("button", { name: "Cargar un examen de ejemplo" }).click();
  await expect(page.getByRole("status").first()).toContainText("JavaScript básico");
  await page.getByRole("link", { name: "Abrir la demo" }).click();

  // Login del repo (<login-acme>, Shadow DOM) con el administrador que crea la app.
  await page.locator("#email").fill("admin@acme.edu");
  await page.locator("#password").fill("admin123");
  await page.locator("#entrar").click();
  await expect(page.locator("#examenes-tbody")).toContainText("JavaScript básico");

  await page.getByRole("link", { name: "Resolver examen" }).click();
  await page.locator(".Btn-Resolver").first().click();
  await page.locator("#identificacion").fill("1001");
  await page.locator("#nombre").fill("Visitante");
  await page.getByRole("button", { name: "Iniciar examen" }).click();

  // Cuatro de cinco correctas: 80 % contra un mínimo de 60 %.
  for (const [question, answer] of [[0, 1], [1, 1], [2, 0], [3, 1], [4, 0]]) {
    await page.locator(`input[name=pregunta_${question}][value="${answer}"]`).check();
  }
  await page.locator("#btn-terminar").click();
  await expect(page.getByText("APROBADO")).toBeVisible();
  await expect(page.getByText("Respuestas correctas: 4 de 5")).toBeVisible();
});

test("la demo de Videojuegos carga la página del repo y valida que falta la API key", async ({ page }) => {
  await page.goto(await demoHref(page, "videojuegos"));
  await page.getByRole("link", { name: "Abrir la demo" }).click();

  await page.locator("#fechaInput").fill("2023-01-01");
  await page.locator("#fechaFin").fill("2023-12-31");
  await page.getByRole("button", { name: "Consultar Fecha Released" }).click();
  await expect(page.getByText("Por favor ingresa tu API Key")).toBeVisible();
});

test("las páginas de entrada de las demos siguen el idioma del portafolio", async ({ page }) => {
  await page.goto("./demos/examenes/index.html?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exam Platform");
  await expect(page.getByRole("link", { name: "← Back to the portfolio" })).toHaveAttribute("href", "../../?lang=en#proyecto-examenes");
});
