import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { en as uiEn } from "../src/data/en/ui";
import { mailCopy, notesCopy, osApps, osCopy, settingsCopy, termCopy } from "../src/data/os-copy";
import { profile } from "../src/data/profile";
import { heroCopy } from "../src/data/ui";

/**
 * El escritorio tipo macOS (`src/os`). Se monta solo con `?escritorio=1` (sin WebGL: es lo mismo que ve quien pulsa un monitor
 * de la escena, y por eso estas pruebas son rápidas); `&app=` abre una app al entrar. En escritorio las apps son ventanas
 * con barra de menú y dock; en teléfono (Pixel 7), la pantalla de inicio de un móvil con las apps a toda la hoja.
 */
const enter = async (page: Page, query = "") => {
  await page.goto(`./?escritorio=1${query}`);
  const os = page.getByRole("dialog", { name: osCopy.dialogAria });
  await expect(os).toBeVisible();
  return os;
};
const windowOf = (os: Locator, name: string | RegExp) => os.getByRole("group", { name });
const dockItem = (os: Locator, app: string) => os.locator(`[data-dock="${app}"]`);
const bounds = async (loc: Locator) => {
  const box = await loc.boundingBox();
  if (!box) throw new Error("sin caja: el elemento no está visible");
  return box;
};
/** Espera a que la ventana termine de abrirse (nace del dock con una animación) y devuelve su caja ya quieta. */
const settled = async (loc: Locator) => {
  // Primero, que acaben sus animaciones: con la máquina cargada, dos lecturas seguidas pueden coincidir a mitad de la
  // animación de apertura (no avanzó ningún cuadro entre ellas) y la caja saldría encogida y desplazada.
  await loc.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))));
  let last = await bounds(loc);
  await expect
    .poll(async () => {
      const now = await bounds(loc);
      const still = now.x === last.x && now.y === last.y && now.width === last.width && now.height === last.height;
      last = now;
      return still;
    })
    .toBe(true);
  return last;
};

