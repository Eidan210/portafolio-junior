import { expect, test } from "@playwright/test";
import { surprises } from "../src/data/buddy-script";
import { projects } from "../src/data/projects";
import { buddyUiCopy, projectsCopy } from "../src/data/ui";

test("«Sorpréndeme» da siempre un dato curioso, nunca la explicación de un proyecto, y «Otra» lo cambia", async ({ page }) => {
  // Con Buddy acoplado a la ruta: en el hero sus mensajes no tienen burbuja donde mostrarse.
  await page.goto("./#sobre-mi");
  await expect(page.locator("#sobre-mi")).toBeInViewport();

  await page.getByRole("button", { name: buddyUiCopy.openMenu }).click();
  await page.getByRole("button", { name: new RegExp(buddyUiCopy.surpriseTileLabel) }).click();

  const bubble = page.getByRole("region", { name: buddyUiCopy.messageAria });
  // El texto completo está en la capa invisible del Typewriter desde el primer fotograma.
  const shownFact = async () => {
    const text = (await bubble.textContent()) ?? "";
    return surprises.find((s) => text.includes(s)) ?? "";
  };

  // Una vuelta entera y un poco más: cruza el rebarajado, donde antes podía repetirse el dato.
  let previous = "";
  for (let i = 0; i < surprises.length + 2; i++) {
    await expect.poll(async () => {
      const fact = await shownFact();
      return fact !== "" && fact !== previous;
    }).toBe(true);
    // En el teléfono sale en la isla, en una fila: el título abre el texto (y el Typewriter lo repite en su capa invisible).
    await expect(bubble.getByText(buddyUiCopy.surpriseTitle).last()).toBeVisible();
    await expect(bubble.getByText(buddyUiCopy.buddyExplainsEyebrow)).toHaveCount(0);
    previous = await shownFact();
    await bubble.getByRole("button", { name: buddyUiCopy.surpriseAnother }).click();
  }
});

test("al pedirle a Buddy otro proyecto, la burbuja cambia a la explicación del nuevo", async ({ page }, testInfo) => {
  // En móvil la burbuja flota sobre las tarjetas; el relevo es el mismo componente en las dos rutas.
  test.skip(testInfo.project.name !== "escritorio");
  const [first, second] = projects;
  if (!first || !second) throw new Error("hacen falta dos proyectos");

  await page.goto(`./#proyecto-${first.id}`);
  const bubble = page.getByRole("region", { name: buddyUiCopy.messageAria });

  await page.locator(`#proyecto-${first.id}`).getByRole("button", { name: projectsCopy.whatBuddySays }).click();
  await expect(bubble.getByRole("paragraph").filter({ hasText: first.buddy.challenge })).toBeVisible();

  await page.locator(`#proyecto-${second.id}`).getByRole("button", { name: projectsCopy.whatBuddySays }).click();
  await expect(bubble.getByRole("paragraph").filter({ hasText: second.buddy.challenge })).toBeVisible();
  await expect(bubble.getByText(first.buddy.challenge)).toHaveCount(0);
  await expect(bubble.getByText(second.title, { exact: true })).toBeVisible();
});
