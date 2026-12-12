import test from "node:test";
import assert from "node:assert/strict";
import { DECOS, DECO_KINDS } from "../src/data/xmas-deco.ts";
import { HALLOWEEN_DECOS, NORMAL_DECOS } from "../src/data/theme-deco.ts";

const THEMES = [
  ["Halloween", HALLOWEEN_DECOS],
  ["Normal", NORMAL_DECOS],
] as const;

test("Halloween y Normal tienen un adorno para cada tipo de los de Navidad", () => {
  for (const [name, set] of THEMES) {
    assert.deepEqual(Object.keys(set.decos).sort(), [...DECO_KINDS].sort(), `${name}: faltan o sobran adornos`);
  }
});

test("cada cuadrícula de los temas es rectangular y solo usa letras de su paleta", () => {
  for (const [name, set] of THEMES) {
    for (const kind of DECO_KINDS) {
      for (const layer of set.decos[kind].layers) {
        const width = layer.grid[0]!.length;
        assert.ok(width > 0, `${name} ${kind} vacío`);
        layer.grid.forEach((row, y) => {
          assert.equal(row.length, width, `${name} ${kind}: la fila ${y} mide ${row.length}, no ${width}`);
          for (const ch of row) assert.ok(ch === "." || ch in set.palette, `${name} ${kind}: letra «${ch}» sin color`);
        });
      }
    }
  }
});

test("las capas de cada adorno miden lo mismo para superponerse", () => {
  for (const [name, set] of THEMES) {
    for (const kind of DECO_KINDS) {
      const sizes = new Set(set.decos[kind].layers.map((l) => `${l.grid[0]!.length}x${l.grid.length}`));
      assert.equal(sizes.size, 1, `${name} ${kind}: capas de distinto tamaño`);
    }
  }
});

test("las franjas ocupan el mismo sitio que en Navidad (mismo modo y mismo tamaño)", () => {
  for (const [name, set] of THEMES) {
    for (const kind of DECO_KINDS) {
      const xmas = DECOS[kind];
      const theme = set.decos[kind];
      assert.equal(theme.mode, xmas.mode, `${name} ${kind}: otro modo`);
      if (xmas.mode === "strip") {
        const a = xmas.layers[0]!.grid;
        const b = theme.layers[0]!.grid;
        assert.equal(b[0]!.length, a[0]!.length, `${name} ${kind}: otro ancho de franja`);
        assert.equal(b.length, a.length, `${name} ${kind}: otro alto de franja`);
      }
    }
  }
});
