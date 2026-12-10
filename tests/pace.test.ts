import test from "node:test";
import assert from "node:assert/strict";
import { paceDue, paceStep } from "../src/scene/pace.ts";

const hz = (n: number) => 1000 / n;

test("paso por frecuencia de pantalla: cerca de 60 cuadros por segundo y siempre un número entero de refrescos", () => {
  assert.equal(paceStep(hz(60)), 1);
  assert.equal(paceStep(hz(75)), 1);
  assert.equal(paceStep(hz(90)), 1);
  assert.equal(paceStep(hz(100)), 1);
  assert.equal(paceStep(hz(120)), 2);
  assert.equal(paceStep(hz(144)), 2);
  assert.equal(paceStep(hz(165)), 3);
  assert.equal(paceStep(hz(240)), 4);
  assert.equal(paceStep(0), 1);
  assert.equal(paceStep(Number.NaN), 1);
});

/** Simula `requestAnimationFrame` a `refreshHz` durante un segundo y cuenta los cuadros dibujados. */
const drawnPerSecond = (refreshHz: number, everyNthRefresh = 1) => {
  const r = hz(refreshHz);
  let last = -1;
  let drawn = 0;
  for (let i = 0; i * r < 1000; i += everyNthRefresh) {
    const now = i * r;
    if (paceDue(now, last, r)) {
      last = now;
      drawn++;
    }
  }
  return drawn;
};

test("en 144 Hz se dibuja uno de cada dos refrescos (72 por segundo)", () => {
  assert.equal(drawnPerSecond(144), 72);
});

test("en 60 Hz se dibujan todos", () => {
  assert.equal(drawnPerSecond(60), 60);
});

test("si la GPU no llega y los refrescos ya vienen espaciados, no se salta ninguno", () => {
  // Pantalla de 144 Hz, pero el navegador solo da una llamada cada 3 refrescos (48 por segundo): se dibujan las 48.
  assert.equal(drawnPerSecond(144, 3), 48);
});

test("el primer cuadro siempre se dibuja y el ruido de las marcas de tiempo no salta cuadros", () => {
  const r = hz(144);
  assert.equal(paceDue(0, -1, r), true);
  // Medio milisegundo antes de los dos refrescos justos: sigue tocando.
  assert.equal(paceDue(2 * r - 0.5, 0, r), true);
  // Un solo refresco después: todavía no.
  assert.equal(paceDue(r + 0.3, 0, r), false);
});
