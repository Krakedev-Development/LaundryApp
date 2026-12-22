import AsyncStorage from "@react-native-async-storage/async-storage";
import { isPublicPromotion } from "../../features/promotions/model/publicPromotions";
import { parseImageCrop } from "../../features/promotions/model/imageCrop";
import {
  fallbackExtras,
  fallbackFacilities,
  fallbackGarments,
  fallbackPlans,
  fallbackPromos,
  fallbackRewards,
  fallbackServices,
  syncCatalogState,
  type CatalogGarment,
  type CatalogService,
  type CatalogSnapshot,
  type WeightRestriction,
  type WeightTier,
} from "../../domain/catalog";
import type {
  Facility,
  LoyaltyReward,
  MembershipPlan,
  OrderExtra,
  Promo,
} from "../../domain/models";
import { API_BASE_URL, apiClient } from "../api/apiClient";
import { getStoredAuthSession } from "../auth/authService";
import { withSession } from "../auth/withSession";

export const CATALOG_CACHE_KEY = "laundry.catalog.cache.v1";

interface BackendGarment {
  id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  basePrice: string | number;
  estimatedHours?: number | null;
  icon?: string | null;
  iconKey?: string;
  active?: boolean;
}

interface BackendService {
  id: string;
  name: string;
  description?: string | null;
  extraPrice: string | number;
  estimatedHours?: number | null;
  active?: boolean;
}

interface BackendExtra {
  id: string;
  name: string;
  description?: string;
  price: string | number;
  active?: boolean;
}

interface BackendMembership {
  id: string;
  name: string;
  description?: string | null;
  priceMonthly: string | number;
  interval?: "MONTHLY" | "QUARTERLY" | "YEARLY" | null;
  includedWeight?: string | number | null;
  weightUnit?: "KG" | "LB" | null;
  weeklyPickups?: number | null;
  garmentDiscountPercent: string | number;
  priorityService?: boolean;
  benefits?: string[];
  active?: boolean;
}

interface BackendOpeningHoursObject {
  code?: string;
  days?: number[];
  open?: string;
  close?: string;
  allowsCustomerPickup?: boolean;
}

interface BackendFacility {
  id: string;
  name: string;
  address: string;
  city?: string | null;
  phone?: string | null;
  openingHours?: string | BackendOpeningHoursObject | null;
  acceptsDropoff?: boolean;
  allowsPickup?: boolean;
  latitude: string | number;
  longitude: string | number;
  active?: boolean;
}

interface BackendPromo {
  id?: string;
  code: string;
  name?: string | null;
  discountType?: "PERCENTAGE" | "FIXED" | string;
  discountValue?: string | number;
  discountPercent?: string | number;
  fixedDiscount?: string | number;
  minOrderAmount?: string | number;
  description?: string;
  validUntil?: string | null;
  firstOrderOnly?: boolean;
  maxUsesPerCustomer?: number | null;
  isPersonal?: boolean;
  customerId?: string | null;
  imageUrl?: string | null;
  hasImage?: boolean;
  imageCrops?: Record<string, unknown> | null;
  active?: boolean;
}

export function resolvePromoMediaUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/i, "").replace(/\/+$/, "");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

interface BackendReward {
  id: string;
  title?: string;
  name?: string;
  pointsCost: string | number;
  description?: string;
  category?: string;
  fulfillmentType?: "NONE" | "WALLET_CREDIT" | "PROMO_COUPON" | null;
  walletCreditAmount?: string | number | null;
  couponDiscountType?: "PERCENTAGE" | "FIXED" | null;
  couponDiscountValue?: string | number | null;
  couponValidityDays?: number | null;
  active?: boolean;
}

const memoryCache = new Map<string, string>();

