import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFS, MIN_BRIGHTNESS, dimOpacity, parsePrefs } from "../src/os/prefs.ts";

test("sin nada guardado, o con algo roto, salen las preferencias por defecto (sonido en silencio)", () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs(""), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("{no es json"), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("42"), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("null"), DEFAULT_PREFS);
  assert.equal(DEFAULT_PREFS.volume, 0);
  assert.equal(DEFAULT_PREFS.dnd, false);
});

test("se recuerda lo guardado y lo fuera de rango se recorta", () => {
  assert.deepEqual(parsePrefs(JSON.stringify({ wallpaper: "dunas", brightness: 62.4, volume: 40, dnd: true })), {
    wallpaper: "dunas",
    brightness: 62,
    volume: 40,
    dnd: true,
  });
  const wild = parsePrefs(JSON.stringify({ wallpaper: "sonoma", brightness: 3, volume: 900, dnd: "sí" }));
  assert.equal(wild.wallpaper, DEFAULT_PREFS.wallpaper);
  assert.equal(wild.brightness, MIN_BRIGHTNESS);
  assert.equal(wild.volume, 100);
  assert.equal(wild.dnd, false);
  const odd = parsePrefs(JSON.stringify({ brightness: "80", volume: null }));
  assert.equal(odd.brightness, DEFAULT_PREFS.brightness);
  assert.equal(odd.volume, DEFAULT_PREFS.volume);
});

test("el velo del brillo va de 0 (pleno brillo) a algo más de la mitad, sin pasar de ahí", () => {
  assert.equal(dimOpacity(100), 0);
  const low = dimOpacity(MIN_BRIGHTNESS);
  assert.ok(low > 0.5 && low < 0.6, String(low));
  assert.equal(dimOpacity(0), low);
  assert.equal(dimOpacity(Number.NaN), 0);
  assert.ok(dimOpacity(50) > dimOpacity(80));
});
