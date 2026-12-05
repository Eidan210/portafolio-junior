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