async function readCache(): Promise<CatalogSnapshot | null> {
  try {
    const raw =
      (await AsyncStorage.getItem(CATALOG_CACHE_KEY)) ??
      memoryCache.get(CATALOG_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CatalogSnapshot;
  } catch {
    const fallbackRaw = memoryCache.get(CATALOG_CACHE_KEY);
    if (!fallbackRaw) return null;
    try {
      return JSON.parse(fallbackRaw) as CatalogSnapshot;
    } catch {
      return null;
    }
  }
}

async function writeCache(partial: CatalogSnapshot): Promise<void> {
  const existing = (await readCache()) ?? {};
  const merged: CatalogSnapshot = { ...existing, ...partial };
  const serialized = JSON.stringify(merged);
  memoryCache.set(CATALOG_CACHE_KEY, serialized);
  try {
    await AsyncStorage.setItem(CATALOG_CACHE_KEY, serialized);
  } catch {
    // Fallback to in-memory cache in Node/headless environments
  }
}

function resolveGarmentIcon(icon?: string, name = ""): string {
  const key = (icon ?? "").toLowerCase();
  const label = name.toLowerCase();
  if (key.includes("-outline")) return key;
  if (
    key === "bedding" ||
    label.includes("edredón") ||
    label.includes("sábana") ||
    label.includes("plumón")
  ) {
    return "bed-outline";
  }
  if (key === "towel" || label.includes("toalla")) {
    return "layers-outline";
  }
  if (key === "suit" || label.includes("terno") || label.includes("traje")) {
    return "briefcase-outline";
  }
  if (key === "dress" || label.includes("vestido")) {
    return "sparkles-outline";
  }
  return "shirt-outline";
}

function resolveGarmentCategory(
  category: string | undefined,
  icon: string | undefined,
  name: string,
): string {
  if (category?.trim()) return category.trim();
  if (
    icon &&
    !/^(shirt|pants|suit|dress|bedding|towel)$/i.test(icon.trim()) &&
    !icon.includes("outline")
  ) {
    return icon.trim();
  }
  const label = name.toLowerCase();
  if (
    label.includes("edredón") ||
    label.includes("sábana") ||
    label.includes("plumón")
  )
    return "Hogar";
  if (label.includes("terno") || label.includes("traje")) return "Formal";
  if (label.includes("vestido")) return "Prendas delicadas";
  if (label.includes("chaqueta") || label.includes("abrigo") || label.includes("cuero"))
    return "Prendas exteriores";
  if (label.includes("pantalón") || label.includes("jean"))
    return "Prendas inferiores";
  return "Prendas superiores";
}

function mapGarment(raw: BackendGarment): CatalogGarment {
  const name = raw.name.trim();
  const isHeavy = /edredón|plumón|traje|terno|vestido|chaqueta|cuero/i.test(name);
  return {
    id: raw.id,
    name,
    description: raw.description?.trim() ?? undefined,
    category: resolveGarmentCategory(
      raw.category ?? undefined,
      raw.icon ?? undefined,
      name,
    ),
    basePrice: Number(raw.basePrice) || 0,
    estimatedHours: raw.estimatedHours ?? (isHeavy ? 48 : 24),
    iconKey: raw.iconKey ?? resolveGarmentIcon(raw.icon ?? undefined, name),
  };
}

function mapService(raw: BackendService): CatalogService {
  const name = raw.name.trim();
  return {
    id: raw.id,
    name,
    // Solo lo que definió el administrador: la app no inventa descripciones ni tiempos.
    description: raw.description?.trim() ?? "",
    extraPrice: Number(raw.extraPrice) || 0,
    estimatedHours: raw.estimatedHours ?? undefined,
  };
}

function mapExtra(raw: BackendExtra): OrderExtra {
  return {
    id: raw.id,
    name: raw.name.trim(),
    description:
      raw.description?.trim() || "Acabado especial para el cuidado de tu ropa.",
    price: Number(raw.price) || 0,
  };
}

function mapMembership(raw: BackendMembership): MembershipPlan {
  return {
    id: raw.id,
    name: raw.name.trim(),
    description: raw.description?.trim() || undefined,
    priceMonthly: Number(raw.priceMonthly) || 0,
    interval: raw.interval ?? "MONTHLY",
    includedWeight:
      raw.includedWeight != null ? Number(raw.includedWeight) || 0 : undefined,
    weightUnit: raw.weightUnit === "LB" ? "LB" : "KG",
    weeklyPickups:
      typeof raw.weeklyPickups === "number" ? raw.weeklyPickups : null,
    garmentDiscountPercent: Number(raw.garmentDiscountPercent) || 0,
    priorityService: Boolean(raw.priorityService),
    benefits: Array.isArray(raw.benefits) ? raw.benefits : [],
  };
}

function formatOpeningHours(
  openingHours: BackendFacility["openingHours"],
): { text: string; allowsCustomerPickup?: boolean } {
  if (!openingHours) {
    return { text: "Lun - Sáb: 08:00 - 20:00" };
  }
  if (typeof openingHours === "string") {
    return {
      text: openingHours.trim() || "Lun - Sáb: 08:00 - 20:00",
    };
  }
  const open = openingHours.open ?? "08:00";
  const close = openingHours.close ?? "20:00";
  const days = Array.isArray(openingHours.days) ? openingHours.days : [];
  const dayLabel =
    days.length >= 6
      ? "Lun - Sáb"
      : days.length === 5
        ? "Lun - Vie"
        : "Lun - Sáb";
  return {
    text: `${dayLabel}: ${open} - ${close}`,
    allowsCustomerPickup: openingHours.allowsCustomerPickup,
  };
}

function mapFacility(raw: BackendFacility): Facility {
  const address =
    raw.city && !raw.address.toLowerCase().includes(raw.city.toLowerCase())
      ? `${raw.address.trim()}, ${raw.city.trim()}`
      : raw.address.trim();
  const hoursInfo = formatOpeningHours(raw.openingHours);
  return {
    id: raw.id,
    name: raw.name.trim(),
    address,
    openingHours: hoursInfo.text,
    phone: raw.phone?.trim() || "+593 4 250 0000",
    acceptsDropoff: raw.acceptsDropoff ?? false,
    allowsPickup:
      raw.allowsPickup ?? hoursInfo.allowsCustomerPickup ?? true,
    latitude: Number(raw.latitude) || -2.1894,
    longitude: Number(raw.longitude) || -79.8891,
  };
}

function mapPromo(raw: BackendPromo): Promo {
  const discountValue = Number(raw.discountValue) || 0;
  const isPercentage =
    raw.discountType === "PERCENTAGE" || Number(raw.discountPercent) > 0;
  const discountPercent = isPercentage
    ? Number(raw.discountPercent ?? discountValue) || 0
    : 0;
  const fixedDiscount = !isPercentage
    ? Number(raw.fixedDiscount ?? discountValue) || 0
    : 0;
  return {
    code: raw.code.trim().toUpperCase(),
    name: raw.name?.trim() || undefined,
    discountPercent,
    fixedDiscount,
    minOrderAmount: Number(raw.minOrderAmount) || 0,
    description: raw.description?.trim() || "Promoción especial Laundry",
    validUntil: raw.validUntil ? raw.validUntil.slice(0, 10) : "2026-12-31",
    firstOrderOnly: Boolean(raw.firstOrderOnly),
    maxUsesPerCustomer: raw.maxUsesPerCustomer ?? null,
    isPersonal: Boolean(raw.isPersonal),
    imageUrl: resolvePromoMediaUrl(raw.imageUrl),
    imageCrops: raw.imageCrops
      ? {
          banner: parseImageCrop(raw.imageCrops.banner),
          card: parseImageCrop(raw.imageCrops.card),
          detail: parseImageCrop(raw.imageCrops.detail),
        }
      : undefined,
  };
}

async function resolveAccessToken(
  explicitToken?: string | null,
): Promise<string | null> {
  if (explicitToken !== undefined) return explicitToken;
  const session = await getStoredAuthSession();
  return session.accessToken;
}

export async function fetchGarments(
  accessToken?: string | null,
): Promise<CatalogGarment[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendGarment[] | BackendGarment>(
      "/catalog/garments",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const active = list.filter((item) => item && item.active !== false);
    const mapped = active.map(mapGarment);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ garments: mapped });
    await writeCache({ garments: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.garments?.length) {
      syncCatalogState({ garments: cached.garments });
      return cached.garments;
    }
  }
  return fallbackGarments;
}

