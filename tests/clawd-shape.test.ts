import test from "node:test";
import assert from "node:assert/strict";
import type { Cell } from "../src/scene/ctx.ts";
import { analyzeClawd, analyzeHat, strokes } from "../src/scene/clawdShape.ts";

const BODY = 0xd77757;
const INK = 0x1c1b19;
const WHITE = 0xf4f1ea;
const RED = 0xc62828;

const fill = (c0: number, c1: number, r0: number, r1: number, rgb: number): Cell[] => {
  const out: Cell[] = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push({ c, r, rgb });
  return out;
};

/** Un Clawd de prueba: cuerpo en las filas 6–12, brazos a los lados, cuatro patas, dos ojos y una «Z» encima. */
function sprite(): Cell[] {
  const cells = fill(2, 13, 6, 12, BODY).filter((c) => !((c.c === 4 || c.c === 11) && (c.r === 8 || c.r === 9)));
  cells.push(...fill(4, 4, 8, 9, INK), ...fill(11, 11, 8, 9, INK));
  cells.push(...fill(0, 1, 9, 10, BODY), ...fill(14, 15, 9, 10, BODY));
  for (const c of [3, 5, 10, 12]) cells.push(...fill(c, c, 13, 14, BODY));
  // «Z» de dormir: barra arriba, diagonal y barra abajo.
  cells.push(...fill(10, 12, 1, 1, INK), { c: 11, r: 2, rgb: INK }, ...fill(10, 12, 3, 3, INK));
  return cells;
}

test("analyzeClawd separa cuerpo, brazos, patas, cara y signos", () => {
  const s = analyzeClawd(sprite());
  assert.deepEqual(s.body, { c0: 2, c1: 13, r0: 6, r1: 12, rgb: BODY });
  assert.equal(s.arms.left.length, 4);
  assert.equal(s.arms.right.length, 4);
  assert.deepEqual(
    s.legs.map((l) => [l.c, l.r0, l.r1]),
    [
      [3, 13, 14],
      [5, 13, 14],
      [10, 13, 14],
      [12, 13, 14],
    ],
  );
  // Dos ojos de 1 × 2: cada uno es un trazo macizo (se modela como una píldora).
  assert.equal(s.face.length, 2);
  assert.ok(s.face.every((f) => f.solid && f.cells.length === 2));
  // La «Z» es un solo signo y su fila más baja es la 3.
  assert.equal(s.glyphs.length, 1);
  assert.equal(s.glyphs[0]?.cells.length, 7);
  assert.equal(s.glyphBottom, 3);
  assert.equal(s.brows.length, 0);
});

test("analyzeClawd sin signos deja glyphBottom en −1", () => {
  const s = analyzeClawd(sprite().filter((c) => c.r > 3));
  assert.equal(s.glyphs.length, 0);
  assert.equal(s.glyphBottom, -1);
});

test("strokes une en diagonal solo cuando no hay ya una esquina", () => {
  // «<»: dos diagonales, sin esquinas entre medias.
  const [lt] = strokes([
    { c: 1, r: 0 },
    { c: 0, r: 1 },
    { c: 1, r: 2 },
  ]);
  assert.ok(lt);
  assert.equal(lt.links.length, 2);
  assert.equal(lt.solid, false);
  // «L»: los dos lados se unen y la diagonal sobra (la esquina ya las conecta).
  const [ell] = strokes([
    { c: 0, r: 0 },
    { c: 1, r: 0 },
    { c: 1, r: 1 },
  ]);
  assert.ok(ell);
  assert.equal(ell.links.length, 2);
  // Un bloque de 2 × 2 llena su caja: es macizo.
  const [block] = strokes(fill(0, 1, 0, 1, INK));
  assert.ok(block?.solid);
  // Dos grupos separados son dos trazos.
  assert.equal(strokes([...fill(0, 0, 0, 1, INK), ...fill(5, 5, 0, 1, INK)]).length, 2);
});

test("analyzeHat lee el ribete, las filas rojas de abajo arriba y el pompón", () => {
  const cells: Cell[] = [
    ...fill(2, 13, 5, 5, WHITE),
    ...fill(3, 12, 4, 4, RED),
    ...fill(5, 12, 3, 3, RED),
    ...fill(8, 12, 2, 2, RED),
    ...fill(9, 11, 1, 1, RED),
    ...fill(12, 13, 0, 1, WHITE).filter((c) => !(c.c === 12 && c.r === 1)),
  ];
  const hat = analyzeHat(cells);
  assert.ok(hat);
  assert.equal(hat.brimRow, 5);
  assert.deepEqual(hat.brim, { c0: 2, c1: 13 });
  // De abajo arriba: el cono se barre desde el ribete hacia la punta.
  assert.deepEqual(
    hat.rows.map((r) => r.r),
    [4, 3, 2, 1],
  );
  assert.deepEqual(hat.rows[0], { r: 4, c0: 3, c1: 12 });
  assert.equal(hat.red, RED);
  assert.ok(hat.pompom);
  assert.ok(Math.abs(hat.pompom.c - 38 / 3) < 1e-9);
  assert.ok(Math.abs(hat.pompom.r - 1 / 3) < 1e-9);
});

test("analyzeHat devuelve null sin celdas o sin ribete blanco", () => {
  assert.equal(analyzeHat([]), null);
  assert.equal(analyzeHat(fill(3, 12, 4, 4, RED)), null);
});
