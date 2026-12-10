import test from "node:test";
import assert from "node:assert/strict";
import { WALLPAPERS, isWallpaper, profile, rng, twinkles } from "../src/os/wallpapers.ts";

test("el generador con semilla es determinista y da números en [0, 1)", () => {
  const a = rng(42);
  const b = rng(42);
  for (let i = 0; i < 200; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(rng(1)(), rng(2)());
});

test("los perfiles de crestas, dunas y colinas son deterministas, en [0, 1] y distintos entre sí", () => {
  const xs = Array.from({ length: 400 }, (_, i) => -1 + i / 200);
  for (const kind of ["ridge", "dune", "hill"] as const) {
    const p = profile(kind, 7, 1.5, xs);
    assert.equal(p.length, xs.length);
    assert.deepEqual(p, profile(kind, 7, 1.5, xs));
    for (const v of p) assert.ok(v >= 0 && v <= 1, `${kind}: ${v}`);
    // No es una línea plana.
    assert.ok(Math.max(...p) - Math.min(...p) > 0.2, kind);
  }
  assert.notDeepEqual(profile("ridge", 7, 1.5, xs), profile("hill", 7, 1.5, xs));
  assert.notDeepEqual(profile("ridge", 7, 1.5, xs), profile("ridge", 8, 1.5, xs));
});

test("las dunas suben despacio y caen de golpe (la cara de sotavento es bastante más empinada que la de barlovento)", () => {
  // 20 alturas de pantalla: bastantes dunas para que el ruido de fase no decida. Se compara la pendiente fuerte (el
  // percentil 95) al subir y al bajar: en una duna la caída tras la cresta es casi el doble de empinada.
  const xs = Array.from({ length: 8000 }, (_, i) => i / 400);
  const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)] ?? 0;
  for (const seed of [1, 3, 7, 21]) {
    const p = profile("dune", seed, 1, xs);
    const up: number[] = [];
    const down: number[] = [];
    for (let i = 1; i < p.length; i++) {
      const d = (p[i] ?? 0) - (p[i - 1] ?? 0);
      if (d > 0) up.push(d);
      else if (d < 0) down.push(-d);
    }
    assert.ok(p95(down) > p95(up) * 1.4, `semilla ${seed}: bajando ${p95(down)}, subiendo ${p95(up)}`);
  }
});

test("los tres fondos tienen nombre válido y sus estrellas que titilan caen en el cielo", () => {
  assert.deepEqual([...WALLPAPERS], ["cordillera", "dunas", "valle"]);
  assert.ok(WALLPAPERS.every(isWallpaper));
  assert.equal(isWallpaper("sonoma"), false);
  assert.equal(isWallpaper(undefined), false);
  for (const id of WALLPAPERS) {
    const t = twinkles(id);
    assert.equal(t.length, 14);
    assert.deepEqual(t, twinkles(id));
    for (const s of t) {
      assert.ok(s.x >= 0 && s.x <= 100);
      assert.ok(s.y >= 0 && s.y < 50, `${id}: y ${s.y}`);
      assert.ok(s.delay <= 0);
    }
  }
});