export async function fetchServices(
  accessToken?: string | null,
): Promise<CatalogService[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendService[] | BackendService>(
      "/catalog/services",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const active = list.filter((item) => item && item.active !== false);
    const mapped = active.map(mapService);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ services: mapped });
    await writeCache({ services: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.services?.length) {
      syncCatalogState({ services: cached.services });
      return cached.services;
    }
  }
  return fallbackServices;
}

export async function fetchExtras(
  accessToken?: string | null,
): Promise<OrderExtra[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendExtra[] | BackendExtra>(
      "/catalog/extras",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const active = list.filter((item) => item && item.active !== false);
    const mapped = active.map(mapExtra);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ extras: mapped });
    await writeCache({ extras: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.extras?.length) {
      syncCatalogState({ extras: cached.extras });
      return cached.extras;
    }
  }
  return fallbackExtras;
}

export async function fetchMemberships(
  accessToken?: string | null,
): Promise<MembershipPlan[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendMembership[] | BackendMembership>(
      "/catalog/memberships",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const active = list.filter((item) => item && item.active !== false);
    const mapped = active.map(mapMembership);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ plans: mapped });
    await writeCache({ plans: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.plans?.length) {
      syncCatalogState({ plans: cached.plans });
      return cached.plans;
    }
  }
  return fallbackPlans;
}

