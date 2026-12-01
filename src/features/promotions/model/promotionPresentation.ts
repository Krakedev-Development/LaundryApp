import { money, type Promo } from "../../../domain/models";

// Textos de una promoción a partir de lo que devuelve el servidor. Solo presenta: la elegibilidad,
// la vigencia y el descuento real los decide el servidor al validar el código en la solicitud.

const MONTHS = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."];

/** "2026-12-31" -> "31 dic. 2026". La vigencia es un día del calendario, sin zona horaria. */
export function formatPromoDate(day?: string | null): string | null {
  const match = day ? /^(\d{4})-(\d{2})-(\d{2})/.exec(day) : null;
  if (!match) return null;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : null;
}

/** Beneficio principal: "20% de descuento" o "$5.00 de descuento". */
export function promoBenefit(p: Promo): string {
  if (p.discountPercent > 0) return `${p.discountPercent}% de descuento`;
  if (p.fixedDiscount > 0) return `${money(p.fixedDiscount)} de descuento`;
  return "Descuento especial";
}

/** Condición comercial principal, si existe. */
export function promoMainCondition(p: Promo): string | null {
  return p.minOrderAmount > 0 ? `En pedidos desde ${money(p.minOrderAmount)}` : null;
}

export function promoValidity(p: Promo): string | null {
  const date = formatPromoDate(p.validUntil);
  return date ? `Válido hasta el ${date}` : null;
}

/** Restricciones de uso que informa el servidor, sin la compra mínima ni la vigencia. */
export function promoRestrictions(p: Promo): string[] {
  const out: string[] = [];
  if (p.isPersonal) out.push("Cupón personal");
  if (p.firstOrderOnly) out.push("Solo en tu primera solicitud");
  if (p.maxUsesPerCustomer === 1) out.push("Un uso por cliente");
  else if (p.maxUsesPerCustomer && p.maxUsesPerCustomer > 1)
    out.push(`Hasta ${p.maxUsesPerCustomer} usos por cliente`);
  return out;
}

/** Condiciones completas para el detalle. */
export function promoConditions(p: Promo): string[] {
  const minimum = p.minOrderAmount > 0 ? `Pedido mínimo de ${money(p.minOrderAmount)}` : null;
  return [minimum, promoValidity(p), ...promoRestrictions(p)].filter(
    (line): line is string => Boolean(line),
  );
}

/** Lectura completa para lectores de pantalla. */
export function promoAccessibilityLabel(p: Promo): string {
  return [p.name, promoBenefit(p), promoMainCondition(p)].filter(Boolean).join(". ");
}
