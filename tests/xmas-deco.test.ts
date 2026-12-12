import test from "node:test";
import assert from "node:assert/strict";
import { DECOS, DECO_FOR, DECO_KINDS, DECO_PALETTE, STACK_DECOS, decoFor, stackDecoFor } from "../src/data/xmas-deco.ts";
import { readFileSync } from "node:fs";

test("cada cuadrícula de decoración es rectangular y solo usa letras de la paleta", () => {
  for (const kind of DECO_KINDS) {
    for (const layer of DECOS[kind].layers) {
      const width = layer.grid[0]!.length;
      assert.ok(width > 0, `${kind} vacío`);
      layer.grid.forEach((row, y) => {
        assert.equal(row.length, width, `${kind}: la fila ${y} mide ${row.length}, no ${width}`);
        for (const ch of row) assert.ok(ch === "." || ch in DECO_PALETTE, `${kind}: letra «${ch}» sin color`);
      });
    }
  }
});

test("las franjas que se repiten son capas del mismo tamaño", () => {
  for (const kind of DECO_KINDS) {
    const sizes = new Set(DECOS[kind].layers.map((l) => `${l.grid[0]!.length}x${l.grid.length}`));
    assert.equal(sizes.size, 1, `${kind}: las capas deben medir lo mismo para superponerse`);
  }
});

// `projects.ts` usa el alias `@/`, que Node no resuelve: los ids se leen del propio archivo (un `id:` por proyecto, a 4 espacios).
const ids = [...readFileSync(new URL("../src/data/projects.ts", import.meta.url), "utf8").matchAll(/^ {4}id: "([^"]+)"/gm)].map((m) => m[1]!);

test("cada proyecto tiene su propia decoración, sin repetir", () => {
  assert.ok(ids.length >= 13, "no se leyeron los ids de los proyectos");
  const kinds = ids.map((id, i) => decoFor(id, i));
  assert.equal(new Set(kinds).size, ids.length);
  for (const id of Object.keys(DECO_FOR)) assert.ok(ids.includes(id), `«${id}» ya no es un proyecto`);
});

test("en el Stack dos tarjetas vecinas nunca llevan el mismo adorno, con 1, 2, 3 o 4 columnas", () => {
  assert.equal(new Set(STACK_DECOS).size, STACK_DECOS.length);
  for (const cols of [1, 2, 3, 4]) {
    for (let i = 0; i < 40; i++) {
      if (cols > 1 && i % cols !== 0) assert.notEqual(stackDecoFor(i), stackDecoFor(i - 1), `${cols} columnas: ${i} y su izquierda`);
      if (i >= cols) assert.notEqual(stackDecoFor(i), stackDecoFor(i - cols), `${cols} columnas: ${i} y la de encima`);
    }
  }
});
