import { expect, test } from "@playwright/test";
import { projects } from "../src/data/projects";
import { projectsCopy } from "../src/data/ui";

test("el bento de proyectos no deja huecos: cada fila cubre todo el ancho de la lista", async ({ page }) => {
  await page.goto("./#proyectos");
  const result = await page.evaluate(() => {
    const ul = document.querySelector("#proyectos ul.grid") as HTMLElement;
    const gap = parseFloat(getComputedStyle(ul).columnGap) || 0;
    const width = ul.getBoundingClientRect().width;
    const rows = new Map<number, number[]>();
    for (const li of ul.children) {
      const r = li.getBoundingClientRect();
      const key = Math.round(r.top / 4);
      rows.set(key, [...(rows.get(key) ?? []), r.width]);
    }
    const holes = [...rows.values()].filter((ws) => Math.abs(ws.reduce((a, w) => a + w, 0) + (ws.length - 1) * gap - width) > 3).length;
    return { cards: ul.children.length, holes };
  });
  expect(result.cards).toBe(projects.length);
  expect(result.holes).toBe(0);
});

test("Librería JDBC está entre los proyectos, con su repositorio y su caso de estudio", async ({ page }) => {
  const project = projects.find((p) => p.id === "libreria-jdbc-mvc");
  expect(project?.caseStudy).toBeTruthy();
  await page.goto("./#proyecto-libreria-jdbc-mvc");
  const card = page.locator("#proyecto-libreria-jdbc-mvc");
  await expect(card.getByRole("heading", { level: 3, name: project?.title })).toBeVisible();
  await expect(card.getByRole("link", { name: projectsCopy.repoAria(project?.title ?? "") })).toHaveAttribute("href", "https://github.com/Eidan210/libreria-jdbc-mvc");
});

test("el proyecto de equipo dice cuál fue la parte de Eidan: el módulo de inventario", async ({ page }) => {
  const frescura = projects.find((p) => p.id === "frescura-total-proyecto-java");
  expect(frescura?.role).toMatch(/inventario/i);
  await page.goto("./#proyecto-frescura-total-proyecto-java");
  const card = page.locator("#proyecto-frescura-total-proyecto-java");
  await expect(card).toContainText(`${projectsCopy.roleLabel}:`);
  await expect(card).toContainText(frescura?.role ?? "");
  // Solo los proyectos de equipo llevan rol: el resto no lo muestra.
  await expect(page.locator("#proyecto-campuscontrol")).not.toContainText(`${projectsCopy.roleLabel}:`);
});

test("cada título de sección lleva el mismo número que su parada en el menú", async ({ page }) => {
  await page.goto("./");
  const expected: Record<string, string> = { "sobre-mi": "02", stack: "03", proyectos: "04", contacto: "05" };
  for (const [id, n] of Object.entries(expected)) {
    await expect(page.locator(`#${id} .section-index`)).toHaveText(n);
  }
});
