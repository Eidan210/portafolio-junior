import test from "node:test";
import assert from "node:assert/strict";
import { createDeck } from "../src/lib/deck.ts";

/** Aleatorio guionizado: devuelve los valores en orden y vuelve a empezar. */
const scripted = (values: readonly number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

test("1. una vuelta reparte todos los datos una sola vez", () => {
  const items = ["a", "b", "c", "d", "e"];
  const deck = createDeck(items);
  const round = items.map(() => deck.next());
  assert.deepStrictEqual([...round].sort(), [...items].sort());
});

test("2. al empezar otra vuelta no repite el último dato visto", () => {
  // Vuelta 1 sin intercambios: reparte y, x. Vuelta 2 con intercambio: arriba quedaría x otra vez.
  const deck = createDeck(["x", "y"], scripted([0.999, 0]));
  assert.strictEqual(deck.next(), "y");
  assert.strictEqual(deck.next(), "x");
  assert.strictEqual(deck.next(), "y");
});

test("3. nunca muestra el mismo dato dos veces seguidas (200 tiradas)", () => {
  const deck = createDeck(["a", "b", "c", "d", "e"]);
  let prev = deck.next();
  for (let i = 0; i < 200; i++) {
    const current = deck.next();
    assert.notStrictEqual(current, prev);
    prev = current;
  }
});

test("4. con un solo dato lo devuelve siempre", () => {
  const deck = createDeck(["único"]);
  assert.strictEqual(deck.next(), "único");
  assert.strictEqual(deck.next(), "único");
});

test("5. con la lista vacía devuelve undefined", () => {
  const deck = createDeck<string>([]);
  assert.strictEqual(deck.next(), undefined);
});