test.describe("Escritorio · pantalla grande", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "En teléfono el escritorio es la pantalla de inicio de un móvil (bloque aparte)");
  });

  test("entra con la barra de menú, el dock y la app pedida abierta en una ventana", async ({ page }) => {
    const os = await enter(page, "&app=proyectos");
    await expect(os.getByRole("menubar", { name: osCopy.systemMenuAria })).toBeVisible();
    await expect(os.getByRole("navigation", { name: osCopy.dockAria })).toBeVisible();
    await expect(windowOf(os, osApps.proyectos)).toBeVisible();
    // El dock lleva las siete apps y los enlaces de Eidan; LinkedIn solo si el perfil trae su dirección.
    for (const app of ["proyectos", "terminal", "notas", "correo", "github", "acerca", "ajustes"]) await expect(dockItem(os, app)).toBeVisible();
    const links = os.getByRole("group", { name: osCopy.dockLinks });
    await expect(links.locator('a[data-link="github"]')).toHaveAttribute("href", /github\.com/);
    await expect(links.locator('a[data-link="gmail"]')).toHaveAttribute("href", /mail\.google\.com|^mailto:/);
    await expect(links.locator('a[data-link="cv"]')).toHaveAttribute("download", "");
    await expect(links.locator('a[data-link="linkedin"]')).toHaveCount(profile.linkedin ? 1 : 0);
  });

  test("las apps se abren desde el dock y la última abierta queda delante; un clic en una de atrás la trae", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    await dockItem(os, "correo").click();
    const notas = windowOf(os, osApps.notas);
    const correo = windowOf(os, osApps.correo);
    await expect(correo).toBeVisible();
    await expect(correo).toHaveAttribute("data-active", "");
    await expect(notas).not.toHaveAttribute("data-active", "");
    await notas.locator(".os-titlebar").click({ position: { x: 400, y: 10 } });
    await expect(notas).toHaveAttribute("data-active", "");
    await expect(correo).not.toHaveAttribute("data-active", "");
  });

  test("minimizar guarda la ventana en el dock y su icono la trae de vuelta con el foco", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    const notas = windowOf(os, osApps.notas);
    await notas.getByRole("button", { name: osCopy.windowMinimize }).click();
    await expect(notas).toBeHidden();
    await dockItem(os, "notas").click();
    await expect(notas).toBeVisible();
    await expect(notas).toBeFocused();
  });

  test("se arrastra por la barra de título, se agranda por las esquinas y no baja del tamaño mínimo", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    const win = windowOf(os, osApps.notas);
    const before = await settled(win);
    const bar = await bounds(win.locator(".os-titlebar"));
    await page.mouse.move(bar.x + bar.width - 120, bar.y + bar.height / 2);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width - 60, bar.y + bar.height / 2 + 40, { steps: 5 });
    await page.mouse.move(bar.x + bar.width, bar.y + bar.height / 2 + 80, { steps: 5 });
    await page.mouse.up();
    const moved = await bounds(win);
    expect(Math.round(moved.x - before.x)).toBe(120);
    expect(Math.round(moved.y - before.y)).toBe(80);

    const se = await bounds(win.locator('.os-rz[data-dir="se"]'));
    await page.mouse.move(se.x + se.width / 2, se.y + se.height / 2);
    await page.mouse.down();
    await page.mouse.move(se.x + se.width / 2 + 70, se.y + se.height / 2 + 50, { steps: 6 });
    await page.mouse.up();
    const grown = await bounds(win);
    expect(Math.round(grown.width - moved.width)).toBe(70);
    expect(Math.round(grown.height - moved.height)).toBe(50);

    const se2 = await bounds(win.locator('.os-rz[data-dir="se"]'));
    await page.mouse.move(se2.x + se2.width / 2, se2.y + se2.height / 2);
    await page.mouse.down();
    await page.mouse.move(se2.x - 900, se2.y - 700, { steps: 8 });
    await page.mouse.up();
    const small = await bounds(win);
    expect(Math.round(small.width)).toBe(360);
    expect(Math.round(small.height)).toBe(240);
  });

  test("el semáforo verde (y el doble clic en la barra) maximiza y vuelve al tamaño anterior", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    const win = windowOf(os, osApps.notas);
    const before = await settled(win);
    await win.getByRole("button", { name: osCopy.windowZoom }).click();
    await expect(win).toHaveAttribute("data-max", "");
    // Ampliar y restaurar se animan (FLIP desde la caja anterior): se mide con la ventana ya quieta.
    const max = await settled(win);
    const viewport = page.viewportSize();
    expect(Math.round(max.width)).toBe(viewport?.width);
    expect(max.height).toBeGreaterThan(before.height);
    await win.getByRole("button", { name: osCopy.windowRestore }).click();
    await expect(win).not.toHaveAttribute("data-max", "");
    const back = await settled(win);
    expect(Math.round(back.width)).toBe(Math.round(before.width));
    expect(Math.round(back.x)).toBe(Math.round(before.x));

    const bar = await bounds(win.locator(".os-titlebar"));
    await page.mouse.dblclick(bar.x + bar.width - 100, bar.y + bar.height / 2);
    await expect(win).toHaveAttribute("data-max", "");
    expect(Math.round((await settled(win)).width)).toBe(viewport?.width);
  });

  test("los iconos del escritorio, los avisos, la primera ventana y el dock no se tapan", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    const win = windowOf(os, osApps.notas);
    const box = await settled(win);
    // Los dos avisos de bienvenida, ya quietos (entran deslizándose; se van solos a los 9 s).
    const notices = os.locator(".os-notice");
    await expect(notices).toHaveCount(2, { timeout: 8_000 });
    await notices.evaluateAll((els) => Promise.all(els.flatMap((el) => el.getAnimations().map((a) => a.finished.catch(() => undefined)))));
    type Box = { x: number; y: number; width: number; height: number };
    const boxes = async (loc: Locator) => Promise.all((await loc.all()).map(bounds));
    const meet = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const icons = await boxes(os.locator(".os-desk-icon"));
    const banners = await boxes(notices);
    const dock = await bounds(os.locator(".os-dock"));
    expect(icons).toHaveLength(3);
    for (const icon of icons) {
      for (const banner of banners) expect(meet(icon, banner), "un aviso tapa un icono").toBe(false);
      expect(meet(icon, box), "la ventana tapa un icono").toBe(false);
    }
    for (const banner of banners) expect(meet(banner, box), "un aviso tapa la ventana").toBe(false);
    expect(meet(banners[0]!, banners[1]!), "los avisos se montan").toBe(false);
    expect(meet(box, dock), "la ventana tapa el dock").toBe(false);
  });

  test("el Centro de Control cambia el tema, el fondo, el brillo y «No molestar»; Esc o un clic fuera lo cierran y se recuerda", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    const notas = windowOf(os, osApps.notas);
    await settled(notas);
    await expect(os.locator(".os-notice")).toHaveCount(2, { timeout: 8_000 });
    const toggle = os.getByRole("button", { name: osCopy.controlCenter });
    const cc = os.getByRole("dialog", { name: osCopy.controlCenter });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(cc).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    // El foco entra en el panel.
    await expect(cc.getByRole("switch", { name: osCopy.ccDark })).toBeFocused();
    // Mientras está abierto, los avisos no asoman por detrás.
    await expect(os.locator(".os-notices")).toBeHidden();

    // Modo oscuro: el interruptor cambia el escritorio entero.
    const wasNight = (await os.getAttribute("data-night")) !== null;
    await cc.getByRole("switch", { name: osCopy.ccDark }).click();
    await expect(cc.getByRole("switch", { name: osCopy.ccDark })).toHaveAttribute("aria-checked", String(!wasNight));
    if (wasNight) await expect(os).not.toHaveAttribute("data-night", "");
    else await expect(os).toHaveAttribute("data-night", "");

    // Fondo: el radio de las dunas lo pinta.
    const wallpaper = os.locator(".os-wallpaper");
    await expect(wallpaper).toHaveAttribute("data-wallpaper", "cordillera");
    await cc.getByRole("radio", { name: osCopy.wallpapers.dunas }).check();
    await expect(wallpaper).toHaveAttribute("data-wallpaper", "dunas");
    await expect(wallpaper.locator("canvas")).toHaveCount(1);

    // Brillo: al bajarlo, el velo negro cubre la pantalla sin atrapar clics.
    const veil = os.locator(".os-brightness");
    expect(Number(await veil.evaluate((el) => getComputedStyle(el).opacity))).toBe(0);
    await cc.getByRole("slider", { name: osCopy.ccBrightness }).fill("50");
    await expect.poll(async () => Number(await veil.evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.3);
    expect(await veil.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");

    // «No molestar»: se van los avisos y la barra lo indica.
    await cc.getByRole("switch", { name: osCopy.ccDnd }).click();
    await expect(os.locator(".os-notice")).toHaveCount(0);
    await expect(os.getByRole("img", { name: osCopy.dndOn })).toBeVisible();

    // Esc cierra solo el panel (no la ventana ni el escritorio) y el foco vuelve al botón de la barra.
    await page.keyboard.press("Escape");
    await expect(cc).toHaveCount(0);
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(notas).toBeVisible();
    await expect(os).toBeVisible();

    // Un clic fuera también lo cierra.
    await toggle.click();
    await expect(cc).toBeVisible();
    await notas.locator(".os-titlebar").click({ position: { x: 400, y: 10 } });
    await expect(cc).toHaveCount(0);
    await expect(notas).toBeVisible();

    // Lo elegido se recuerda al volver.
    await page.reload();
    const again = page.getByRole("dialog", { name: osCopy.dialogAria });
    await expect(again).toBeVisible();
    await expect(again.locator(".os-wallpaper")).toHaveAttribute("data-wallpaper", "dunas");
    await expect(again.getByRole("img", { name: osCopy.dndOn })).toBeVisible();
    expect(Number(await again.locator(".os-brightness").evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.3);
    // Los avisos de bienvenida llegan a los 0,9 s y a los 2,8 s: con «No molestar» no llega ninguno.
    await page.waitForTimeout(3_200);
    await expect(again.locator(".os-notice")).toHaveCount(0);
  });

  test("Esc cierra lo de encima (búsqueda, menú, ventana) y, sin nada, sale: y sigue funcionando tras cerrar la última ventana", async ({ page }) => {
    const os = await enter(page, "&app=proyectos");
    await page.keyboard.press("Control+k");
    const search = os.getByRole("combobox").or(os.locator(".os-spot input"));
    await expect(search.first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(os.locator(".os-spot")).toHaveCount(0);
    await expect(windowOf(os, osApps.proyectos)).toBeVisible();

    await os.getByRole("menuitem", { name: osCopy.menuHelp }).click();
    await expect(os.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(os.getByRole("menu")).toHaveCount(0);
    await expect(windowOf(os, osApps.proyectos)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(windowOf(os, osApps.proyectos)).toHaveCount(0);
    await expect(os).toBeVisible();
    // Sin ventanas el foco no se pierde en <body>: Esc y Ctrl K siguen llegando.
    await page.keyboard.press("Control+k");
    await expect(os.locator(".os-spot")).toBeVisible();
    await page.keyboard.press("Escape");
    await Promise.all([page.waitForURL((u) => !u.search.includes("escritorio")), page.keyboard.press("Escape")]);
    await expect(page.getByRole("dialog", { name: osCopy.dialogAria })).toHaveCount(0);
  });

  test("dos Esc seguidos cierran la ventana y salen (sin esperar a su animación); mantener Esc pulsado solo cierra una", async ({ page }) => {
    const os = await enter(page, "&app=notas");
    await dockItem(os, "correo").click();
    const notas = windowOf(os, osApps.notas);
    const correo = windowOf(os, osApps.correo);
    await expect(correo).toBeVisible();
    // Esc mantenido: el autorrepetido no cuenta, así que solo se cierra la de encima.
    await page.keyboard.down("Escape");
    await page.keyboard.down("Escape");
    await page.keyboard.down("Escape");
    await page.keyboard.up("Escape");
    await expect(correo).toHaveCount(0);
    await expect(notas).toBeVisible();
    await expect(os).toBeVisible();
    // Dos pulsaciones seguidas: la primera cierra Notas y la segunda sale, aunque la ventana aún se esté cerrando.
    await Promise.all([
      page.waitForURL((u) => !u.search.includes("escritorio")),
      (async () => {
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
      })(),
    ]);
  });

  test("Ctrl K busca apps, proyectos y acciones; Intro abre lo elegido", async ({ page }) => {
    const os = await enter(page, "&app=proyectos");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("term");
    await page.keyboard.press("Enter");
    await expect(windowOf(os, /zsh/)).toBeVisible();
    await expect(os.locator(".os-spot")).toHaveCount(0);
  });

  test("la Terminal recorre la carpeta personal, completa con Tab, recuerda con ↑ y abre apps y cambia el tema", async ({ page }) => {
    const os = await enter(page, "&app=terminal");
    const input = os.getByRole("textbox", { name: termCopy.inputAria });
    const log = os.getByRole("log", { name: termCopy.logAria });
    const run = async (cmd: string) => {
      await input.fill(cmd);
      await input.press("Enter");
    };
    await expect(input).toBeFocused();
    await run("cd proyectos");
    await run("ls");
    await expect(log).toContainText("campuscontrol/");
    await input.fill("cat campuscontrol/READ");
    await input.press("Tab");
    await expect(input).toHaveValue(/cat campuscontrol\/README\.md\s?/);
    await input.press("Enter");
    await expect(log).toContainText("CampusControl");
    await input.press("ArrowUp");
    await expect(input).toHaveValue(/README\.md/);
    await input.fill("");
    await run("zzz");
    await expect(log).toContainText("zsh:");
    await run("theme dark");
    await expect(os).toHaveAttribute("data-night", "");
    await run("theme light");
    await expect(os).not.toHaveAttribute("data-night", "");
    await run("open notas");
    await expect(windowOf(os, osApps.notas)).toBeVisible();
    await dockItem(os, "terminal").click();
    await run("exit");
    await expect(windowOf(os, /zsh/)).toHaveCount(0);
  });

  test("las órdenes con enlace dentro de la lista de proyectos se ejecutan al pulsarlas", async ({ page }) => {
    const os = await enter(page, "&app=terminal&cmd=projects");
    const log = os.getByRole("log", { name: termCopy.logAria });
    await expect(log).toContainText("campuscontrol");
    await log.getByRole("button", { name: "campuscontrol" }).click();
    await expect(windowOf(os, /CampusControl/)).toBeVisible();
  });

  test("con movimiento reducido no queda ninguna animación en curso al abrir", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", locale: "es-CO", viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await enter(page, "&app=proyectos");
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
    await ctx.close();
  });

  test("en inglés (?lang=en) los menús, el dock y la Terminal salen en inglés", async ({ page }) => {
    await page.goto("./?escritorio=1&app=terminal&lang=en");
    const os = page.locator("dialog.os-root[open]");
    await expect(os).toBeVisible();
    await expect(os.getByRole("menuitem", { name: "Window" })).toBeVisible();
    await expect(os.getByRole("menuitem", { name: "Help" })).toBeVisible();
    await expect(os.locator('[data-dock="proyectos"]')).toHaveAttribute("aria-label", /Projects/);
    const input = os.getByRole("textbox").first();
    await input.fill("help");
    await input.press("Enter");
    await expect(os.getByRole("log")).toContainText("Available commands");
  });
});

test.describe("Escritorio · teléfono", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "Estas pruebas son de la pantalla de inicio del teléfono");
  });

  test("es la pantalla de inicio de un móvil: siete apps, sin barra de menú y sin desbordar", async ({ page }) => {
    const os = await enter(page);
    await expect(os.locator(".os-app-grid .os-app")).toHaveCount(7);
    await expect(os.locator(".os-menubar")).toBeHidden();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra).toBeLessThanOrEqual(0);
    const small = await os.locator(".os-app-grid .os-app").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).length);
    expect(small).toBe(0);
  });

  test("abrir una app la lleva a toda la hoja; Atrás vuelve y la lista de notas abre su lectura", async ({ page }) => {
    const os = await enter(page);
    await os.getByRole("button", { name: osApps.notas }).first().click();
    const app = os.getByRole("region", { name: osApps.notas });
    await expect(app).toBeVisible();
    const list = os.getByRole("navigation", { name: notesCopy.listAria });
    await expect(list.locator('[aria-current="true"]')).toHaveCount(0);
    await list.locator(".os-note-item").nth(1).click();
    await expect(os.locator(".os-note-title")).toBeVisible();
    await os.locator(".os-note-back").click();
    await expect(list).toBeVisible();
    await os.locator(".os-phone-back").click();
    await expect(app).toHaveCount(0);
    await expect(os.locator(".os-app-grid")).toBeVisible();
  });

  test("Ajustes elige el fondo de pantalla (con su miniatura) y se ve en el inicio sin desbordar", async ({ page }) => {
    const os = await enter(page);
    const wallpaper = os.locator(".os-wallpaper");
    await expect(wallpaper).toHaveAttribute("data-wallpaper", "cordillera");
    await os.getByRole("button", { name: osApps.ajustes }).first().click();
    const app = os.getByRole("region", { name: osApps.ajustes });
    await expect(app).toBeVisible();
    await app.getByRole("button", { name: settingsCopy.wallpaper }).click();
    await app.getByRole("radio", { name: osCopy.wallpapers.valle }).check();
    await expect(wallpaper).toHaveAttribute("data-wallpaper", "valle");
    await expect(app.locator(".os-wall-choice[data-on] canvas")).toHaveCount(1);
    await os.locator(".os-phone-back").click();
    await expect(os.locator(".os-app-grid")).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra).toBeLessThanOrEqual(0);
  });

  test("Esc (el gesto atrás de Android) sube un nivel cada vez y, desde el inicio, sale", async ({ page }) => {
    const os = await enter(page);
    await os.getByRole("button", { name: osApps.proyectos }).first().click();
    await os.getByRole("button", { name: /CampusControl/ }).first().click();
    await expect(os.getByRole("region", { name: /CampusControl/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(os.getByRole("region", { name: osApps.proyectos })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(os.locator(".os-app-grid")).toBeVisible();
    await Promise.all([page.waitForURL((u) => !u.search.includes("escritorio")), page.keyboard.press("Escape")]);
  });

  test("la Terminal tiene órdenes rápidas táctiles y la salida cabe en la pantalla", async ({ page }) => {
    const os = await enter(page);
    await os.getByRole("button", { name: osApps.terminal }).first().click();
    await os.getByRole("group", { name: termCopy.quickAria }).getByRole("button", { name: "projects", exact: true }).click();
    const log = os.getByRole("log", { name: termCopy.logAria });
    await expect(log).toContainText("campuscontrol");
    const sobra = await log.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(sobra).toBeLessThanOrEqual(1);
    const input = os.getByRole("textbox", { name: termCopy.inputAria });
    expect(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  });

  test("el correo valida los campos vacíos y sus campos no hacen zoom en iOS (16 px)", async ({ page }) => {
    const os = await enter(page);
    await os.getByRole("button", { name: osApps.correo }).first().click();
    const sizes = await os.locator(".os-mail input, .os-mail textarea").evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(sizes).toHaveLength(3);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16);
    await os.getByRole("button", { name: mailCopy.send }).click();
    await expect(os.locator(".os-field-err").first()).toBeVisible();
    await expect(os.getByText(profile.email)).toBeVisible();
  });

  test("«Salir» vuelve a la escena", async ({ page }) => {
    const os = await enter(page);
    await Promise.all([page.waitForURL((u) => !u.search.includes("escritorio")), os.getByRole("button", { name: osCopy.leaveShort }).click()]);
    await expect(page.getByRole("dialog", { name: osCopy.dialogAria })).toHaveCount(0);
  });
});

test.describe("Escritorio · desde el hero clásico", () => {
  // Sin la escena 3D (`?escena=0`: no hay WebGL, el equipo va justo o el visitante la apagó) el computador no está en pantalla:
  // el hero ofrece una entrada discreta al escritorio para que nadie se quede sin él.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("portafolio.skip-intro", "1"));
  });

  test("«Abrir el escritorio» lo abre; dos Esc salen (cierran la ventana y luego el escritorio) y el foco vuelve al botón", async ({ page }) => {
    await page.goto("./?escena=0");
    const open = page.getByRole("button", { name: heroCopy.openDesktop });
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const os = page.getByRole("dialog", { name: osCopy.dialogAria });
    await expect(os).toBeVisible();
    await page.keyboard.press("Escape"); // la ventana de Proyectos (en teléfono, sube a la pantalla de inicio)
    await page.keyboard.press("Escape"); // sin nada encima, sale
    await expect(os).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test("en inglés la entrada dice «Open the desktop»", async ({ page }) => {
    await page.goto("./?escena=0&lang=en");
    await expect(page.getByRole("button", { name: uiEn.heroCopy.openDesktop })).toBeVisible();
  });
});
