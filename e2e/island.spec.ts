import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { profile } from "../src/data/profile";
import { sectionLines } from "../src/data/buddy-script";
import { buddyUiCopy, heroCopy, islandCopy, navCopy, stationLabels } from "../src/data/ui";

/**
 * La isla dinámica (`Nav.tsx` + `IslandNote.tsx` + `island.css`): una cápsula que cambia de forma con el scroll y con la
 * interacción (regular → compacta → expandida), que el chevron o «Explorar libremente» encogen a una píldora, que dice
 * los avisos de Buddy dentro de sí misma y que, en teléfono, se abre como una hoja. Aquí se prueba lo que el visitante ve
 * y puede hacer; el logo, el idioma y el paracaídas ya tienen sus propios archivos.
 */
test.describe("Isla dinámica del menú", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        // Sin la intro a pantalla completa: la isla «nace» al instante y las pruebas no esperan a Clawd.
        sessionStorage.setItem("portafolio.skip-intro", "1");
        // Sin los comentarios automáticos de Buddy: en escritorio cada uno releva el contenido de la isla durante unos
        // segundos y se colaría en las pruebas de la navegación. El aviso tiene su prueba (que los vuelve a activar).
        localStorage.setItem("buddy.muted", "true");
      } catch {
        /* sin sessionStorage */
      }
    });
  });

  // La navegación (cara de la isla) y la forma que la contiene: la forma lleva `data-shape` (nav, pill o notify).
  const island = (page: Page) => page.getByRole("navigation", { name: navCopy.mainNavAria });
  const shape = (page: Page) => page.locator(".island");

  test("arriba del todo enseña las cuatro paradas; el chevron la encoge a una píldora y la píldora la despliega", async ({ page, isMobile }) => {
    test.skip(isMobile, "En móvil la isla se abre como hoja (prueba aparte)");
    await page.goto("./");
    const nav = island(page);
    await expect(nav).toHaveAttribute("data-state", "regular");
    for (const id of ["sobre-mi", "stack", "proyectos", "contacto"] as const) {
      await expect(nav.getByRole("link", { name: new RegExp(stationLabels[id]) })).toBeVisible();
    }

    await nav.getByRole("button", { name: islandCopy.collapseAria }).click();
    await expect(shape(page)).toHaveAttribute("data-shape", "pill");
    // La píldora es un solo botón con Clawd y la sección; la navegación se oculta (e inerte) mientras tanto.
    const pill = page.getByRole("button", { name: islandCopy.expandAria(stationLabels.inicio) });
    await expect(pill).toBeVisible();
    await expect(nav).toBeHidden();
    const box = await shape(page).boundingBox();
    expect(box && box.width < 260).toBe(true);

    await page.mouse.move(720, 640);
    await pill.click();
    await expect(shape(page)).toHaveAttribute("data-shape", "nav");
    await expect(nav).toHaveAttribute("data-state", /regular|expanded/);
    await expect(nav.getByRole("link", { name: new RegExp(stationLabels.stack) })).toBeVisible();
  });

  test("con el cursor encima la isla se abre sola con sus accesos (GitHub, Gmail, tour), Esc la cierra devolviendo el foco y al salir se cierra", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "En táctil no hay cursor");
    await page.goto("./");
    const nav = island(page);
    await nav.hover();
    await expect(nav).toHaveAttribute("data-state", "expanded");
    const panel = nav.getByRole("group", { name: islandCopy.panelAria });
    await expect(panel).toBeVisible();
    await expect(panel.locator('a[data-social="github"]')).toHaveAttribute("href", /github\.com/);
    await expect(panel.locator('a[data-social="gmail"]')).toHaveAttribute("href", /mail\.google\.com|^mailto:/);
    // LinkedIn solo aparece cuando el perfil trae su dirección: no hay un icono que no lleve a ninguna parte.
    await expect(panel.locator('a[data-social="linkedin"]')).toHaveCount(profile.linkedin ? 1 : 0);
    await expect(panel.getByRole("button", { name: navCopy.tourAria })).toBeVisible();
    // La forma crece hasta contener el panel entero: nada queda recortado.
    await expect
      .poll(async () => {
        const s = await shape(page).boundingBox();
        const p = await panel.boundingBox();
        return s && p ? Math.round(s.y + s.height - (p.y + p.height)) : -99;
      })
      .toBeGreaterThanOrEqual(0);

    await page.keyboard.press("Escape");
    await expect(nav).toHaveAttribute("data-state", "regular");
    await expect(nav.getByRole("button", { name: islandCopy.collapseAria })).toBeFocused();

    await page.mouse.move(720, 640);
    await nav.hover();
    await expect(nav).toHaveAttribute("data-state", "expanded");
    await page.mouse.move(720, 640);
    await expect(nav).toHaveAttribute("data-state", "regular");
  });

  test("encogida, la píldora se asoma con el cursor (la navegación entera) y vuelve a encogerse al salir", async ({ page, isMobile }) => {
    test.skip(isMobile, "En táctil no hay cursor");
    await page.goto("./");
    await island(page).getByRole("button", { name: islandCopy.collapseAria }).click();
    await expect(shape(page)).toHaveAttribute("data-shape", "pill");
    await page.mouse.move(720, 640);

    await page.getByRole("button", { name: islandCopy.expandAria(stationLabels.inicio) }).hover();
    await expect(shape(page)).toHaveAttribute("data-shape", "nav");
    await expect(island(page)).toHaveAttribute("data-state", "expanded");
    // Mientras se asoma, el chevron ofrece dejarla desplegada (no volver a encogerla).
    await expect(island(page).getByRole("button", { name: islandCopy.keepOpenAria })).toBeVisible();

    await page.mouse.move(720, 640);
    await expect(shape(page)).toHaveAttribute("data-shape", "pill");
  });

  test("«Explorar libremente» encoge la isla a la píldora y al bajar a Sobre mí vuelve sola", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("button", { name: heroCopy.exploreFreely }).first().click();
    await expect(shape(page)).toHaveAttribute("data-shape", /pill|notify/);
    // Buddy dice ahí mismo, dentro de la isla, cómo seguir (en el teléfono también); al cerrarlo vuelve a la píldora.
    const note = page.locator('.island [aria-label="Mensaje de Buddy"]');
    await expect(note).toBeVisible({ timeout: 8000 });
    if (!(await page.evaluate(() => matchMedia("(max-width: 899px)").matches))) {
      await expect(note).toContainText(heroCopy.lanesPrompt.slice(0, 20));
    }
    await note.getByRole("button", { name: buddyUiCopy.closeAria }).click();
    await expect(note).toHaveCount(0);
    await expect(shape(page)).toHaveAttribute("data-shape", "pill");

    await page.evaluate(() => document.getElementById("sobre-mi")?.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(shape(page)).toHaveAttribute("data-shape", "nav");
    await expect(island(page)).toHaveAttribute("data-state", "compact");
  });

  test("los avisos de Buddy salen dentro de la isla (también en el móvil): cambia de forma, trae chat y cerrar, y al cerrarse vuelve", async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("buddy.muted", "false");
      } catch {
        /* sin localStorage */
      }
    });
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await page.evaluate(() => document.getElementById("stack")?.scrollIntoView({ block: "start", behavior: "instant" }));

    const note = page.locator('.island [aria-label="Mensaje de Buddy"]');
    await expect(note).toBeVisible({ timeout: 8000 });
    await expect(shape(page)).toHaveAttribute("data-shape", "notify");
    // Mientras habla, la navegación cede su sitio (oculta e inerte) y el aviso trae sus dos controles.
    await expect(island(page)).toBeHidden();
    await expect(note.getByRole("button", { name: islandCopy.chatAria })).toBeVisible();
    // La forma envuelve al aviso entero, centrada arriba.
    await expect
      .poll(async () => {
        const s = await shape(page).boundingBox();
        const n = await note.boundingBox();
        return s && n ? Math.abs(s.height - n.height) < 2 && Math.abs(s.width - n.width) < 2 : false;
      })
      .toBe(true);

    await note.getByRole("button", { name: buddyUiCopy.closeAria }).click();
    await expect(note).toHaveCount(0);
    await expect(shape(page)).toHaveAttribute("data-shape", "nav");
    await expect(island(page)).toHaveAttribute("data-state", "compact");

    // «Chat» abre el menú de Buddy: en escritorio en su burbuja, junto a Clawd, y la isla vuelve a la navegación; en el
    // teléfono dentro de la misma isla, que pasa a su forma de panel.
    await page.evaluate(() => document.getElementById("proyectos")?.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(note).toBeVisible({ timeout: 8000 });
    await note.getByRole("button", { name: islandCopy.chatAria }).click();
    await expect(page.getByRole("region", { name: buddyUiCopy.messageAria })).toContainText(buddyUiCopy.helpTitle);
    if (isMobile) {
      await expect(note).toContainText(buddyUiCopy.helpTitle);
      await expect(shape(page)).toHaveAttribute("data-note", "panel");
      await note.getByRole("button", { name: buddyUiCopy.closeAria }).click();
      await expect(note).toHaveCount(0);
    } else {
      await expect(note).toHaveCount(0);
    }
    await expect(shape(page)).toHaveAttribute("data-shape", "nav");
  });

  test("al seguir bajando por una sección, Buddy dice también sus demás frases, no solo la primera", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("buddy.muted", "false");
      } catch {
        /* sin localStorage */
      }
    });
    await page.goto("./#sobre-mi");
    await expect(page.locator("#sobre-mi")).toBeInViewport();
    await page.evaluate(() => document.getElementById("proyectos")?.scrollIntoView({ block: "start", behavior: "instant" }));

    const note = page.locator('.island [aria-label="Mensaje de Buddy"]');
    const text = note.locator(".island-note-text");
    await expect(note).toBeVisible({ timeout: 8000 });
    await expect(text).toContainText(sectionLines.proyectos.lines[0]!.slice(0, 20));
    await note.getByRole("button", { name: buddyUiCopy.closeAria }).click();
    await expect(note).toHaveCount(0);

    // Un poco más abajo, aún dentro de Proyectos: la siguiente frase.
    await page.evaluate(() => window.scrollBy({ top: innerHeight, behavior: "instant" }));
    await expect(note).toBeVisible({ timeout: 8000 });
    await expect(text).toContainText(sectionLines.proyectos.lines[1]!.slice(0, 20), { timeout: 8000 });
  });

  test("al hacer scroll se compacta y la «actividad en vivo» dice en qué sección estás", async ({ page }) => {
    await page.goto("./");
    const nav = island(page);
    await expect(nav).toHaveAttribute("data-state", "regular");
    await page.evaluate(() => document.querySelector("#proyectos")?.scrollIntoView());
    await expect(nav).toHaveAttribute("data-state", "compact");
    // El scroll suave pasa por las secciones del medio: mientras la etiqueta cambia conviven la que se va y la que llega,
    // así que se espera a que quede solo la de Proyectos (la lista, no un único elemento).
    await expect(nav.locator(".island-chip-label")).toHaveText([stationLabels.proyectos]);
    // La cápsula compacta nunca se sale de la pantalla.
    const box = await nav.boundingBox();
    const vw = page.viewportSize()?.width ?? 0;
    expect(box && box.x >= 0 && box.x + box.width <= vw).toBe(true);
  });

  test("la hora de la isla es la de Floridablanca (UTC−5), no la del visitante", async ({ page, isMobile }) => {
    // 17:30 UTC son las 12:30 en Colombia, que no cambia de hora en todo el año.
    await page.clock.setFixedTime(new Date("2026-03-10T17:30:00Z"));
    await page.goto("./");
    const nav = island(page);
    // En escritorio el panel se abre con el cursor; en el teléfono, con el botón de la hoja.
    if (isMobile) await nav.getByRole("button", { name: navCopy.openNavAria }).click();
    else await nav.hover();
    await expect(nav.locator("time")).toHaveText("12:30");
    await expect(nav.getByLabel(islandCopy.timeAria("12:30"))).toBeAttached();
  });

  test("en el móvil la isla es una cápsula estrecha y su botón abre una hoja con las secciones, el CV y los enlaces", async ({ page, isMobile }) => {
    test.skip(!isMobile, "La hoja es solo para pantallas estrechas");
    await page.goto("./");
    const nav = island(page);
    const vw = page.viewportSize()?.width ?? 0;
    const box = await nav.boundingBox();
    expect(box && box.width < vw && box.x > 0).toBe(true);

    await nav.getByRole("button", { name: navCopy.openNavAria }).click();
    await expect(nav).toHaveAttribute("data-state", "expanded");
    const panel = nav.getByRole("group", { name: islandCopy.panelAria });
    await expect(panel.locator(".island-tile")).toHaveCount(4);
    await expect(panel.getByRole("link", { name: navCopy.cv })).toBeVisible();
    await expect(panel.getByRole("button", { name: navCopy.tourAria })).toBeVisible();
    await expect(panel.locator('a[data-social="github"]')).toBeVisible();
    await expect(panel.locator('a[data-social="gmail"]')).toBeVisible();

    await panel.getByRole("link", { name: new RegExp(stationLabels.proyectos) }).click();
    await expect(page).toHaveURL(/#proyectos$/);
    await expect(nav).not.toHaveAttribute("data-state", "expanded");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBe(0);
  });
});
