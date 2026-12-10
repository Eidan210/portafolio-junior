import test from "node:test";
import assert from "node:assert/strict";
import type { Area, WmAction, WmState } from "../src/os/wm.ts";
import { MIN_SIZE, activeKey, clampRect, fitSize, initialWm, keyOf, placement, wmReducer } from "../src/os/wm.ts";

const area: Area = { w: 1200, h: 700 };
const run = (state: WmState, ...actions: WmAction[]) => actions.reduce(wmReducer, state);
const open = (app: "proyectos" | "terminal" | "notas" | "ficha", arg?: string, size = { w: 600, h: 400 }): WmAction => ({
  type: "open",
  app,
  size,
  area,
  ...(arg !== undefined ? { arg } : {}),
});

test("la primera ventana se abre centrada y las siguientes en cascada", () => {
  const one = run(initialWm, open("proyectos"));
  const w1 = one.wins[0]!;
  assert.equal(w1.x, 300);
  assert.equal(w1.w, 600);
  const two = run(one, open("terminal"));
  const w2 = two.wins[1]!;
  assert.equal(w2.x, w1.x + 28);
  assert.equal(w2.y, w1.y + 26);
  assert.ok(w2.z > w1.z);
});

test("abrir una app que ya existe la restaura y la trae al frente sin duplicarla", () => {
  const s = run(initialWm, open("proyectos"), open("terminal"), { type: "minimize", key: "proyectos" });
  assert.equal(s.wins.find((w) => w.key === "proyectos")?.min, true);
  assert.equal(activeKey(s), "terminal");
  const back = run(s, open("proyectos"));
  assert.equal(back.wins.length, 2);
  assert.equal(back.wins.find((w) => w.key === "proyectos")?.min, false);
  assert.equal(activeKey(back), "proyectos");
});

test("cada ficha tiene su propia ventana y comparte la clave si es el mismo proyecto", () => {
  assert.equal(keyOf("ficha", "a"), "ficha:a");
  assert.equal(keyOf("terminal"), "terminal");
  const s = run(initialWm, open("ficha", "a"), open("ficha", "b"), open("ficha", "a"));
  assert.equal(s.wins.length, 2);
  assert.equal(activeKey(s), "ficha:a");
});

test("abrir con un argumento nuevo lo actualiza en la ventana existente", () => {
  const s = run(initialWm, open("notas", "readme"), open("notas", "work"));
  assert.equal(s.wins.length, 1);
  assert.equal(s.wins[0]?.arg, "work");
});

test("enfocar sube el orden y la activa es la de mayor z no minimizada", () => {
  const s = run(initialWm, open("proyectos"), open("terminal"), open("notas"));
  assert.equal(activeKey(s), "notas");
  const f = run(s, { type: "focus", key: "proyectos" });
  assert.equal(activeKey(f), "proyectos");
  // Enfocar la que ya está al frente no cambia nada (misma referencia).
  assert.equal(wmReducer(f, { type: "focus", key: "proyectos" }), f);
});

test("cerrar quita la ventana y la activa pasa a la siguiente", () => {
  const s = run(initialWm, open("proyectos"), open("terminal"), { type: "close", key: "terminal" });
  assert.deepEqual(
    s.wins.map((w) => w.key),
    ["proyectos"],
  );
  assert.equal(activeKey(s), "proyectos");
  assert.equal(activeKey(run(s, { type: "close", key: "proyectos" })), null);
});

test("minimizar deja la ventana abierta pero no activa", () => {
  const s = run(initialWm, open("proyectos"), { type: "minimize", key: "proyectos" });
  assert.equal(s.wins.length, 1);
  assert.equal(activeKey(s), null);
});

test("ampliar ocupa toda el área y volver a ampliar devuelve el tamaño y el sitio", () => {
  const s = run(initialWm, open("proyectos"));
  const before = s.wins[0]!;
  const max = run(s, { type: "toggleMax", key: "proyectos", area });
  const m = max.wins[0]!;
  assert.deepEqual([m.x, m.y, m.w, m.h, m.max], [0, 0, 1200, 700, true]);
  const back = run(max, { type: "toggleMax", key: "proyectos", area }).wins[0]!;
  assert.deepEqual([back.x, back.y, back.w, back.h, back.max], [before.x, before.y, before.w, before.h, false]);
});

test("una ventana ampliada no se mueve ni se redimensiona", () => {
  const s = run(initialWm, open("proyectos"), { type: "toggleMax", key: "proyectos", area });
  assert.equal(wmReducer(s, { type: "move", key: "proyectos", x: 50, y: 50, area }), s);
  assert.equal(wmReducer(s, { type: "resize", key: "proyectos", w: 500, h: 300, area }), s);
});

