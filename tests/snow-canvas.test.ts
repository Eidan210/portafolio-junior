import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_SNOW, PAGE_SNOW, fallAt, packSprites, swayAt } from "../src/lib/snow-canvas.ts";
import { SNOW_TILE } from "../src/lib/snow-tiles.ts";

test("la caída recorre una tesela por periodo y repite sin salto", () => {
  for (const { layer, period } of [...PAGE_SNOW, ...HERO_SNOW]) {
    const size = SNOW_TILE[layer];
    assert.equal(fallAt(0, size, period), -size);
    assert.ok(Math.abs(fallAt(period / 2, size, period) + size / 2) < 1e-9);
    // Justo antes de repetir está a punto de llegar a 0; al repetir vuelve a −lado, que es la misma imagen.
    assert.ok(fallAt(period - 1e-6, size, period) > -1e-3);
  }
});

test("el hero baja las tres teselas a la misma velocidad, 1800 px cada 108 s", () => {
  for (const { layer, period } of HERO_SNOW) assert.ok(Math.abs(SNOW_TILE[layer] / period - 1800 / 108) < 1e-9);
});

test("el vaivén va de −amplitud a +amplitud y vuelve", () => {
  const sway = { amp: 8, dur: 8 };
  assert.equal(swayAt(0, sway), -8);
  assert.ok(Math.abs(swayAt(8, sway) - 8) < 1e-9);
  assert.ok(Math.abs(swayAt(16, sway) + 8) < 1e-9);
  assert.ok(Math.abs(swayAt(4, sway)) < 1e-9);
  for (let t = 0; t < 40; t += 0.37) assert.ok(Math.abs(swayAt(t, sway)) <= 8 + 1e-9);
});

test("packSprites: los copos del atlas no se pisan y caben en el ancho", () => {
  const sides = [40, 12, 90, 7, 7, 64, 100, 33, 5, 80, 80, 80];
  const { pos, width, height } = packSprites(sides, 200, 2);
  assert.equal(pos.length, sides.length);
  for (let i = 0; i < sides.length; i++) {
    const a = { ...pos[i]!, s: sides[i]! };
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.s <= Math.max(200, a.s) && a.x + a.s <= width && a.y + a.s <= height);
    for (let j = i + 1; j < sides.length; j++) {
      const b = { ...pos[j]!, s: sides[j]! };
      const apart = a.x + a.s + 2 <= b.x || b.x + b.s + 2 <= a.x || a.y + a.s + 2 <= b.y || b.y + b.s + 2 <= a.y;
      assert.ok(apart, `los copos ${i} y ${j} se pisan`);
    }
  }
});
