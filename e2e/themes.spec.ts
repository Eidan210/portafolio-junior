import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { decoCopy, navCopy } from "../src/data/ui";

/**
 * Decoración elegible (Navidad, Halloween o Normal). Sin elección, la fecha decide: noviembre y diciembre Navidad,
 * octubre Halloween y el resto del año Normal. El selector vive en la isla; elegir guarda la decoración y recarga en la
 * misma sección. `?deco=` sirve para compartir un enlace con una decoración concreta.
 */
test.describe("Selector de decoración", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem("portafolio.skip-intro", "1");
        localStorage.setItem("buddy.muted", "true");
      } catch {
        /* sin almacenamiento */
      }
    });
  });

  const island = (page: Page) => page.getByRole("navigation", { name: navCopy.mainNavAria });
  const openPanel = async (page: Page, isMobile: boolean) => {
    const nav = island(page);
    if (isMobile) await nav.getByRole("button", { name: navCopy.openNavAria }).click();
    else await nav.hover();
    await expect(nav).toHaveAttribute("data-state", "expanded");
    return nav.getByRole("group", { name: decoCopy.groupAria });
  };

  test("en octubre la decoración por defecto es Halloween, con su favicon y el sombrero de bruja", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 9, 15, 12));
    await page.goto("./");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-deco", "halloween");
    await expect(html).toHaveAttribute("data-season", "halloween");
    await expect(page.locator("#favicon")).toHaveAttribute("href", "./favicon-halloween.svg");
    await expect(page.locator("img.clawd-img").first()).toHaveCSS("background-image", /witch-hat\.png/);
  });

  test("la isla ofrece las tres decoraciones con su logo y marca la activa", async ({ page, isMobile }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    const group = await openPanel(page, isMobile);
    await expect(group).toBeVisible();
    const options = group.getByRole("button");
    await expect(options).toHaveCount(3);
    await expect(group.locator("svg[data-deco-icon]")).toHaveCount(3);
    await expect(group.getByRole("button", { name: decoCopy.xmas, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(group.getByRole("button", { name: decoCopy.switchAria(decoCopy.halloween) })).toHaveAttribute("aria-pressed", "false");
    // Ni en el celular ni en escritorio el selector desborda la isla.
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBe(0);
  });

  test("elegir Halloween recarga en la misma sección con su decoración, y se recuerda al volver", async ({ page, isMobile }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./#stack");
    const group = await openPanel(page, isMobile);
    await Promise.all([page.waitForEvent("load"), group.getByRole("button", { name: decoCopy.switchAria(decoCopy.halloween) }).click()]);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-deco", "halloween");
    await expect(page).toHaveURL(/#stack$/);
    await expect(page.locator('#stack .xmas-deco[data-theme="halloween"]').first()).toBeAttached();
    await expect(page.locator('.xmas-deco[data-theme="xmas"]')).toHaveCount(0);
    await expect(page.locator(".xmas-page-snow")).toHaveCount(0);
    await expect(page.locator('.theme-drift[data-theme="halloween"]')).toHaveCount(1);

    await page.goto("./");
    await expect(html).toHaveAttribute("data-deco", "halloween");
  });

  test("elegir Normal quita la nieve y deja su propia decoración en cada sección", async ({ page, isMobile }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 12));
    await page.goto("./");
    const group = await openPanel(page, isMobile);
    await Promise.all([page.waitForEvent("load"), group.getByRole("button", { name: decoCopy.switchAria(decoCopy.normal) }).click()]);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-deco", "normal");
    await expect(html).not.toHaveAttribute("data-season");
    await expect(page.locator("#favicon")).toHaveAttribute("href", "./favicon.svg");
    await expect(page.locator(".xmas-hero-snow")).toHaveCount(0);
    const bg = (id: string) => page.locator(`#${id}`).evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
    for (const id of ["sobre-mi", "stack", "proyectos", "contacto"]) {
      await expect.poll(() => bg(id)).toMatch(/data:image\/svg\+xml/);
    }
  });

  test("un enlace con ?deco= abre esa decoración y la guarda", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 1, 12));
    await page.goto("./?deco=xmas");
    await expect(page.locator("html")).toHaveAttribute("data-deco", "xmas");
    await expect(page.locator("#favicon")).toHaveAttribute("href", "./favicon-xmas.svg");
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("data-deco", "xmas");
    // Un valor que no existe no rompe nada: se queda la guardada.
    await page.goto("./?deco=verano");
    await expect(page.locator("html")).toHaveAttribute("data-deco", "xmas");
  });

  for (const deco of ["halloween", "normal"] as const) {
    test(`con la decoración ${deco}, los adornos del Stack se turnan y ninguno tapa la etiqueta de categoría`, async ({ page }) => {
      await page.goto(`./?deco=${deco}`);
      await page.locator("#stack ul").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1200);
      const report = await page.locator("#stack ul > li").evaluateAll((items) => {
        const kinds: string[] = [];
        const clashes: string[] = [];
        for (const li of items) {
          const lip = li.querySelector<HTMLElement>(".xmas-snowlip");
          const strips = [...li.querySelectorAll(".xmas-deco")];
          kinds.push(lip?.dataset.deco ?? [...(strips[0]?.classList ?? [])].find((c) => /^xmas-deco-(?!a$|b$)/.test(c)) ?? "");
          const tag = li.querySelector(".pixel-tag")!.getBoundingClientRect();
          const boxes: DOMRect[] = strips.map((d) => d.getBoundingClientRect());
          if (lip) {
            const base = lip.getBoundingClientRect();
            for (const pseudo of ["::before", "::after"]) {
              const cs = getComputedStyle(lip, pseudo);
              if (cs.content === "none" || cs.content === "") continue;
              boxes.push(new DOMRect(base.left + parseFloat(cs.left), base.top + parseFloat(cs.top), parseFloat(cs.width), parseFloat(cs.height)));
            }
          }
          for (const r of boxes) {
            if (r.left < tag.right && r.right > tag.left && r.top < tag.bottom && r.bottom > tag.top) clashes.push(li.textContent?.trim().slice(0, 16) ?? "?");
          }
        }
        return { kinds, clashes };
      });
      expect(report.kinds.length).toBeGreaterThanOrEqual(18);
      expect(new Set(report.kinds).size).toBeGreaterThanOrEqual(5);
      expect(report.clashes).toEqual([]);
      await expect(page.locator(`#stack .xmas-deco[data-theme="${deco}"]`).first()).toBeAttached();
    });
  }
});
