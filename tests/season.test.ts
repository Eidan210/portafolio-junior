import test from "node:test";
import assert from "node:assert/strict";
import { isChristmasSeason } from "../src/lib/season.ts";

test("isChristmasSeason: 31 oct 23:59 todavía no es temporada", () => {
  assert.equal(isChristmasSeason(new Date(2026, 9, 31, 23, 59)), false);
});

test("isChristmasSeason: 1 nov 00:00 ya es temporada", () => {
  assert.equal(isChristmasSeason(new Date(2026, 10, 1, 0, 0)), true);
});

test("isChristmasSeason: 31 dic 23:59 todavía es temporada", () => {
  assert.equal(isChristmasSeason(new Date(2026, 11, 31, 23, 59)), true);
});

test("isChristmasSeason: 1 ene 00:00 ya no es temporada", () => {
  assert.equal(isChristmasSeason(new Date(2027, 0, 1, 0, 0)), false);
});

test("isChristmasSeason: 1 jun no es temporada", () => {
  assert.equal(isChristmasSeason(new Date(2026, 5, 1, 12, 0)), false);
});

import { DECOS, defaultDeco, isDeco, resolveDeco } from "../src/lib/season.ts";

test("defaultDeco: noviembre y diciembre son Navidad", () => {
  assert.equal(defaultDeco(new Date(2026, 10, 1, 0, 0)), "xmas");
  assert.equal(defaultDeco(new Date(2026, 11, 31, 23, 59)), "xmas");
});

test("defaultDeco: octubre es Halloween", () => {
  assert.equal(defaultDeco(new Date(2026, 9, 1, 0, 0)), "halloween");
  assert.equal(defaultDeco(new Date(2026, 9, 31, 23, 59)), "halloween");
});

test("defaultDeco: el resto del año es Normal", () => {
  for (const month of [0, 3, 5, 8]) assert.equal(defaultDeco(new Date(2026, month, 15, 12, 0)), "normal");
});

test("resolveDeco: la decoración guardada manda sobre la fecha", () => {
  const june = new Date(2026, 5, 1, 12, 0);
  for (const d of DECOS) assert.equal(resolveDeco(d, june), d);
});

test("resolveDeco: sin guardar o con un valor raro, decide la fecha", () => {
  const dec = new Date(2026, 11, 12, 12, 0);
  assert.equal(resolveDeco(null, dec), "xmas");
  assert.equal(resolveDeco(undefined, dec), "xmas");
  assert.equal(resolveDeco("verano", dec), "xmas");
  assert.equal(resolveDeco("", new Date(2026, 5, 1)), "normal");
});

test("isDeco solo acepta las tres decoraciones", () => {
  assert.deepEqual([...DECOS], ["xmas", "halloween", "normal"]);
  assert.equal(isDeco("halloween"), true);
  assert.equal(isDeco("Halloween"), false);
  assert.equal(isDeco(null), false);
});
