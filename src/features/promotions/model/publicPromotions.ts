// Reward coupons are consumed through Mis canjes. Also rejects older cached CANJE codes
// that predate the isPersonal flag in the catalog response.
export function isPublicPromotion(promo: { code: string; isPersonal?: boolean; customerId?: string | null }) {
  return !promo.isPersonal && !promo.customerId && !/^CANJE-/i.test(promo.code);
}
