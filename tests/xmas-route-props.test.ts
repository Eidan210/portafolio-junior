import { test } from "node:test";
import assert from "node:assert/strict";
import { CROSSING_CYCLE, LANE_CYCLE, ROUTE_LIGHTS, ROUTE_PALETTE, ROUTE_PROPS } from "../src/data/xmas-route-props.ts";

test("cada pieza de la ruta es un rectángulo con filas del mismo ancho", () => {
  for (const [name, rows] of Object.entries(ROUTE_PROPS)) {
    assert.ok(rows.length > 0, `${name} sin filas`);
    const w = rows[0]!.length;
    for (const [i, row] of rows.entries()) assert.equal(row.length, w, `${name}: la fila ${i} mide ${row.length}, se esperaba ${w}`);
  }
});

test("las piezas solo usan letras de la paleta (o '.' para transparente)", () => {
  for (const [name, rows] of Object.entries(ROUTE_PROPS)) {
    for (const row of rows) for (const ch of row) if (ch !== ".") assert.ok(ch in ROUTE_PALETTE, `${name}: letra desconocida "${ch}"`);
  }
});

test("cada pieza apoya en el suelo (su última fila tiene algún píxel)", () => {
  for (const [name, rows] of Object.entries(ROUTE_PROPS)) assert.match(rows[rows.length - 1]!, /[^.]/, `${name} flota`);
});

test("los ciclos solo nombran piezas que existen y las luces son colores", () => {
  for (const k of [...CROSSING_CYCLE, ...LANE_CYCLE]) assert.ok(k === "pine" || k in ROUTE_PROPS, `pieza desconocida ${k}`);
  for (const c of ROUTE_LIGHTS) assert.match(c, /^#[0-9a-f]{6}$/i);
});
