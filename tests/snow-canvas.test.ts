import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_SNOW, PAGE_SNOW, fallAt, swayAt } from "../src/lib/snow-canvas.ts";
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
