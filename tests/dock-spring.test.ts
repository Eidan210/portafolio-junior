import test from "node:test";
import assert from "node:assert/strict";
import { dockLayout, dockWave, springSettled, springStep, type DockItem, type Spring } from "../src/lib/dockSpring.ts";

const run = (s: Spring, target: number, hz: number, seconds: number, omega: number) => {
  let cur = s;
  let max = cur.x;
  for (let t = 0; t < seconds; t += 1 / hz) {
    cur = springStep(cur, target, 1 / hz, omega);
    max = Math.max(max, cur.x);
  }
  return { cur, max };
};

test("el muelle llega a su destino sin pasarse y en el mismo tiempo a 30, 60 y 144 Hz", () => {
  const at = [30, 60, 144].map((hz) => run({ x: 0, v: 0 }, 1, hz, 0.2, 30).cur.x);
  for (const x of at) assert.ok(x > 0.9 && x <= 1, `x=${x}`);
  assert.ok(Math.abs((at[0] ?? 0) - (at[2] ?? 0)) < 0.05);
  assert.ok(run({ x: 0, v: 0 }, 1, 60, 2, 30).max <= 1 + 1e-9);
});

test("con un salto de tiempo grande (pestaña que vuelve) se queda en el destino", () => {
  const s = springStep({ x: 0, v: 5 }, 1, 10, 30);
  assert.ok(springSettled(s, 1));
});

test("dt nulo o inválido no mueve el muelle", () => {
  const s = { x: 0.3, v: 1 };
  assert.deepEqual(springStep(s, 1, 0, 30), s);
  assert.deepEqual(springStep(s, 1, Number.NaN, 30), s);
});

const row: DockItem[] = [0, 1, 2, 3].map((i) => ({ left: i * 60, w: 50, h: 50, icon: true }));

test("la ola es 1 bajo el puntero, 0 a la distancia de alcance y nunca crece un separador", () => {
  const w = dockWave([...row, { left: 240, w: 1, h: 30, icon: false }], 25, 150);
  assert.equal(w[0], 1);
  assert.ok((w[1] ?? 0) > (w[2] ?? 0));
  assert.equal(w[4], 0);
  assert.equal(dockWave(row, 1000, 150).every((x) => x === 0), true);
  assert.equal(dockWave(row, 25, 150, 0.5)[0], 0.5);
});

test("sin ola el dock queda tal cual", () => {
  const f = dockLayout(row, [0, 0, 0, 0], 1.6, 10);
  assert.equal(f.extra, 0);
  assert.equal(f.rise, 0);
  for (const p of f.poses) assert.deepEqual(p, { dx: 0, lift: 0, s: 1 });
});

test("al agrandar, los iconos no se pisan y el conjunto crece igual por los dos lados", () => {
  const waves = dockWave(row, 85, 150);
  const f = dockLayout(row, waves, 1.6, 10);
  const boxes = row.map((it, i) => {
    const p = f.poses[i]!;
    const c = it.left + it.w / 2 + p.dx;
    return [c - (it.w * p.s) / 2, c + (it.w * p.s) / 2] as const;
  });
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i]![0] - boxes[i - 1]![1] > 9.99, "hueco de 10 px respetado");
  const left = boxes[0]![0];
  const right = boxes[boxes.length - 1]![1];
  assert.ok(Math.abs(-left - (right - 230)) < 1e-6, "crece lo mismo a cada lado");
  assert.ok(Math.abs(right - left - 230 - f.extra) < 1e-6);
  assert.ok(f.rise > 0);
});
