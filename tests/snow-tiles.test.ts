import { test } from "node:test";
import assert from "node:assert/strict";
import { SNOW_TILE, snowFlakes, snowTileSvg } from "../src/lib/snow-tiles.ts";

const layers = ["far", "mid", "near"] as const;

test("las capas de nieve son deterministas", () => {
  for (const l of layers) assert.equal(snowTileSvg(l), snowTileSvg(l));
});

test("cada capa es un SVG con el viewBox de su baldosa, sin '#' sin escapar", () => {
  for (const l of layers) {
    const svg = snowTileSvg(l);
    assert.ok(svg.includes(`viewBox='0 0 ${SNOW_TILE[l]} ${SNOW_TILE[l]}'`), `${l}: viewBox`);
    assert.ok(!svg.includes("#"), `${l} lleva '#' sin escapar`);
  }
});

test("las baldosas encajan en el bucle de 1800 px del hero", () => {
  for (const l of layers) assert.equal(1800 % SNOW_TILE[l], 0);
});

test("los copos caen dentro de su tesela y el SVG dibuja cada uno", () => {
  for (const l of layers) {
    const flakes = snowFlakes(l);
    assert.ok(flakes.length > 0);
    for (const f of flakes) {
      assert.ok(f.x >= 0 && f.x <= SNOW_TILE[l] && f.y >= 0 && f.y <= SNOW_TILE[l], `${l}: copo fuera de la tesela`);
      assert.ok(f.o > 0 && f.o <= 1, `${l}: opacidad`);
    }
    const crystals = flakes.filter((f) => f.kind !== "dot").length;
    assert.ok((snowTileSvg(l).match(/<use /g) ?? []).length >= crystals, `${l}: faltan cristales en el SVG`);
  }
});
