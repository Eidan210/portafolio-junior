import { expect, test } from "@playwright/test";
import { projects } from "../src/data/projects";
import { buddyUiCopy, projectsCopy } from "../src/data/ui";

test("en el móvil los comentarios de Buddy salen en la isla: cerrarlos con el puntero encima no deja la pausa pegada y con hover no se retiran", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "movil");
  test.slow();

  await page.goto("./#sobre-mi");
  // Espera breve para que Buddy se acople a la barra inferior tras abandonar el hero
  await page.waitForTimeout(1200);

  // 1. Cerrar con el puntero encima no debe dejar la pausa pegada
  await page.evaluate((): void => {
    document.getElementById("stack")?.scrollIntoView({ block: "start", behavior: "instant" });
  });

  // El comentario automático sale arriba, dentro de la isla (no en una tarjeta abajo que tape el contenido).
  const bubble = page.locator('.island [aria-label="Mensaje de Buddy"]');
  await expect(bubble).toBeVisible({ timeout: 8000 });

  // Pausa para esperar que la animación de escala y entrada termine de asentar la posición de la X
  await page.waitForTimeout(1000);

  const closeBtn = bubble.locator('[aria-label="Cerrar mensaje"]');
  await closeBtn.hover();
  await closeBtn.click();
  await expect(bubble).not.toBeVisible();

  // Mueve el cursor a una posición neutra, lejos de la isla y de la barra
  await page.mouse.move(206, 560);

  // Navega a la siguiente sección (proyectos)
  await page.evaluate((): void => {
    document.getElementById("proyectos")?.scrollIntoView({ block: "start", behavior: "instant" });
  });

  await expect(bubble).toBeVisible({ timeout: 8000 });

  // El comentario automático debe retirarse solo (la pausa no quedó pegada al cerrar con la X)
  await expect(bubble).not.toBeVisible({ timeout: 16000 });

  // 2. La pausa por hover mantiene abierta la burbuja
  await page.evaluate((): void => {
    document.getElementById("contacto")?.scrollIntoView({ block: "start", behavior: "instant" });
  });

  await expect(bubble).toBeVisible({ timeout: 8000 });
  // Pausa para que la burbuja se asiente antes de colocar el puntero
  await page.waitForTimeout(1000);

  await bubble.hover();

  // Espera de 14 s con el puntero encima: sin hover el comentario se retiraría en ~8 s
  await page.waitForTimeout(14000);
  await expect(bubble).toBeVisible();

  // Al retirar el puntero, la cuenta se reanuda y la burbuja se cierra sola
  await page.mouse.move(206, 560);
  await expect(bubble).not.toBeVisible({ timeout: 16000 });
});

test("en el móvil lo que pide el visitante (tocar una tecnología) también sale en la isla, no en una tarjeta abajo", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "movil");

  await page.goto("./#stack");
  const stack = page.locator("#stack");
  await expect(stack).toBeInViewport();
  // Si ya salió un comentario automático, se descarta para que el de la tecnología sea el único.
  const note = page.locator('.island [aria-label="Mensaje de Buddy"]');
  if (await note.isVisible()) await note.locator('[aria-label="Cerrar mensaje"]').click();

  await stack.getByRole("button", { name: /^Claude/ }).click();
  await expect(note).toBeVisible({ timeout: 8000 });
  await expect(note).toContainText("Claude");
  // La tarjeta de abajo no repite el comentario.
  await expect(page.locator('[data-route-bubble] [aria-label="Mensaje de Buddy"]')).toHaveCount(0);
});

test("en el móvil «¿Qué dice Buddy?» y el menú de Clawd también salen arriba, en la isla, con volver, silenciar y cerrar", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "movil");
  const [first] = projects;
  if (!first) throw new Error("hace falta un proyecto");

  await page.goto(`./#proyecto-${first.id}`);
  const card = page.locator(`#proyecto-${first.id}`);
  await expect(card).toBeInViewport();
  const island = page.locator(".island");
  const panel = island.getByRole("region", { name: buddyUiCopy.messageAria });
  // Si ya salió un comentario automático, se descarta para que el explicador sea lo único abierto.
  if (await panel.isVisible()) await panel.getByRole("button", { name: buddyUiCopy.closeAria }).click();

  await card.getByRole("button", { name: projectsCopy.whatBuddySays }).click();
  await expect(panel.getByRole("paragraph").filter({ hasText: first.buddy.challenge })).toBeVisible();
  await expect(island).toHaveAttribute("data-note", "panel");
  // Abajo no queda ninguna tarjeta: todo lo dice la isla.
  await expect(page.locator("[data-route-bubble]")).toHaveCount(0);
  await expect(page.getByRole("region", { name: buddyUiCopy.messageAria })).toHaveCount(1);
  // La isla no tapa el carril ni sale de la pantalla: cabe arriba y su contenido se desplaza dentro.
  const box = (await panel.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);

  // Volver lleva al menú de Clawd, en la misma isla.
  await panel.getByRole("button", { name: buddyUiCopy.backToOptionsAria }).click();
  await expect(panel.getByText(buddyUiCopy.helpTitle)).toBeVisible();
  await expect(panel.getByRole("button", { name: buddyUiCopy.backToOptionsAria })).toHaveCount(0);

  await panel.getByRole("button", { name: buddyUiCopy.closeAria }).click();
  await expect(panel).toHaveCount(0);
  await expect(island).toHaveAttribute("data-shape", "nav");
});