export async function fetchFacilities(
  accessToken?: string | null,
): Promise<Facility[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendFacility[] | BackendFacility>(
      "/facilities",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const active = list.filter((item) => item && item.active !== false);
    const mapped = active.map(mapFacility);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ facilities: mapped });
    await writeCache({ facilities: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.facilities?.length) {
      syncCatalogState({ facilities: cached.facilities });
      return cached.facilities;
    }
  }
  return fallbackFacilities;
}

export async function fetchPromotions(
  accessToken?: string | null,
): Promise<Promo[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendPromo[] | BackendPromo>(
      "/catalog/promotions",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const mapped: Promo[] = list
      .filter((item) => item && item.code && item.active !== false && isPublicPromotion(item))
      .map(mapPromo);
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ promos: mapped });
    await writeCache({ promos: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.promos?.length) {
      const publicPromos = cached.promos.filter(isPublicPromotion);
      syncCatalogState({ promos: publicPromos });
      return publicPromos;
    }
  }
  return fallbackPromos;
}

export async function fetchRewards(
  accessToken?: string | null,
): Promise<LoyaltyReward[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendReward[] | BackendReward>(
      "/catalog/rewards",
      token ? { accessToken: token } : undefined,
    );
    const list = Array.isArray(data) ? data : data ? [data] : [];
    const mapped: LoyaltyReward[] = list
      .filter(
        (item) => item && (item.title || item.name) && item.active !== false,
      )
      .map((item) => ({
        id: item.id,
        title: (item.title ?? item.name ?? "Recompensa").trim(),
        pointsCost: Number(item.pointsCost) || 0,
        description:
          item.description?.trim() || "Canjeable con tus puntos disponibles.",
        category: item.category?.trim() || "Beneficios",
        fulfillmentType: item.fulfillmentType ?? "NONE",
        walletCreditAmount:
          item.walletCreditAmount != null ? Number(item.walletCreditAmount) : null,
        couponDiscountType: item.couponDiscountType ?? null,
        couponDiscountValue:
          item.couponDiscountValue != null ? Number(item.couponDiscountValue) : null,
        couponValidityDays: item.couponValidityDays ?? null,
      }));
    // El servidor respondió: su lista manda, aunque venga vacía (todo desactivado).
    syncCatalogState({ rewards: mapped });
    await writeCache({ rewards: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.rewards?.length) {
      syncCatalogState({ rewards: cached.rewards });
      return cached.rewards;
    }
  }
  return fallbackRewards;
}

interface BackendWeightTier {
  id: string;
  name: string;
  estimatedWeightLb: string | number;
  pricePerPound: string | number;
  active?: boolean;
}

interface BackendWeightRestriction {
  id: string;
  text: string;
  active?: boolean;
}

