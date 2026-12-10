import test from "node:test";
import assert from "node:assert/strict";
import { canvasScale, jobFor } from "../src/os/wallpaperPaint.ts";

test("en el hilo principal el fondo no pasa de densidad 2 ni de ≈2,4 MP, ni baja de 0,5", () => {
  assert.equal(canvasScale(1280, 720, 1), 1);
  assert.equal(canvasScale(390, 844, 3), 2);
  const retina = canvasScale(1440, 900, 2);
  assert.ok(Math.abs(retina - Math.sqrt(2.4e6 / (1440 * 900))) < 1e-9);
  assert.equal(Math.round(1440 * retina), 1960);
  assert.equal(canvasScale(8000, 8000, 2), 0.5);
});

test("el worker pinta a la densidad de la pantalla hasta ≈8,3 MP, con la misma medida en el prepintado y en el escritorio", () => {
  assert.deepEqual(jobFor("cordillera", false, 1440, 900, 2), { id: "cordillera", night: false, width: 2880, height: 1800, scale: 2 });
  const big = jobFor("valle", true, 2560, 1440, 2);
  assert.ok(big.width * big.height <= 8.31e6);
  assert.ok(big.scale > 1.4 && big.scale < 2);
  assert.deepEqual(jobFor("dunas", false, 1531, 911, 1.25), jobFor("dunas", false, 1531, 911, 1.25));
  assert.equal(jobFor("dunas", false, 1280, 720, 1).scale, 1);
});
