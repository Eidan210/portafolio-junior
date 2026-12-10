import test from "node:test";
import assert from "node:assert/strict";
import { createGovernor } from "../src/scene/governor.ts";

const feed = (g: ReturnType<typeof createGovernor>, interval: number, ms: number, expected = 1000 / 60) => {
  const changes: number[] = [];
  for (let t = 0; t < ms; t += interval) {
    const r = g.sample(interval, expected);
    if (r != null) changes.push(r);
  }
  return changes;
};

test("a ritmo, la densidad no se toca", () => {
  const g = createGovernor({ max: 2, min: 1 });
  assert.deepEqual(feed(g, 1000 / 60, 30_000), []);
  assert.equal(g.ratio, 2);
});

test("un tirón suelto no baja la resolución", () => {
  const g = createGovernor({ max: 2, min: 1 });
  feed(g, 1000 / 60, 2000);
  assert.equal(g.sample(120, 1000 / 60), null);
  assert.deepEqual(feed(g, 1000 / 60, 3000), []);
  assert.equal(g.ratio, 2);
});

test("con lentitud sostenida baja por escalones sin pasar del mínimo", () => {
  const g = createGovernor({ max: 2, min: 1 });
  const changes = feed(g, 1000 / 30, 20_000);
  assert.deepEqual(changes, [1.6, 1.28, 1]);
  assert.equal(g.ratio, 1);
});

test("con holgura larga vuelve a subir, sin pasar de la densidad de la pantalla", () => {
  const g = createGovernor({ max: 2, min: 1 });
  feed(g, 1000 / 30, 2600);
  assert.equal(g.ratio, 1.6);
  const up = feed(g, 1000 / 60, 30_000);
  assert.deepEqual(up, [2]);
  assert.equal(g.ratio, 2);
});

test("si tras subir vuelve a ir lento enseguida, ese escalón queda vetado", () => {
  const g = createGovernor({ max: 2, min: 1 });
  feed(g, 1000 / 30, 2600); // baja a 1,6
  feed(g, 1000 / 60, 11_500); // sube a 2
  assert.equal(g.ratio, 2);
  feed(g, 1000 / 30, 2600); // vuelve a ir lento: baja y veta el 2
  assert.equal(g.ratio, 1.6);
  feed(g, 1000 / 60, 60_000);
  assert.equal(g.ratio, 1.6);
});

test("los huecos enormes (pestaña oculta) y los datos inválidos se ignoran", () => {
  const g = createGovernor({ max: 2, min: 1 });
  for (let i = 0; i < 100; i++) assert.equal(g.sample(1000, 1000 / 60), null);
  assert.equal(g.sample(Number.NaN, 16), null);
  assert.equal(g.sample(16, 0), null);
  assert.equal(g.ratio, 2);
});

test("en una pantalla de densidad 1 no hay a dónde bajar", () => {
  const g = createGovernor({ max: 1, min: 1 });
  assert.deepEqual(feed(g, 1000 / 20, 20_000), []);
});