// Bolsas del servicio por peso, en el orden que define el administrador.
export async function fetchWeightTiers(
  accessToken?: string | null,
): Promise<WeightTier[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendWeightTier[]>(
      "/catalog/weight-tiers",
      token ? { accessToken: token } : undefined,
    );
    const mapped: WeightTier[] = (Array.isArray(data) ? data : [])
      .filter((item) => item && item.active !== false)
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        estimatedWeightLb: Number(item.estimatedWeightLb) || 0,
        pricePerPound: Number(item.pricePerPound) || 0,
      }))
      // Una bolsa sin precio válido no se puede cobrar: no se ofrece.
      .filter((item) => item.estimatedWeightLb > 0 && item.pricePerPound > 0);
    syncCatalogState({ weightTiers: mapped });
    await writeCache({ weightTiers: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.weightTiers) {
      syncCatalogState({ weightTiers: cached.weightTiers });
      return cached.weightTiers;
    }
  }
  return [];
}

export async function fetchWeightRestrictions(
  accessToken?: string | null,
): Promise<WeightRestriction[]> {
  try {
    const token = await resolveAccessToken(accessToken);
    const data = await apiClient.get<BackendWeightRestriction[]>(
      "/catalog/weight-restrictions",
      token ? { accessToken: token } : undefined,
    );
    const mapped: WeightRestriction[] = (Array.isArray(data) ? data : [])
      .filter((item) => item && item.text && item.active !== false)
      .map((item) => ({ id: item.id, text: item.text.trim() }));
    syncCatalogState({ weightRestrictions: mapped });
    await writeCache({ weightRestrictions: mapped });
    return mapped;
  } catch {
    const cached = await readCache();
    if (cached?.weightRestrictions) {
      syncCatalogState({ weightRestrictions: cached.weightRestrictions });
      return cached.weightRestrictions;
    }
  }
  return [];
}

export async function syncFullCatalog(
  accessToken?: string | null,
): Promise<{
  garments: CatalogGarment[];
  services: CatalogService[];
  extras: OrderExtra[];
  memberships: MembershipPlan[];
  facilities: Facility[];
  promos: Promo[];
  rewards: LoyaltyReward[];
  weightTiers: WeightTier[];
  weightRestrictions: WeightRestriction[];
}> {
  const token = await resolveAccessToken(accessToken);
  const [
    garmentsList,
    servicesList,
    extrasList,
    membershipsList,
    facilitiesList,
    promosList,
    rewardsList,
    weightTiersList,
    weightRestrictionsList,
  ] = await Promise.all([
    fetchGarments(token),
    fetchServices(token),
    fetchExtras(token),
    fetchMemberships(token),
    fetchFacilities(token),
    fetchPromotions(token),
    fetchRewards(token),
    fetchWeightTiers(token),
    fetchWeightRestrictions(token),
  ]);
  return {
    garments: garmentsList,
    services: servicesList,
    extras: extrasList,
    memberships: membershipsList,
    facilities: facilitiesList,
    promos: promosList,
    rewards: rewardsList,
    weightTiers: weightTiersList,
    weightRestrictions: weightRestrictionsList,
  };
}

export interface ValidatePromotionResponse {
  valid: true;
  promotion: {
    id: string;
    code: string;
    name?: string | null;
    description?: string | null;
    discountType: "PERCENTAGE" | "FIXED";
    discountValue: string | number;
    minOrderAmount?: string | number | null;
    firstOrderOnly?: boolean;
    maxUsesPerCustomer?: number | null;
    isPersonal?: boolean;
  };
  estimatedDiscount: number | null;
}

export function validatePromotion(
  code: string,
  subtotal?: number,
): Promise<ValidatePromotionResponse> {
  return withSession((accessToken) =>
    apiClient.post<ValidatePromotionResponse>(
      "/catalog/promotions/validate",
      { code: code.trim().toUpperCase(), ...(subtotal !== undefined ? { subtotal } : {}) },
      { accessToken },
    ),
  );
}

export const catalogService = {
  fetchGarments,
  fetchServices,
  fetchExtras,
  fetchMemberships,
  fetchFacilities,
  fetchPromotions,
  fetchRewards,
  fetchWeightTiers,
  fetchWeightRestrictions,
  syncFullCatalog,
  validatePromotion,
};
