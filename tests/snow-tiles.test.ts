import { test } from "node:test";
import assert from "node:assert/strict";
import { SNOW_TILE, snowTileSvg, snowTileUrl } from "../src/lib/snow-tiles.ts";

const layers = ["far", "mid", "near"] as const;

test("las capas de nieve son deterministas", () => {
  for (const l of layers) assert.equal(snowTileSvg(l), snowTileSvg(l));
});

test("cada capa es un SVG con el viewBox de su baldosa, sin '#' sin escapar", () => {
  for (const l of layers) {
    const svg = snowTileSvg(l);
    assert.ok(svg.includes(`viewBox='0 0 ${SNOW_TILE[l]} ${SNOW_TILE[l]}'`), `${l}: viewBox`);
    assert.ok(!svg.includes("#"), `${l} lleva '#' sin escapar`);
    assert.ok(snowTileUrl(l).startsWith('url("data:image/svg+xml,'));
    assert.ok(!/[<>]/.test(snowTileUrl(l)), `${l}: la url lleva < o > sin escapar`);
  }
});

test("las baldosas encajan en el bucle de 1800 px del hero", () => {
  for (const l of layers) assert.equal(1800 % SNOW_TILE[l], 0);
});
