import assert from "node:assert/strict";
import { test } from "node:test";
import { ellipsoid, field, polygonize, roundCone, smin } from "../src/scene/sdf.ts";
import type { Polygon } from "../src/scene/sdf.ts";

/** Cada arista de una malla cerrada y bien orientada la comparten dos triángulos, uno en cada sentido. */
function assertClosed(m: Polygon) {
  const seen = new Map<string, number>();
  for (let t = 0; t < m.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = m.index[t + e] ?? 0;
      const b = m.index[t + ((e + 1) % 3)] ?? 0;
      const key = `${a}>${b}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  for (const [key, n] of seen) {
    assert.equal(n, 1, `arista dirigida repetida ${key}`);
    const [a, b] = key.split(">");
    assert.equal(seen.get(`${b}>${a}`), 1, `arista sin gemela ${key}`);
  }
}

test("una esfera sale cerrada, sobre su superficie y con las caras y normales hacia fuera", () => {
  const h = 0.1;
  const fld = field([ellipsoid([0, 0, 0], [1, 1, 1], 0, "bola")], { pad: 3 * h });
  const m = polygonize(fld, [-1.3, -1.3, -1.3, 1.3, 1.3, 1.3], h);
  assert.ok(m.index.length > 300);
  assertClosed(m);
  for (let v = 0; v < m.position.length; v += 3) {
    const x = m.position[v] ?? 0;
    const y = m.position[v + 1] ?? 0;
    const z = m.position[v + 2] ?? 0;
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 0.01, "vértice fuera de la esfera");
    const d = x * (m.normal[v] ?? 0) + y * (m.normal[v + 1] ?? 0) + z * (m.normal[v + 2] ?? 0);
    assert.ok(d > 0.99, "normal hacia dentro");
  }
  // Orientación: la normal geométrica de cada triángulo apunta hacia fuera (antihorario visto desde fuera).
  const P = (i: number) => [m.position[i * 3] ?? 0, m.position[i * 3 + 1] ?? 0, m.position[i * 3 + 2] ?? 0] as const;
  for (let t = 0; t < m.index.length; t += 3) {
    const a = P(m.index[t] ?? 0);
    const b = P(m.index[t + 1] ?? 0);
    const c = P(m.index[t + 2] ?? 0);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    assert.ok(n[0]! * a[0] + n[1]! * a[1] + n[2]! * a[2] > 0, "triángulo hacia dentro");
  }
});

test("el suelo aplana lo que se apoya y nada queda por debajo", () => {
  const h = 0.08;
  const fld = field([ellipsoid([0, 0.3, 0], [1, 0.5, 0.7], 0, "panza")], { pad: 3 * h, floor: 0, floorK: 0.1 });
  const m = polygonize(fld, [-1.2, -0.2, -0.9, 1.2, 1.0, 0.9], h);
  assertClosed(m);
  let low = Infinity;
  let flat = 0;
  for (let v = 1; v < m.position.length; v += 3) {
    const y = m.position[v] ?? 0;
    low = Math.min(low, y);
    if (y < 0.01) flat++;
  }
  assert.ok(low > -0.01, `vértice bajo el suelo: ${low}`);
  assert.ok(flat > 20, "sin apoyo plano");
});

test("la unión suave rellena el cuello entre dos piezas y la caja limita el trabajo", () => {
  assert.equal(smin(1, 5, 0.5), 1);
  assert.ok(smin(1, 1, 0.5) < 1);
  const a = ellipsoid([0, 0, 0], [0.5, 0.5, 0.5], 0, "a");
  const b = roundCone([0.9, 0, 0], [1.8, 0, 0], 0.3, 0.2, 0.4, "b");
  const hard = field([a, roundCone([0.9, 0, 0], [1.8, 0, 0], 0.3, 0.2, 0, "b")], { pad: 0.2 });
  const soft = field([a, b], { pad: 0.2 });
  // Entre las dos piezas (x = 0,55, fuera de ambas) la unión suave ya está dentro; la dura, no.
  assert.ok(hard.at(0.55, 0, 0) > 0);
  assert.ok(soft.at(0.55, 0, 0) < 0);
  // Lejos de todo, el campo es «fuera» sin evaluar nada.
  assert.ok(soft.at(10, 10, 10) > 0);
  const m = polygonize(soft, [-0.8, -0.8, -0.8, 2.3, 0.8, 0.8], 0.05);
  assertClosed(m);
  const full = Math.ceil(3.1 / 0.05 + 1) * Math.ceil(1.6 / 0.05 + 1) ** 2 * 2;
  assert.ok(m.samples < full, "evaluó cada primitiva en toda la rejilla");
});
