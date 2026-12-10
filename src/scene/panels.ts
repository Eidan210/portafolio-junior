/**
 * Ventanas de la escena: Proyectos y Acerca de mí (las dos pantallas del escritorio, cada una con su zona pulsable en 3D),
 * Cómo trabajo y Contacto, que se abren desde la barra de tareas. `Origin` es el punto de la pantalla de donde nace una ventana y adonde vuelve
 * al minimizarse (el icono del dock o la pantalla pulsada).
 */
/** Las ventanas del dock: `laptop` es «Cómo trabajo» (el id se queda: lo usan el dock, el CSS y las pruebas). */
export type PanelId = "monitor" | "laptop" | "tablet" | "contact";

export type Origin = { x: number; y: number };

/** Centro de un elemento en el viewport, o null si no hay elemento. */
export function centerOf(el: Element | null | undefined): Origin | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
