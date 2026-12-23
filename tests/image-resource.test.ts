import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { imageResource } from "../src/services/media/imageResource";

function reader(t: TestContext, fails = false) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "FileReader");
  Object.defineProperty(globalThis, "FileReader", { configurable: true, value: class {
    result = "data:image/png;base64,aW1hZ2Vu";
    onload?: () => void;
    onerror?: () => void;
    readAsDataURL() { queueMicrotask(() => fails ? this.onerror?.() : this.onload?.()); }
  } });
  t.after(() => previous ? Object.defineProperty(globalThis, "FileReader", previous) : Reflect.deleteProperty(globalThis, "FileReader"));
}

test("Android usa FileReader aunque createObjectURL exista y libera el blob nativo", async t => {
  reader(t);
  const create = t.mock.method(URL, "createObjectURL", () => { throw Error("Cannot create URL for blob!"); });
  let closed = 0;
  const blob = { close: () => closed++ } as unknown as Blob;
  const result = await imageResource(blob, false);
  assert.equal(result.uri, "data:image/png;base64,aW1hZ2Vu");
  assert.equal(create.mock.callCount(), 0);
  assert.equal(closed, 1);
  result.dispose();
});

test("web conserva la URL temporal hasta cerrar el visor", async t => {
  t.mock.method(URL, "createObjectURL", () => "blob:test-image");
  const revoke = t.mock.method(URL, "revokeObjectURL", () => {});
  const result = await imageResource(new Blob(["image"]), true);
  assert.equal(result.uri, "blob:test-image");
  assert.equal(revoke.mock.callCount(), 0);
  result.dispose();
  assert.equal(revoke.mock.calls[0].arguments[0], "blob:test-image");
});

test("si el navegador no admite URLs blob, usa la lectura compatible", async t => {
  reader(t);
  t.mock.method(URL, "createObjectURL", () => { throw Error("Blob URL unavailable"); });
  const result = await imageResource(new Blob(["image"]), true);
  assert.match(result.uri, /^data:image\/png;base64,/);
});

test("un fallo de lectura se propaga para reintentar y libera el blob", async t => {
  reader(t, true);
  let closed = 0;
  await assert.rejects(imageResource({ close: () => closed++ } as unknown as Blob, false), /No se pudo leer/);
  assert.equal(closed, 1);
});