test("mover deja siempre la barra de título a la vista", () => {
  const s = run(initialWm, open("proyectos"));
  const top = run(s, { type: "move", key: "proyectos", x: 100, y: -500, area }).wins[0]!;
  assert.equal(top.y, 0);
  const bottom = run(s, { type: "move", key: "proyectos", x: 100, y: 5000, area }).wins[0]!;
  assert.equal(bottom.y, area.h - 40);
  const left = run(s, { type: "move", key: "proyectos", x: -9000, y: 100, area }).wins[0]!;
  assert.equal(left.x, 96 - 600);
  const right = run(s, { type: "move", key: "proyectos", x: 9000, y: 100, area }).wins[0]!;
  assert.equal(right.x, area.w - 96);
});

test("redimensionar respeta el mínimo y el área", () => {
  const s = run(initialWm, open("proyectos"));
  const small = run(s, { type: "resize", key: "proyectos", w: 10, h: 10, area }).wins[0]!;
  assert.deepEqual([small.w, small.h], [MIN_SIZE.w, MIN_SIZE.h]);
  const big = run(s, { type: "resize", key: "proyectos", w: 99999, h: 99999, area }).wins[0]!;
  assert.deepEqual([big.w, big.h], [area.w, area.h]);
});

test("una ventana más grande que el área se ajusta al abrirse", () => {
  assert.deepEqual(fitSize({ w: 2000, h: 2000 }, { w: 800, h: 500 }), { w: 768, h: 476 });
  const s = wmReducer(initialWm, { type: "open", app: "proyectos", size: { w: 2000, h: 2000 }, area: { w: 800, h: 500 } });
  assert.deepEqual([s.wins[0]?.w, s.wins[0]?.h], [768, 476]);
});

test("al cambiar el área, las ampliadas la llenan y las demás se recolocan dentro", () => {
  const s = run(initialWm, open("proyectos"), open("terminal"), { type: "toggleMax", key: "terminal", area });
  const small: Area = { w: 700, h: 420 };
  const f = run(s, { type: "fit", area: small });
  const t = f.wins.find((w) => w.key === "terminal")!;
  assert.deepEqual([t.w, t.h], [700, 420]);
  const p = f.wins.find((w) => w.key === "proyectos")!;
  assert.ok(p.x <= small.w - 96 && p.y <= small.h - 40);
});

test("la cascada vuelve a la esquina cuando se sale del área", () => {
  const tight: Area = { w: 700, h: 460 };
  let s: WmState = initialWm;
  for (let i = 0; i < 8; i++) {
    s = wmReducer(s, { type: "open", app: i % 2 ? "terminal" : "proyectos", arg: undefined, size: { w: 600, h: 400 }, area: tight });
    s = { ...s, wins: s.wins.map((w) => ({ ...w })) };
  }
  // Con solo dos apps distintas hay dos ventanas, pero la regla se prueba directo sobre `placement`.
  const crowded: WmState = { z: 3, wins: [{ key: "a", app: "notas", x: 90, y: 55, w: 600, h: 400, z: 2, min: false, max: false }] };
  assert.deepEqual(placement(crowded, { w: 600, h: 400 }, tight), { x: 24, y: 16 });
});

test("la primera ventana esquiva la columna de avisos sin tapar los iconos", () => {
  const keep = { left: 124, right: 368 };
  const notas = { w: 760, h: 500 };
  // Ancha: centrada de sobra, no se mueve.
  assert.equal(placement(initialWm, notas, { w: 1920, h: 960 }, keep).x, 580);
  // 1440: centrada chocaría con los avisos; se corre lo justo.
  const x1440 = placement(initialWm, notas, { w: 1440, h: 780 }, keep).x;
  assert.equal(x1440, 1440 - 368 - 760);
  assert.ok(x1440 >= keep.left);
  // Sin sitio entre las dos franjas: deja libres los iconos (los avisos se van solos).
  assert.equal(placement(initialWm, { w: 880, h: 600 }, { w: 1280, h: 600 }, keep).x, 124);
  // Sin `keep`, la de siempre.
  assert.equal(placement(initialWm, notas, { w: 1440, h: 780 }).x, 340);
  // La cascada, al volver a empezar, arranca a la derecha de los iconos.
  const crowded: WmState = { z: 3, wins: [{ key: "a", app: "notas", x: 600, y: 300, w: 760, h: 500, z: 2, min: false, max: false }] };
  assert.deepEqual(placement(crowded, notas, { w: 1440, h: 780 }, keep), { x: 124, y: 16 });
  // Y por el reductor: la acción `open` lleva `keep` hasta `placement`.
  const s = wmReducer(initialWm, { type: "open", app: "notas", size: notas, area: { w: 1440, h: 780 }, keep });
  assert.equal(s.wins[0]?.x, x1440);
});

test("clampRect no deja pasar el tamaño del área", () => {
  const r = clampRect({ x: 0, y: 0, w: 5000, h: 5000 }, area);
  assert.deepEqual([r.w, r.h], [area.w, area.h]);
});

test("cerrar todo vacía la lista", () => {
  const s = run(initialWm, open("proyectos"), open("terminal"), { type: "closeAll" });
  assert.equal(s.wins.length, 0);
});
