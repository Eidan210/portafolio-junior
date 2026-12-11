import { expect, test } from "@playwright/test";
import { buddyUiCopy, comingSoonCopy, contactUiCopy, islandCopy, navCopy } from "../src/data/ui";
import { projects } from "../src/data/projects";

// Logo con el nombre, anuncio grande, menú de Buddy ampliado y redactor de contacto.
test.describe("Logo del menú", () => {
  for (const width of [360, 412, 768, 1440]) {
    test(`muestra «${navCopy.brandName} Dev» y no desborda a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("./");
      const logo = page.locator("nav a.logo");
      await expect(logo).toBeVisible();
      await expect(logo).toContainText(navCopy.brandName);
      await expect(logo).toContainText(navCopy.brandTag);
      // El nombre accesible sigue incluyendo el texto visible.
      await expect(page.getByRole("link", { name: new RegExp(navCopy.brandName) })).toBeVisible();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBe(0);
    });
  }
});

test.describe("Anuncio grande", () => {
  test("pesa más que una tarjeta: titular enorme, cinta de obra y la escala de los proyectos reales", async ({ page }) => {
    await page.goto("./");
    const aside = page.locator("#proximamente");
    await aside.scrollIntoViewIfNeeded();
    const size = await aside.getByRole("heading").evaluate((h) => parseFloat(getComputedStyle(h).fontSize));
    expect(size).toBeGreaterThanOrEqual(36);
    await expect(aside.locator(".coming-tape")).toHaveAttribute("aria-hidden", "true");
    await expect(aside.getByText(comingSoonCopy.scaleCaption(projects.length))).toBeVisible();
    // Solo cuenta lo que hay: un cuadrito por proyecto real y uno grande.
    await expect(aside.locator(".coming-big")).toHaveCount(1);
  });
});

test.describe("Menú de Buddy", () => {
  test("tiene el proyecto grande y los secretos, atajos, y un botón para volver a las opciones", async ({ page }, testInfo) => {
    // En el teléfono los comentarios salen arriba, en la isla: allí se vuelve a las opciones con su botón de hablar.
    const phone = testInfo.project.name === "movil";
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await page.getByRole("button", { name: buddyUiCopy.openMenu }).click();
    const bubble = page.getByRole("region", { name: buddyUiCopy.messageAria });
    await expect(bubble.getByRole("button", { name: new RegExp(buddyUiCopy.bigTileLabel) })).toBeVisible();
    await expect(bubble.getByRole("group", { name: buddyUiCopy.shortcutsLabel })).toBeVisible();
    await expect(bubble.getByRole("link", { name: new RegExp(buddyUiCopy.shortcutCv) })).toBeVisible();
    // No hay botón de volver estando ya en el menú.
    await expect(bubble.getByRole("button", { name: buddyUiCopy.backToOptionsAria })).toHaveCount(0);

    await bubble.getByRole("button", { name: new RegExp(buddyUiCopy.secretsTileLabel) }).click();
    // En el teléfono el título abre el texto de la isla, y el Typewriter lo repite antes en su capa invisible: el
    // último es el que se ve.
    await expect(bubble.getByText(buddyUiCopy.secretsTitle).last()).toBeVisible();
    if (phone) {
      await expect(page.locator("[data-route-bubble] .buddy-bubble")).toHaveCount(0);
      await page.getByRole("banner").getByRole("button", { name: islandCopy.chatAria }).click();
    } else {
      await bubble.getByRole("button", { name: buddyUiCopy.backToOptionsAria }).click();
    }
    await expect(bubble.getByText(buddyUiCopy.helpTitle)).toBeVisible();

    await bubble.getByRole("button", { name: new RegExp(buddyUiCopy.bigTileLabel) }).click();
    await expect(bubble.getByText(buddyUiCopy.bigTitle).last()).toBeVisible();
    await bubble.getByRole("button", { name: buddyUiCopy.bigAction }).click();
    await expect(page.locator("#proximamente")).toBeInViewport();
  });
});

test.describe("Contacto", () => {
  test("el redactor muestra para quién y con qué asunto, y las plantillas solo rellenan el mensaje", async ({ page }) => {
    await page.goto("./#contacto");
    const form = page.getByRole("form", { name: contactUiCopy.formAria });
    await form.scrollIntoViewIfNeeded();
    await expect(form.getByText(contactUiCopy.composeTitle)).toBeVisible();
    await form.getByLabel(contactUiCopy.nameLabel).fill("Ana");
    await expect(form.getByText("Contacto desde el portafolio — Ana")).toBeVisible();

    const message = form.getByLabel(contactUiCopy.messageLabel);
    await form.getByRole("button", { name: contactUiCopy.templates[0]!.label }).click();
    await expect(message).toHaveValue(contactUiCopy.templates[0]!.text);
    // Una segunda plantilla continúa el texto, no lo borra.
    await form.getByRole("button", { name: contactUiCopy.templates[2]!.label }).click();
    await expect(message).toHaveValue(new RegExp(`^${contactUiCopy.templates[0]!.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n\\n`));
    // Nada se envió ni se abrió: el formulario sigue ahí, sin pantalla de éxito.
    await expect(message).toBeVisible();
    await expect(page.locator("#contacto").getByRole("status")).toHaveCount(0);
  });
});
