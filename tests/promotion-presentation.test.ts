import { strict as assert } from "node:assert";
import { test } from "node:test";
import type { Promo } from "../src/domain/models";
import {
  formatPromoDate,
  promoAccessibilityLabel,
  promoBenefit,
  promoConditions,
  promoMainCondition,
  promoRestrictions,
} from "../src/features/promotions/model/promotionPresentation";

const base: Promo = {
  code: "BIENVENIDA20",
  name: "Bienvenida Clean & Fresh",
  discountPercent: 20,
  fixedDiscount: 0,
  minOrderAmount: 15,
  description: "Disfruta de un 20% de descuento.",
  validUntil: "2026-12-31",
  firstOrderOnly: true,
  maxUsesPerCustomer: 1,
};

test("el beneficio se arma con el tipo de descuento real", () => {
  assert.equal(promoBenefit(base), "20% de descuento");
  assert.equal(
    promoBenefit({ ...base, discountPercent: 0, fixedDiscount: 5 }),
    "$5.00 de descuento",
  );
});

test("la condición principal solo aparece con compra mínima", () => {
  assert.equal(promoMainCondition(base), "En pedidos desde $15.00");
  assert.equal(promoMainCondition({ ...base, minOrderAmount: 0 }), null);
});

test("la vigencia se muestra como día del calendario, sin correrse por la zona horaria", () => {
  assert.equal(formatPromoDate("2026-12-31"), "31 dic. 2026");
  assert.equal(formatPromoDate("2026-01-01T00:00:00.000Z"), "1 ene. 2026");
  assert.equal(formatPromoDate(""), null);
});

test("las condiciones del detalle salen solo de los datos del servidor", () => {
  assert.deepEqual(promoConditions(base), [
    "Pedido mínimo de $15.00",
    "Válido hasta el 31 dic. 2026",
    "Solo en tu primera solicitud",
    "Un uso por cliente",
  ]);
  assert.deepEqual(
    promoRestrictions({ ...base, firstOrderOnly: false, maxUsesPerCustomer: null, isPersonal: true }),
    ["Cupón personal"],
  );
  assert.deepEqual(promoRestrictions({ ...base, maxUsesPerCustomer: 3, firstOrderOnly: false }), [
    "Hasta 3 usos por cliente",
  ]);
});

test("la etiqueta accesible lee nombre, beneficio y condición", () => {
  assert.equal(
    promoAccessibilityLabel(base),
    "Bienvenida Clean & Fresh. 20% de descuento. En pedidos desde $15.00",
  );
});
