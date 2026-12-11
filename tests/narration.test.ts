import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_READ_MS, nextLineDue, readWait } from "../src/buddy/narration.ts";

test("un comentario recién salido no se releva hasta que se pudo leer", () => {
  assert.equal(readWait(1000, 1000), MIN_READ_MS);
  assert.equal(readWait(1000, 1000 + MIN_READ_MS - 500), 500);
  assert.equal(readWait(1000, 1000 + MIN_READ_MS + 1), 0);
  assert.equal(readWait(-Infinity, 0), 0);
});

test("la siguiente frase de una sección sale al avanzar casi una pantalla, y solo si queda alguna", () => {
  // La primera la dice la entrada en la sección, no este avance.
  assert.equal(nextLineDue(0, 3, 2000, 800), false);
  assert.equal(nextLineDue(1, 3, 300, 800), false);
  assert.equal(nextLineDue(1, 3, 800, 800), true);
  assert.equal(nextLineDue(2, 3, -800, 800), true);
  assert.equal(nextLineDue(3, 3, 5000, 800), false);
});
