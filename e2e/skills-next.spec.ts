import { expect, test } from "@playwright/test";

test.describe("Stack: lo próximo por aprender", () => {
  test("Go y TypeScript van marcados como «próximo a aprender», sin evidencia ni contar como stack en uso", async ({ page }) => {
    await page.goto("./");
    const stack = page.locator("#stack");
    await stack.scrollIntoViewIfNeeded();

    for (const name of ["Go", "TypeScript"]) {
      const slot = stack.locator(".tech-slot", { has: page.getByText(name, { exact: true }) });
      await expect(slot).toHaveAttribute("data-next", "true");
      await expect(slot).toContainText("Próximo a aprender");
      // Sin medidor de evidencia: no hay proyectos detrás.
      await expect(slot.locator(".bg-claude")).toHaveCount(0);
    }
    // El encabezado cuenta solo las que están en uso y aparte las que faltan por aprender.
    await expect(stack).toContainText("18 tecnologías agrupadas por función, más 2 por aprender");
  });

  test("Claude e IntelliJ IDEA están en el stack", async ({ page }) => {
    await page.goto("./");
    const stack = page.locator("#stack");
    await stack.scrollIntoViewIfNeeded();
    await expect(stack.getByRole("button", { name: /^Claude/ })).toBeVisible();
    await expect(stack.getByRole("button", { name: /^IntelliJ IDEA/ })).toBeVisible();
    // Ninguno de los dos está marcado como «próximo».
    await expect(stack.locator(".tech-slot[data-next]")).toHaveCount(2);
  });

  test("en inglés, la etiqueta se traduce", async ({ page }) => {
    await page.goto("./?lang=en");
    const stack = page.locator("#stack");
    await stack.scrollIntoViewIfNeeded();
    await expect(stack).toContainText("Next to learn");
    await expect(stack).toContainText("plus 2 still to learn");
  });
});
