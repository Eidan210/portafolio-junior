import test from "node:test";
import assert from "node:assert/strict";
import { typedWordStep } from "../src/lib/typed-code.ts";
import { COWBOY_GRID, COWBOY_PALETTE, cowboySvg } from "../src/lib/western.ts";

const run = (keys: string[], word = "arthur") => {
  let progress = 0;
  let done = false;
  for (const k of keys) {
    const r = typedWordStep(progress, k, word);
    progress = r.progress;
    done = done || r.done;
  }
  return { progress, done };
};

test("escribir la palabra completa la activa y reinicia el progreso", () => {
  assert.deepEqual(run([..."arthur"]), { progress: 0, done: true });
});

test("no distingue mayúsculas y Shift no rompe la palabra", () => {
  assert.equal(run(["A", "Shift", "R", "t", "H", "u", "R"]).done, true);
});

test("una letra equivocada reinicia, y si es la primera cuenta como inicio", () => {
  assert.equal(run([..."artx"]).progress, 0);
  assert.equal(run([..."aar"]).progress, 2); // la segunda «a» reinicia en 1 y «r» avanza a 2
  assert.equal(run([..."artaa"]).progress, 1);
  assert.equal(run([..."arthu"]).done, false);
});

test("teclas que no son una letra (flechas, Enter) se ignoran", () => {
  assert.equal(run(["a", "ArrowUp", "r", "Enter", "t", "h", "u", "r"]).done, true);
});

test("el sombrero es una cuadrícula de 32×32 con letras de su paleta, y se vuelve SVG", () => {
  assert.equal(COWBOY_GRID.length, 32);
  for (const row of COWBOY_GRID) {
    assert.equal(row.length, 32);
    for (const ch of row) assert.ok(ch === "." || ch in COWBOY_PALETTE, `letra sin color: ${ch}`);
  }
  const svg = cowboySvg();
  assert.match(svg, /viewBox="0 0 32 32"/);
  for (const c of Object.values(COWBOY_PALETTE)) assert.ok(svg.includes(c), `falta el color ${c}`);
});
