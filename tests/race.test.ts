import test from "node:test";
import assert from "node:assert/strict";
import { simulateRace, simulateRaceAsync } from "../src/live/race.ts";

/** Aleatorio con semilla (mulberry32): la misma simulación en cada corrida de los tests. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const small = { threads: 5, depositsPerThread: 2000, cores: 4 };

test("1. sin protección se pierden depósitos y no salta ningún error", () => {
  const r = simulateRace("sin-proteccion", { ...small, random: seeded(1) });
  assert.strictEqual(r.expected, 10_000);
  assert.ok(r.real < r.expected, `real ${r.real} debería ser menor que ${r.expected}`);
  assert.ok(r.real > 0);
});

test("2. con synchronized el saldo final es exacto", () => {
  const r = simulateRace("synchronized", { ...small, random: seeded(2) });
  assert.strictEqual(r.real, r.expected);
});

test("3. con AtomicInteger el saldo es exacto y compareAndSet tuvo que reintentar", () => {
  const r = simulateRace("atomicinteger", { ...small, random: seeded(3) });
  assert.strictEqual(r.real, r.expected);
  assert.ok(r.casRetries > 0);
});

test("4. con un solo hilo no hay carrera aunque no haya protección", () => {
  const r = simulateRace("sin-proteccion", { threads: 1, depositsPerThread: 5000, random: seeded(4) });
  assert.strictEqual(r.real, 5000);
});

test("5. la versión por tramos da el mismo resultado que la directa con la misma semilla", async () => {
  const a = simulateRace("sin-proteccion", { ...small, random: seeded(5) });
  const b = await simulateRaceAsync("sin-proteccion", { ...small, random: seeded(5) });
  assert.deepStrictEqual(a, b);
});
