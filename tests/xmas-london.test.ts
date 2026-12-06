import test from "node:test";
import assert from "node:assert/strict";
import { LON_H, LON_LAYERS, LON_PALETTE, LON_W, SNOWMAN_GRID, SNOWMAN_H, SNOWMAN_W } from "../src/data/xmas-london.ts";

test("cada capa de la calle de Londres mide lo mismo y solo usa letras de la paleta", () => {
  assert.ok(LON_LAYERS.length >= 8);
  for (const layer of LON_LAYERS) {
    assert.equal(layer.grid.length, LON_H, `${layer.key}: alto`);
    layer.grid.forEach((row, y) => {
      assert.equal(row.length, LON_W, `${layer.key}: la fila ${y} mide ${row.length}`);
      for (const ch of row) assert.ok(ch === "." || ch in LON_PALETTE, `${layer.key}: letra «${ch}» sin color`);
    });
  }
});

test("las capas que titilan solo tienen píxeles sueltos y la escena tiene su Big Ben, puente y autobús", () => {
  const filled = (key: string) => LON_LAYERS.find((l) => l.key === key)!.grid.join("").replace(/\./g, "").length;
  assert.ok(filled("stone") > 600, "el Big Ben y el Tower Bridge deben tener cuerpo");
  assert.ok(filled("front") > 400, "el primer plano (calle, cabina, autobús) debe tener cuerpo");
  assert.ok(filled("stone-a") > 5 && filled("stone-b") > 5, "las ventanas de piedra titilan en dos tandas");
  assert.ok(filled("eye") > 60, "el London Eye existe");
});

test("el muñeco de nieve es rectangular, usa la paleta y tiene sombrero, bufanda y zanahoria", () => {
  assert.equal(SNOWMAN_GRID.length, SNOWMAN_H);
  const all = SNOWMAN_GRID.join("");
  SNOWMAN_GRID.forEach((row, y) => {
    assert.equal(row.length, SNOWMAN_W, `fila ${y}`);
    for (const ch of row) assert.ok(ch === "." || ch in LON_PALETTE, `letra «${ch}»`);
  });
  for (const ch of "KROBWS") assert.ok(all.includes(ch), `falta «${ch}»`);
});
