import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRoute, contentBounds } from "../src/buddy/route-geometry.ts";
import type { SectionBox } from "../src/buddy/route-geometry.ts";

const W = 1918;

test("los carriles se abren a los lados del contenido, no de la escena a sangre", () => {
  // El hero 3D va de borde a borde; las demás secciones son `.shell` de 72rem centradas.
  const boxes = [
    { left: 0, right: W },
    { left: 383, right: 1535 },
    { left: 383, right: 1535 },
  ];
  assert.deepEqual(contentBounds(boxes, W, 192), { left: 383, right: 1535 });
});

test("sin ninguna sección con márgenes, carriles del ancho mínimo", () => {
  assert.deepEqual(contentBounds([{ left: 0, right: W }], W, 192), { left: 192, right: W - 192 });
  assert.deepEqual(contentBounds([], W, 192), { left: 192, right: W - 192 });
});

test("tras un hero a sangre la ruta baja recta por el mismo carril y el primer cruce queda entre secciones normales", () => {
  const sections: SectionBox[] = [
    { id: "inicio", top: 0, bottom: 900, bleed: true },
    { id: "sobre-mi", top: 900, bottom: 2600 },
    { id: "stack", top: 2600, bottom: 4000 },
    { id: "proyectos", top: 4000, bottom: 5600 },
  ];
  const route = buildRoute(sections, { left: 191, right: 1727, amp: 40 }, 648);
  assert.ok(route);
  // «Inicio» y «Sobre mí» en el carril derecho; luego se alterna.
  assert.deepEqual(route.stations.map((s) => s.side), ["right", "right", "left", "right"]);
  // Ningún cruce pasa por la escena: todos empiezan por debajo de ella.
  assert.equal(route.crossings.length, 2);
  for (const [a, b] of route.crossings) {
    for (let i = 0; i < route.len.length; i++) {
      if (route.len[i]! < a || route.len[i]! > b) continue;
      assert.ok(route.y[i]! > 900, `punto de cruce en y=${route.y[i]} sobre la escena`);
    }
  }
  // Entre el hero y «Sobre mí» no hay voltereta.
  for (let i = 0; i < route.len.length && route.len[i]! <= route.stations[1]!.len; i++) assert.equal(route.flip[i], 0);
});

test("con un hero normal el cruce sigue en el hueco entre secciones", () => {
  const sections: SectionBox[] = [
    { id: "inicio", top: 0, bottom: 900 },
    { id: "sobre-mi", top: 900, bottom: 2600 },
  ];
  const route = buildRoute(sections, { left: 96, right: 1344, amp: 20 }, 648);
  assert.ok(route);
  const [a] = route.crossings[0]!;
  const start = route.len.findIndex((l) => l >= a);
  assert.ok(route.y[start]! < 900, "el cruce de un hero normal empieza dentro de su padding inferior");
});
