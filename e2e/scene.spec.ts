import { devices, expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { profile } from "../src/data/profile";
import { osApps, osCopy } from "../src/data/os-copy";
import { buddyUiCopy, dockCopy, heroCopy, sceneCopy } from "../src/data/ui";

/**
 * Escena 3D del hero (`src/scene`). Un render por software cuenta como «sin GPU» y el hero cae al clásico, así que estas
 * pruebas arrancan Chrome con SwiftShader (WebGL por software) y fuerzan la escena con `?escena=1`; la prueba de la
 * detección usa el mismo navegador sin el parámetro.
 */
// `launchOptions` solo puede ir a nivel de archivo (fuerza un worker nuevo): aplica a todo lo que sigue.
test.use({
  launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
});

/**
 * El escritorio y el teléfono de la escena corren aquí, uno detrás de otro, en su propio proyecto de un solo worker
 * (`escena` en playwright.config.ts). Dos Chrome con SwiftShader a la vez se reparten la CPU del runner y alguno dejaba
 * de pintar cuadros durante decenas de segundos: un clic esperaba para siempre a que el icono del dock «se quedara
 * quieto», el scroll suave hasta #proyectos no avanzaba y el interruptor del hero agotaba el tiempo.
 * `defaultBrowserType` no se puede cambiar dentro de un grupo: los dos usan el mismo Chrome del proyecto.
 */
const { defaultBrowserType: _desktopBrowser, ...desktop } = devices["Desktop Chrome"];
const { defaultBrowserType: _phoneBrowser, ...phone } = devices["Pixel 7"];
const DEVICES = [
  { name: "escritorio", use: { ...desktop, viewport: { width: 1440, height: 900 } } },
  { name: "movil", use: phone },
];

for (const device of DEVICES) {
  test.describe(`Escena 3D del hero [${device.name}]`, () => {
    test.use(device.use);

    // El render por software tarda: la primera carga de la escena (three.js + sprites) puede pasar de los 10 s por defecto.
    test.setTimeout(120_000);

    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem("portafolio.skip-intro", "1");
        } catch {
          /* sin sessionStorage */
        }
      });
    });

    const ready = (page: Page) => expect(page.locator(".scene-stage[data-ready]")).toBeAttached({ timeout: 90_000 });

    test("en escritorio, la ruta camina a los lados del contenido: Clawd y las paradas caben en pantalla y la ruta baja recta desde la escena", async ({ page, isMobile }) => {
      test.skip(isMobile);
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      await page.getByRole("button", { name: heroCopy.exploreFreely }).first().click();

      // La escena va de borde a borde: antes los carriles se medían con ella y caían en x = 0 y x = ancho, con Clawd y los
      // rótulos de las paradas cortados por la mitad.
      const labels = page.locator(".station-label");
      await expect(labels).toHaveCount(6); // 5 paradas + la meta
      const width = await page.evaluate(() => window.innerWidth);
      const boxes = await labels.evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { left: r.left, right: r.right, center: (r.left + r.right) / 2 };
        }),
      );
      for (const b of boxes) {
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(width);
      }
      const walker = page.getByRole("button", { name: buddyUiCopy.openMenu });
      await expect
        .poll(async () => {
          const b = await walker.boundingBox();
          return b ? b.x >= 0 && b.x + b.width <= width : false;
        })
        .toBe(true);
      // «Inicio» y «Sobre mí» comparten carril: la ruta no cruza la escena de lado a lado por debajo del dock.
      expect(Math.abs(boxes[0]!.center - boxes[1]!.center)).toBeLessThan(12);
    });

    test("con la escena forzada, el hero es un canvas 3D con la presentación en una ventana y dos pantallas pulsables", async ({ page }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      await expect(page.locator("section#inicio.scene-hero")).toBeVisible();
      const size = await page.locator(".scene-canvas").evaluate((c: HTMLCanvasElement) => ({ w: c.clientWidth, h: c.clientHeight }));
      expect(size.w).toBeGreaterThan(300);
      expect(size.h).toBeGreaterThan(300);
      // El texto del hero (el mismo de siempre) vive en la ventana de vidrio.
      await expect(page.locator(".scene-card").getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".scene-card").getByRole("link", { name: /CV/ })).toBeVisible();
      for (const label of [sceneCopy.monitorLabel, sceneCopy.tabletLabel]) {
        await expect(page.getByRole("button", { name: label })).toBeEnabled();
      }
      // Solo las dos pantallas del puesto: la mesa ya no lleva portátil.
      await expect(page.locator(".scene-spot")).toHaveCount(2);
    });

    test("pulsar el monitor entra al escritorio con Proyectos abierto; Esc cierra la app, otro Esc sale y devuelve el foco", async ({ page, isMobile }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      const spot = page.getByRole("button", { name: sceneCopy.monitorLabel });
      await spot.click();
      const os = page.getByRole("dialog", { name: osCopy.dialogAria });
      await expect(os).toBeVisible();
      // En escritorio la app es una ventana; en teléfono, una pantalla a toda la hoja.
      const app = os.getByRole(isMobile ? "region" : "group", { name: osApps.proyectos });
      await expect(app).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(app).toHaveCount(0);
      await expect(os).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(os).toBeHidden();
      await expect(spot).toBeFocused();
    });

    test("la ventana de Proyectos lleva a la sección real y se cierra", async ({ page }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      await page.locator('.dock-tile[data-dock="monitor"]').click();
      const win = page.getByRole("dialog", { name: sceneCopy.monitorTitle });
      await win.getByRole("link", { name: sceneCopy.seeAllProjects }).click();
      await expect(win).toBeHidden();
      await expect(page).toHaveURL(/#proyectos$/);
      await expect(page.locator("#proyectos")).toBeInViewport();
    });

    test("cada icono del dock abre su propia ventana de la escena", async ({ page }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      for (const [id, title] of [
        ["laptop", sceneCopy.laptopTitle],
        ["tablet", sceneCopy.tabletTitle],
      ] as const) {
        await page.locator(`.dock-tile[data-dock="${id}"]`).click();
        const win = page.getByRole("dialog", { name: title });
        await expect(win).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(win).toBeHidden();
      }
    });

    test("la pantalla vertical entra al escritorio con Notas, y «Cómo trabajo» lo abre con la Terminal (por el monitor)", async ({ page, isMobile }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      const os = page.getByRole("dialog", { name: osCopy.dialogAria });
      await page.getByRole("button", { name: sceneCopy.tabletLabel }).click();
      await expect(os).toBeVisible();
      await expect(os.getByRole(isMobile ? "region" : "group", { name: osApps.notas })).toBeVisible();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(os).toBeHidden();
      // La ventana «Cómo trabajo» del dock no tiene pantalla propia en la escena: entra por el monitor principal.
      await page.locator('.dock-tile[data-dock="laptop"]').click();
      const win = page.getByRole("dialog", { name: sceneCopy.laptopTitle });
      await win.getByRole("button", { name: sceneCopy.openDesktop }).click();
      await expect(os).toBeVisible();
      await expect(os.getByRole(isMobile ? "region" : "group", { name: /zsh/ })).toBeVisible();
    });

    test("la ventana de la escena ofrece «Abrir el escritorio» y entra a él", async ({ page }) => {
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      await page.locator('.dock-tile[data-dock="monitor"]').click();
      const win = page.getByRole("dialog", { name: sceneCopy.monitorTitle });
      await win.getByRole("button", { name: sceneCopy.openDesktop }).click();
      await expect(win).toBeHidden();
      await expect(page.getByRole("dialog", { name: osCopy.dialogAria })).toBeVisible();
    });

    test("la barra de tareas lleva las cuatro ventanas y los enlaces de Eidan", async ({ page, isMobile }) => {
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      const dock = page.getByRole("group", { name: dockCopy.aria });
      await expect(dock).toBeVisible();
      // En un teléfono estrecho caben menos iconos: con LinkedIn, la ventana de Contacto cede su sitio (ya está en Gmail y LinkedIn).
      const windows = [sceneCopy.monitorTitle, sceneCopy.laptopTitle, sceneCopy.tabletTitle, ...(isMobile && profile.linkedin ? [] : [sceneCopy.contactTitle])];
      for (const title of windows) {
        await expect(dock.getByRole("button", { name: dockCopy.openWindow(title) })).toBeVisible();
      }
      await expect(dock.locator('a[data-social="github"]')).toHaveAttribute("href", /github\.com/);
      await expect(dock.locator('a[data-social="gmail"]')).toHaveAttribute("href", /mail\.google\.com|^mailto:/);
      // El CV cede su sitio al interruptor día/noche en teléfonos estrechos (ya está en la ficha y en la isla).
      if (isMobile) await expect(dock.locator('a[data-social="cv"]')).toHaveCount(0);
      else await expect(dock.locator('a[data-social="cv"]')).toHaveAttribute("download", "");
      // LinkedIn solo aparece cuando el perfil trae su dirección (hoy no hay: sin icono que no lleve a ninguna parte).
      await expect(dock.locator('a[data-social="linkedin"]')).toHaveCount(profile.linkedin ? 1 : 0);
    });

    test("el interruptor día/noche del dock cambia la escena, queda pulsado y se recuerda al recargar", async ({ page }) => {
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      const toggle = page.locator('.dock-tile[data-dock="night"]');
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
      await page.reload();
      await ready(page);
      await expect(page.locator('.dock-tile[data-dock="night"]')).toHaveAttribute("aria-pressed", "true");
      await page.locator('.dock-tile[data-dock="night"]').click();
      await expect(page.locator('.dock-tile[data-dock="night"]')).toHaveAttribute("aria-pressed", "false");
    });

    test("las ventanas nacen del dock: minimizar deja un puntito en su icono y el icono la vuelve a abrir", async ({ page }) => {
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      const tile = page.locator('.dock-tile[data-dock="laptop"]');
      await tile.click();
      const win = page.getByRole("dialog", { name: sceneCopy.laptopTitle });
      await expect(win).toBeVisible();
      await expect(tile).toHaveAttribute("data-running", "");

      await win.getByRole("button", { name: sceneCopy.minimize }).click();
      await expect(win).toBeHidden();
      // Minimizada: el puntito sigue y el icono lo dice a quien no lo ve.
      await expect(tile).toHaveAttribute("data-running", "");
      await expect(tile).toHaveAttribute("aria-label", new RegExp(dockCopy.minimizedAria));

      await tile.click();
      await expect(win).toBeVisible();
      await win.getByRole("button", { name: sceneCopy.close }).first().click();
      await expect(win).toBeHidden();
      await expect(tile).not.toHaveAttribute("data-running", "");
    });

    test("el semáforo verde agranda la ventana para ver más filas y vuelve a su tamaño", async ({ page, isMobile }) => {
      test.skip(isMobile, "En móvil la ventana ya es una hoja casi a pantalla completa");
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      await page.locator('.dock-tile[data-dock="monitor"]').click();
      const win = page.getByRole("dialog", { name: sceneCopy.monitorTitle });
      await expect(win.locator(".scene-row")).toHaveCount(5);
      await win.getByRole("button", { name: sceneCopy.maximize }).click();
      await expect(win.locator(".scene-window")).toHaveClass(/is-max/);
      await expect(win.locator(".scene-row")).toHaveCount(8);
      await win.getByRole("button", { name: sceneCopy.restore }).click();
      await expect(win.locator(".scene-row")).toHaveCount(5);
    });

    test("el semáforo de la ficha la guarda en el dock y su icono la trae de vuelta", async ({ page }) => {
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      const card = page.locator(".scene-card");
      await expect(card).not.toHaveAttribute("data-hidden", "");
      await page.getByRole("button", { name: sceneCopy.hideCardAria }).click();
      await expect(card).toHaveAttribute("data-hidden", "");
      // Oculta de verdad: ni se enfoca ni se lee mientras está guardada.
      await expect(card).toHaveAttribute("inert", "");
      const back = page.getByRole("button", { name: sceneCopy.showCard });
      await expect(back).toBeFocused();
      await back.click();
      await expect(card).not.toHaveAttribute("data-hidden", "");
      await expect(card).toBeFocused();
      await expect(page.getByRole("button", { name: sceneCopy.showCard })).toHaveCount(0);
    });

    test("al elegir «Explorar libremente» Clawd se levanta de la silla y la burbuja del hero desaparece", async ({ page }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      await expect(page.locator(".scene-bubble")).toBeVisible();
      await page.getByRole("button", { name: "Explorar libremente" }).click();
      await expect(page.locator(".scene-bubble")).toHaveCount(0);
      // En escritorio queda el aviso de que Clawd salió; en móvil el aviso se oculta para dar sitio a la escena.
      await expect(page.locator(".scene-away")).toHaveCount(1);
    });

    test("en una ventana muy baja (móvil en horizontal) Clawd no se va solo al cargar y la ventana de presentación cabe entera", async ({ page }) => {
      // La burbuja queda bajo el pliegue desde el primer pintado: eso no cuenta como «salir de pantalla».
      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto("./?escena=1&q=baja");
      await ready(page);
      await page.waitForTimeout(1200);
      await expect(page.locator(".scene-bubble")).toHaveCount(1);
      await expect(page.locator(".scene-away")).toHaveCount(0);
      const sobra = await page.locator(".scene-card-body").evaluate((b) => b.scrollHeight - b.clientHeight);
      expect(sobra).toBeLessThanOrEqual(1);
    });

    test("durante el hero el carril del móvil se atenúa y vuelve al salir de la escena", async ({ page }) => {
      await page.goto("./?escena=1&q=media");
      await ready(page);
      await expect(page.locator("html")).toHaveAttribute("data-scene-view", "1");
      await page.evaluate(() => window.scrollTo(0, document.querySelector("#sobre-mi")?.getBoundingClientRect().top ?? 1200));
      await expect(page.locator("html")).not.toHaveAttribute("data-scene-view", /.*/);
    });

    test("el interruptor «Clawd en 3D» del hero apaga la escena (vuelve el hero clásico) y se recuerda", async ({ page, isMobile }) => {
      test.skip(isMobile, "En móvil el interruptor está en el menú de Buddy, que aún no está acoplado en el hero");
      await page.goto("./?escena=1&q=media");
      await ready(page);
      await page.getByRole("switch", { name: /Clawd en 3D/ }).click();
      await expect(page.locator(".scene-hero")).toHaveCount(0);
      await expect(page.locator("section#inicio h1#hero-title")).toBeVisible();
      await page.reload();
      await expect(page.locator(".scene-hero")).toHaveCount(0);
    });

    test("con la preferencia apagada o con ?escena=0 el hero es el clásico", async ({ page }) => {
      await page.goto("./?escena=0");
      await expect(page.locator("section#inicio h1#hero-title")).toBeVisible();
      await expect(page.locator(".scene-hero")).toHaveCount(0);

      await page.evaluate(() => localStorage.setItem("buddy.3d", "false"));
      await page.goto("./?escena=1");
      await expect(page.locator("section#inicio h1#hero-title")).toBeVisible();
      await expect(page.locator(".scene-hero")).toHaveCount(0);
    });

    test("un render por software (SwiftShader) se detecta y no monta la escena sin ?escena=1", async ({ page }) => {
      await page.goto("./");
      await expect(page.locator("section#inicio h1#hero-title")).toBeVisible();
      await expect(page.locator(".scene-hero")).toHaveCount(0);
    });

    test.describe("con movimiento reducido", () => {
      test.use({ reducedMotion: "reduce" });

      test("la escena se dibuja quieta y sus pantallas siguen siendo pulsables", async ({ page }) => {
        await page.goto("./?escena=1&q=media");
        await ready(page);
        await page.getByRole("button", { name: sceneCopy.tabletLabel }).click();
        await expect(page.getByRole("dialog", { name: osCopy.dialogAria })).toBeVisible();
      });
    });
  });
}
