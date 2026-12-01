import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cropPlacement, parseImageCrop } from "../src/features/promotions/model/imageCrop";

const landscape = { width: 2000, height: 1000 };

test("sin zoom y centrado equivale a cover", () => {
  assert.deepEqual(cropPlacement({ zoom: 1, cx: 0.5, cy: 0.5 }, landscape, { width: 100, height: 100 }), {
    width: 200,
    height: 100,
    left: -50,
    top: 0,
  });
});

test("el encuadre nunca deja bordes vacíos", () => {
  // Pedir el borde derecho con zoom 2: la imagen termina justo en el borde del marco.
  const p = cropPlacement({ zoom: 2, cx: 1, cy: 0.5 }, landscape, { width: 100, height: 100 });
  assert.equal(p.left + p.width, 100);
  // Un zoom fuera de rango se limita a 4.
  const far = cropPlacement({ zoom: 10, cx: 0.5, cy: 0.5 }, landscape, { width: 100, height: 100 });
  assert.equal(far.height, 400);
});

test("cada formato usa su propio encuadre del servidor y descarta datos inválidos", () => {
  assert.deepEqual(parseImageCrop({ zoom: 1.5, cx: 0.3, cy: 0.5 }), { zoom: 1.5, cx: 0.3, cy: 0.5 });
  assert.equal(parseImageCrop({ zoom: "2", cx: 0.5, cy: 0.5 }), undefined);
  assert.equal(parseImageCrop(null), undefined);
});
