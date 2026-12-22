import { retainNotification } from "./notificationRetention";
import {
  isCustomerHandoff,
  type CustomerHandoffType,
} from "./customerHandoffs";
import { authenticateSession } from "@laundry/mobile-auth";
import {
  formatOrderCode,
  mapBackendOrderToDomain,
  type BackendOrderDetails,
  type BackendOrderSummary,
  type CustomerAddress,
} from "../services/orders/orderService";
import {
  authService,
  CLIENT_ONLY_ERROR_MESSAGE,
  type AuthUser,
} from "../services/auth/authService";
import {
  addCard,
  addBankAccount,
  setDefaultPaymentMethod,
  removePaymentMethod,
  type CardInput,
  type BankAccountInput,
} from "./paymentMethods";
import {
  extras,
  facilities,
  garments,
  initialSlots,
  plans,
  promos,
  services,
  type WeightTier,
} from "./catalog";
import {
  handoffLabels,
  modeFor,
  pickupStatuses,
  round,
  statusLabels,
  terminalStatuses,
  type Address,
  type AppState,
  type Customer,
  type Leg,
  type Method,
  type NotificationItem,
  type Order,
  type OrderItem,
  type OrderPricing,
  type OrderStatus,
  type PricingModel,
  type Role,
  type TimeSlot,
} from "./models";
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function scheduleDate(date: string, now = new Date()): string {
  if (/^hoy$/i.test(date)) return today(now);
  if (/^mañana$/i.test(date)) return today(new Date(now.getTime() + 86400000));
  return date;
}
// El producto arranca sin datos: el cliente, sus pedidos y su billetera llegan de la API.
export function initializeState(now = new Date()): AppState {
  const s: AppState = {
    version: 1,
    customers: [],
    session: null,
    accounts: [],
    orders: [],
    customerCharges: [],
    walletTransactions: [],
    paymentMethods: [],
    loyaltyRedemptions: [],
    notifications: [],
    chatMessages: {},
    timeSlots: [],
    rescheduleRequests: [],
  };
  refreshSchedule(s, now);
  return s;
}
export function refreshSchedule(s: AppState, now = new Date()): void {
  for (let day = 0; day <= 7; day++) {
    const date = today(new Date(now.getTime() + day * 86400000));
    for (const template of initialSlots) {
      if (
        day === 0 &&
        ["DRIVER_DELIVERY", "FACILITY_PICKUP"].includes(template.context)
      )
        continue;
      if (
        s.timeSlots.some(
          (slot) =>
            slot.date === date &&
            slot.context === template.context &&
            slot.startTime === template.startTime &&
            slot.endTime === template.endTime,
        )
      )
        continue;
      s.timeSlots.push({
        ...template,
        id: `${template.id}:${date}`,
        date,
        reservedCount: 0,
      });
    }
  }
}
// Cliente de la sesión activa; sin sesión no hay cliente.
export function findCustomer(s: AppState): Customer | undefined {
  return s.customers.find((c) => c.id === s.session?.id);
}
export function currentCustomer(s: AppState): Customer {
  const customer = findCustomer(s);
  if (!customer) throw Error("No hay un cliente con sesión activa.");
  return customer;
}
export function visibleOrders(s: AppState): Order[] {
  if (!s.session || s.session.role !== "CLIENT") return [];
  return s.orders.filter((o) => o.customerId === s.session!.id);
}
export function slotContext(
  leg: "INBOUND" | "OUTBOUND",
  method: Method,
): TimeSlot["context"] {
  if (leg === "INBOUND" && method !== "DRIVER")
    throw Error("La recogida debe ser a domicilio.");
  return leg === "INBOUND"
    ? "DRIVER_PICKUP"
    : method === "DRIVER"
      ? "DRIVER_DELIVERY"
      : "FACILITY_PICKUP";
}
export function slotRange(slot: TimeSlot): string {
  return `${slot.startTime} - ${slot.endTime}`;
}
export function isLateCancellation(o: Order, now = new Date()): boolean {
  const leg = o.fulfillmentPlan.inbound;
  const time = new Date(
    `${scheduleDate(leg.scheduledDate, now)}T${leg.timeSlotText.slice(0, 5)}:00-05:00`,
  ).getTime();
  return (
    (pickupStatuses.includes(o.status) && o.status !== "PICKUP_ASSIGNED") ||
    (Number.isFinite(time) && time - now.getTime() < 3600000)
  );
}
export function calculatePricing(
  items: OrderItem[],
  extraIds: string[],
  model: PricingModel,
  tier: string,
  promoCode?: string,
  now = new Date(),
): OrderPricing {
  const itemsSubtotal =
    model === "FIXED"
      ? round(items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0))
      : 0;
  const extrasTotal = round(
    extras
      .filter((e) => extraIds.includes(e.id))
      .reduce((sum, e) => sum + e.price, 0),
  );
  const promo = promos.find((p) => p.code === promoCode?.trim().toUpperCase());
  if (promoCode?.trim() && !promo)
    throw Error("El código promocional no existe.");
  if (
    promo &&
    model === "FIXED" &&
    (itemsSubtotal < promo.minOrderAmount || today(now) > promo.validUntil)
  )
    throw Error(
      `La promoción requiere ${promo.minOrderAmount.toFixed(2)} en prendas y debe estar vigente.`,
    );
  const discount =
    model === "FIXED" && promo
      ? round(
          promo.discountPercent
            ? (itemsSubtotal * promo.discountPercent) / 100
            : promo.fixedDiscount,
        )
      : 0;
  const plan = plans.find(
    (p) => p.id === tier || p.name === tier,
  );
  const membershipBenefitDiscount =
    model === "FIXED"
      ? round((itemsSubtotal * (plan?.garmentDiscountPercent ?? 0)) / 100)
      : 0;
  return {
    itemsSubtotal,
    extrasTotal,
    discount,
    membershipBenefitDiscount,
    deliveryFee: 0,
    total: round(
      Math.max(
        0,
        itemsSubtotal + extrasTotal - discount - membershipBenefitDiscount,
      ),
    ),
  };
}
export interface CreateOrderInput {
  items: OrderItem[];
  extraIds: string[];
  inbound: Leg;
  outbound: Leg;
  pricingModel: PricingModel;
  // Servicio por peso: bolsa elegida; de ella salen las libras estimadas y el precio por libra.
  weightTier?: WeightTier;
  promoCode?: string;
  paymentMethod: string;
  notes: string;
}
export class LaundryRepository {
  constructor(
    public state: AppState,
    public now = new Date(),
  ) {}
  private id(prefix: string): string {
    return `${prefix}-${this.now.getTime()}-${Math.random().toString(36).slice(2, 10)}`;
  }
  private stamp(): string {
    return this.now.toISOString();
  }
  private client(): Customer {
    if (this.state.session?.role !== "CLIENT")
      throw Error("Esta acción requiere una sesión de cliente.");
    return this.state.customers.find((c) => c.id === this.state.session!.id)!;
  }
  private order(id: string, role?: Role): Order {
    const o = visibleOrders(this.state).find((o) => o.id === id);
    if (!o || (role && this.state.session?.role !== role))
      throw Error("No tienes acceso a esta solicitud.");
    return o;
  }
  private active(o: Order): void {
    if (terminalStatuses.includes(o.status))
      throw Error("La solicitud ya está cerrada.");
  }
  private notify(o: Order, title: string, body: string): void {
    this.state.notifications.unshift({
      id: this.id("notif"),
      customerId: o.customerId,
      title,
      body,
      category: "PEDIDO",
      timeAgo: "Ahora",
      isRead: false,
      relatedOrderId: o.id,
    });
  }
  private event(
    o: Order,
    status: OrderStatus,
    description = "",
    title: string = statusLabels[status],
  ): void {
    o.status = status;
    const index = o.timeline.findIndex(
      (e) => e.status === status && !e.completed,
    );
    if (index >= 0)
      o.timeline.slice(0, index + 1).forEach((e) => {
        if (!e.completed) {
          e.completed = true;
          e.timestamp = this.stamp();
        }
      });
    o.timeline.push({
      status,
      title,
      description,
      timestamp: this.stamp(),
      completed: true,
    });
    this.notify(o, title, description || statusLabels[status]);
  }
  private debit(
    customer: Customer,
    amount: number,
    reference: string,
    description: string,
    method = "Billetera",
  ): void {
    if (!Number.isFinite(amount) || amount < 0) throw Error("Monto inválido.");
    if (/billetera/i.test(method)) {
      if (customer.walletBalance < amount)
        throw Error(
          "Saldo insuficiente. Recarga tu billetera o paga por transferencia.",
        );
      customer.walletBalance = round(customer.walletBalance - amount);
      this.state.walletTransactions.unshift({
        id: this.id("tx"),
        customerId: customer.id,
        amount,
        type: "DEBIT",
        reference,
        description,
        date: this.stamp(),
      });
    }
  }
  login(email: string, passwordHash: string): void {
    this.state.session = authenticateSession(
      this.state.accounts,
      email,
      passwordHash,
      "CLIENT",
    );
  }
  authenticateFromApi(
    user: AuthUser,
    passwordHash = "",
    kycStatusOverride?: Customer["kycStatus"],
  ): void {
    if (!user || user.role !== "CLIENT") {
      throw Error(CLIENT_ONLY_ERROR_MESSAGE);
    }
    const normalizedEmail = user.email.trim().toLowerCase();
    const cleanName = user.name.trim() || normalizedEmail;
    const cleanPhone = (user.phone ?? "").trim();

    let customer = this.state.customers.find(
      (c) => c.id === user.id || c.email.toLowerCase() === normalizedEmail,
    );
    const previousId = customer?.id;

    if (customer) {
      customer.id = user.id;
      customer.name = cleanName;
      customer.email = normalizedEmail;
      if (cleanPhone) {
        customer.phone = cleanPhone;
        if (!customer.billingPhone) customer.billingPhone = cleanPhone;
      }
      customer.billingName = cleanName;
      customer.billingEmail = normalizedEmail;
      const serverKyc = kycStatusOverride ?? user.kycStatus;
      if (serverKyc) customer.kycStatus = serverKyc;
      if (user.membershipPlan !== undefined) {
        customer.membershipPlanId = user.membershipPlan?.id ?? null;
        customer.membershipTier = user.membershipPlan?.name ?? "";
      }
      if (user.membershipStatus !== undefined)
        customer.membershipStatus = user.membershipStatus;
      if (user.membershipExpiresAt !== undefined)
        customer.membershipExpiresAt = user.membershipExpiresAt;
      if (user.pointsBalance !== undefined && user.pointsBalance !== null)
        customer.loyaltyPoints = user.pointsBalance;
      if (previousId && previousId !== user.id) {
        this.state.orders.forEach((o) => {
          if (o.customerId === previousId) o.customerId = user.id;
        });
        this.state.customerCharges.forEach((ch) => {
          if (ch.customerId === previousId) ch.customerId = user.id;
        });
        this.state.walletTransactions.forEach((tx) => {
          if (tx.customerId === previousId) tx.customerId = user.id;
        });
        this.state.paymentMethods.forEach((pm) => {
          if (pm.customerId === previousId) pm.customerId = user.id;
        });
        this.state.loyaltyRedemptions.forEach((lr) => {
          if (lr.customerId === previousId) lr.customerId = user.id;
        });
        this.state.notifications.forEach((n) => {
          if (n.customerId === previousId) n.customerId = user.id;
        });
      }
    } else {
      customer = {
        id: user.id,
        name: cleanName,
        email: normalizedEmail,
        phone: cleanPhone,
        kycStatus: kycStatusOverride ?? user.kycStatus ?? "NOT_SUBMITTED",
        kycDocumentType: "Cédula de Identidad",
        addresses: [],
        walletBalance: 0,
        loyaltyPoints: user.pointsBalance ?? 0,
        // Sin plan elegido no hay membresía (cadena vacía); el servidor lo informa.
        membershipTier: user.membershipPlan?.name ?? "",
        membershipPlanId: user.membershipPlan?.id ?? null,
        membershipStatus: user.membershipStatus ?? null,
        membershipExpiresAt: user.membershipExpiresAt ?? null,
        billingName: cleanName,
        billingTaxId: "",
        billingEmail: normalizedEmail,
        billingPhone: cleanPhone,
        billingAddress: "",
      };
      this.state.customers.push(customer);
    }

    const existingAccount = this.state.accounts.find(
      (a) => a.id === user.id || a.email.toLowerCase() === normalizedEmail,
    );
    if (existingAccount) {
      existingAccount.id = user.id;
      existingAccount.email = normalizedEmail;
      existingAccount.role = "CLIENT";
      if (passwordHash) existingAccount.passwordHash = passwordHash;
    } else {
      this.state.accounts.push({
        id: user.id,
        email: normalizedEmail,
        role: "CLIENT",
        passwordHash,
      });
    }

    this.state.session = { id: user.id, role: "CLIENT" };
  }
  async loginWithApi(
    email: string,
    password: string,
    passwordHash = "",
  ): Promise<AuthUser> {
    const response = await authService.login({ email, password });
    this.authenticateFromApi(response.user, passwordHash);
    return response.user;
  }
  async registerWithApi(
    firstName: string,
    lastName: string,
    email: string,
    phone: string,
    password: string,
    passwordHash = "",
  ): Promise<AuthUser> {
    const cleanEmail = email.trim().toLowerCase();
    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !/^\S+@\S+\.\S+$/.test(cleanEmail) ||
      phone.replace(/\D/g, "").length < 8
    ) {
      throw Error("Revisa nombre, apellido, correo y teléfono.");
    }
    const response = await authService.register({
      firstName,
      lastName,
      email: cleanEmail,
      phone: phone.trim(),
      password,
    });
    this.authenticateFromApi(response.user, passwordHash);
    return response.user;
  }
  syncAddressesFromApi(addresses: (CustomerAddress | Address)[]): void {
    const c = this.client();
    if (!addresses?.length) return;
    c.addresses = addresses.map((a) => ({
      id: a.id,
      title: a.title,
      fullAddress: a.fullAddress,
      reference: a.reference ?? "",
      isPrimary: !!a.isPrimary,
      latitude: Number(a.latitude),
      longitude: Number(a.longitude),
    }));
  }
  syncOrdersFromApi(
    backendOrders: (BackendOrderSummary | BackendOrderDetails)[],
  ): void {
    const c = this.client();
    if (!backendOrders) return;
    backendOrders.forEach((raw) => {
      const code = formatOrderCode(raw);
      const existingIndex = this.state.orders.findIndex(
        (o) =>
          o.id === code ||
          o.id === raw.id ||
          (o as unknown as { backendId?: string }).backendId === raw.id,
      );
      const domainOrder = mapBackendOrderToDomain(raw, {
        id: c.id,
        name: c.name,
        phone: c.phone,
      });
      (domainOrder as unknown as { backendId?: string }).backendId = raw.id;

      if (existingIndex >= 0) {
        const prev = this.state.orders[existingIndex];
        if (prev.backendVersion !== undefined && raw.version < prev.backendVersion) return;
        this.state.orders[existingIndex] = {
          ...prev,
          ...domainOrder,
          items:
            "items" in raw && Array.isArray(raw.items)
              ? domainOrder.items
              : prev.items,
          fulfillmentPlan: "legs" in raw && Array.isArray(raw.legs) ? domainOrder.fulfillmentPlan : prev.fulfillmentPlan,
          pickup: "legs" in raw && Array.isArray(raw.legs) ? domainOrder.pickup : prev.pickup,
          delivery: "legs" in raw && Array.isArray(raw.legs) ? domainOrder.delivery : prev.delivery,
          pricing: "itemsSubtotal" in raw ? domainOrder.pricing : { ...prev.pricing, total: domainOrder.pricing.total },
          scheduling: "scheduling" in raw ? domainOrder.scheduling : prev.scheduling,
          paymentMethod: "paymentMethodKind" in raw ? domainOrder.paymentMethod : prev.paymentMethod,
          pricingModel: "pricingModel" in raw ? domainOrder.pricingModel : prev.pricingModel,
          weightTierName: "weightTier" in raw ? domainOrder.weightTierName : prev.weightTierName,
          estimatedWeightLb: "estimatedWeightLb" in raw ? domainOrder.estimatedWeightLb : prev.estimatedWeightLb,
          facilityName: "facility" in raw ? domainOrder.facilityName : prev.facilityName,
          // La lista llega sin eventos: se conserva el historial ya cargado desde el detalle.
          timeline:
            "events" in raw && raw.events?.length
              ? domainOrder.timeline
              : prev.timeline?.length
                ? prev.timeline
                : domainOrder.timeline,
        };
      } else {
        this.state.orders.unshift(domainOrder);
      }
    });
  }
  registerApiOrder(
    apiOrder: BackendOrderDetails | BackendOrderSummary,
    input?: Partial<CreateOrderInput>,
  ): Order {
    const c = this.client();
    const code = formatOrderCode(apiOrder);
    const mapped = mapBackendOrderToDomain(apiOrder, {
      id: c.id,
      name: c.name,
      phone: c.phone,
    });
    (mapped as unknown as { backendId?: string }).backendId = apiOrder.id;

    if (input?.items?.length) {
      mapped.items = clone(input.items);
    }
    if (input?.inbound) {
      mapped.fulfillmentPlan.inbound = clone(input.inbound);
      mapped.pickup.addressFull = input.inbound.addressFull;
      mapped.pickup.date = input.inbound.scheduledDate;
      mapped.pickup.timeSlot = input.inbound.timeSlotText;
      if (input.inbound.addressId) mapped.pickup.addressId = input.inbound.addressId;
    }
    if (input?.outbound) {
      mapped.fulfillmentPlan.outbound = clone(input.outbound);
      mapped.delivery.addressFull = input.outbound.addressFull;
      mapped.delivery.date = input.outbound.scheduledDate;
      mapped.delivery.timeSlot = input.outbound.timeSlotText;
      if (input.outbound.addressId) mapped.delivery.addressId = input.outbound.addressId;
    }

    this.state.orders = this.state.orders.filter(
      (o) =>
        o.id !== code &&
        o.id !== apiOrder.id &&
        (o as unknown as { backendId?: string }).backendId !== apiOrder.id,
    );
    this.state.orders.unshift(mapped);
    return mapped;
  }
  logout(): void {
    void authService.logout();
    this.state.session = null;
  }
  addPaymentCard(input: CardInput): string {
    return addCard(
      this.state,
      this.client().id,
      input,
      this.id("pm"),
      this.now,
    );
  }
  addPaymentBankAccount(input: BankAccountInput): string {
    return addBankAccount(this.state, this.client().id, input, this.id("pm"));
  }
  setDefaultPaymentMethod(id: string): void {
    setDefaultPaymentMethod(this.state, this.client().id, id);
  }
  removePaymentMethod(id: string): void {
    removePaymentMethod(this.state, this.client().id, id);
  }
  changePassword(currentHash: string, newHash: string): void {
    const a = this.state.accounts.find((a) => a.id === this.state.session?.id);
    if (!a || a.passwordHash !== currentHash)
      throw Error("La contraseña actual es incorrecta.");
    a.passwordHash = newHash;
  }
  // El servidor decide el estado de la verificación; aquí solo se refleja.
  setKycStatus(
    status: Customer["kycStatus"],
    rejectionReason?: string | null,
  ): void {
    const c = this.client();
    c.kycStatus = status;
    if (status === "REJECTED" && rejectionReason)
      c.kycRejectionReason = rejectionReason;
    else delete c.kycRejectionReason;
  }
  canCreateNewOrder(): boolean {
    const c = this.client();
    return (
      c.kycStatus === "APPROVED" &&
      !this.state.customerCharges.some(
        (ch) => ch.customerId === c.id && ch.status === "PENDING",
      )
    );
  }
  private reserve(
    leg: Leg,
    context: TimeSlot["context"],
    release = false,
  ): void {
    const slot = this.state.timeSlots.find((s) => s.id === leg.timeSlotId);
    if (release) {
      if (slot) slot.reservedCount = Math.max(0, slot.reservedCount - 1);
      return;
    }
    const end = slot
      ? new Date(`${slot.date}T${slot.endTime}:00-05:00`).getTime()
      : 0;
    if (
      !slot ||
      slot.context !== context ||
      !slot.active ||
      slot.reservedCount >= slot.capacity ||
      slot.date !== leg.scheduledDate ||
      slotRange(slot) !== leg.timeSlotText ||
      end <= this.now.getTime()
    )
      throw Error("La franja no está disponible. Selecciona otro horario.");
    slot.reservedCount++;
  }
  private validateLeg(leg: Leg): void {
    if (
      !leg.addressFull.trim() ||
      !Number.isFinite(leg.latitude) ||
      !Number.isFinite(leg.longitude) ||
      Math.abs(leg.latitude) > 90 ||
      Math.abs(leg.longitude) > 180
    )
      throw Error("Selecciona una dirección válida.");
    if (
      leg.method === "CUSTOMER" &&
      !facilities.some((f) => f.id === leg.facilityId)
    )
      throw Error("Selecciona una sede válida.");
  }
  createOrder(input: CreateOrderInput): Order {
    modeFor(input.inbound.method, input.outbound.method);
    const c = this.client();
    if (!this.canCreateNewOrder())
      throw Error(
        "Completa tu verificación y regulariza los cargos antes de solicitar.",
      );
    if (input.pricingModel === "FIXED" && !input.items.length)
      throw Error("Agrega al menos una prenda.");
    input.items.forEach((i) => {
      const g = garments.find((g) => g.id === i.id),
        svc = services.find((s) => s.name === i.serviceType);
      if (
        !g ||
        !svc ||
        !Number.isSafeInteger(i.quantity) ||
        i.quantity <= 0 ||
        i.unitPrice !== round(g.basePrice + svc.extraPrice)
      )
        throw Error("Revisa las prendas y sus precios.");
    });
    const tier = input.pricingModel === "PER_WEIGHT" ? input.weightTier : undefined;
    if (
      input.pricingModel === "PER_WEIGHT" &&
      (!tier || !(tier.estimatedWeightLb > 0) || !(tier.pricePerPound > 0))
    )
      throw Error("Elige cuántas bolsas entregarás.");
    this.validateLeg(input.inbound);
    this.validateLeg(input.outbound);
    const inboundTime = new Date(
      `${input.inbound.scheduledDate}T${input.inbound.timeSlotText.slice(0, 5)}:00-05:00`,
    ).getTime();
    const outboundTime = new Date(
      `${input.outbound.scheduledDate}T${input.outbound.timeSlotText.slice(0, 5)}:00-05:00`,
    ).getTime();
    if (!Number.isFinite(inboundTime) || outboundTime <= inboundTime)
      throw Error("La salida debe ser posterior a la entrada.");
    const pricing = calculatePricing(
      input.items,
      input.extraIds,
      input.pricingModel,
      c.membershipPlanId || c.membershipTier,
      input.promoCode,
      this.now,
    );
    this.reserve(input.inbound, slotContext("INBOUND", input.inbound.method));
    this.reserve(
      input.outbound,
      slotContext("OUTBOUND", input.outbound.method),
    );
    const id = `SOL-${Math.max(4587, ...this.state.orders.map((o) => (/^SOL-\d+$/.test(o.id) ? Number(o.id.slice(4)) : 0))) + 1}`;
    if (input.pricingModel === "FIXED")
      this.debit(c, pricing.total, id, `Pago de ${id}`, input.paymentMethod);
    const inbound = clone(input.inbound),
      outbound = clone(input.outbound);
    const order: Order = {
      id,
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      status: "PICKUP_ASSIGNED",
      priority: false,
      items: input.pricingModel === "FIXED" ? clone(input.items) : [],
      extras: clone(extras.filter((e) => input.extraIds.includes(e.id))),
      pricing,
      promotionCode: input.promoCode,
      pickup: {
        addressId: inbound.addressId ?? inbound.facilityId!,
        addressTitle: inbound.facilityName ?? "Domicilio",
        addressFull: inbound.addressFull,
        date: inbound.scheduledDate,
        timeSlot: inbound.timeSlotText,
        notes: input.notes,
      },
      delivery: {
        addressId: outbound.addressId ?? outbound.facilityId!,
        addressTitle: outbound.facilityName ?? "Domicilio",
        addressFull: outbound.addressFull,
        date: outbound.scheduledDate,
        timeSlot: outbound.timeSlotText,
      },
      facilityName:
        inbound.facilityName ?? outbound.facilityName ?? facilities[0].name,
      paymentMethod: input.paymentMethod,
      paymentStatus:
        input.pricingModel === "FIXED" ? "PAGADO" : "PENDIENTE_PESO",
      timeline: [],
      createdAt: this.stamp(),
      fulfillmentPlan: {
        mode: modeFor(inbound.method, outbound.method),
        inbound,
        outbound,
      },
      pricingModel: input.pricingModel,
      pricingStatus:
        input.pricingModel === "FIXED" ? "FINAL" : "PENDING_WEIGHT",
      estimatedWeightLb: tier?.estimatedWeightLb,
      pricePerLb: tier?.pricePerPound ?? 0,
      weightTierName: tier?.name,
      handoffs: [],
      adjustments: [],
      canChangeOutboundMethod: true,
    };
    this.addHandoff(order, "CUSTOMER_TO_DRIVER");
    const statuses: OrderStatus[] = [
      "CONFIRMED",
      order.status,
      "AT_FACILITY",
      "IN_PROCESS",
      outbound.method === "DRIVER" ? "READY_FOR_DELIVERY" : "READY_FOR_PICKUP",
      "COMPLETED",
    ];
    order.timeline = statuses.map((s, i) => ({
      status: s,
      title: statusLabels[s],
      description: "",
      timestamp: i < 2 ? this.stamp() : "Pendiente",
      completed: i < 2,
    }));
    if (input.pricingModel === "FIXED")
      c.loyaltyPoints += Math.floor(pricing.total * 10);
    this.state.orders.unshift(order);
    this.notify(
      order,
      `Solicitud ${id} agendada`,
      "Tu modalidad, agenda y códigos están listos.",
    );
    return order;
  }
  private addHandoff(
    o: Order,
    type: CustomerHandoffType,
    pending = false,
  ): void {
    if (!isCustomerHandoff({ type }))
      throw Error("El ingreso del cliente en sede ya no está disponible.");
    if (
      o.handoffs.some(
        (h) => h.type === type && ["ACTIVE", "PENDING"].includes(h.status),
      )
    )
      return;
    const code = String(100000 + Math.floor(Math.random() * 900000));
    o.handoffs.push({
      id: this.id("h"),
      orderId: o.id,
      type,
      status: pending ? "PENDING" : "ACTIVE",
      qrToken: this.id(`QR-${o.id}`),
      fallbackCode: code,
      title: handoffLabels[type],
      description:
        "Presenta este código únicamente al realizar la transferencia de tus prendas.",
      createdAt: this.stamp(),
    });
  }
  regenerateHandoffCode(orderId: string, handoffId: string): void {
    const o = this.order(orderId, "CLIENT");
    const h = o.handoffs.find((h) => h.id === handoffId);
    if (!h || !isCustomerHandoff(h) || h.status !== "ACTIVE")
      throw Error("El código ya no está activo.");
    const oldCode = h.fallbackCode;
    do {
      h.fallbackCode = String(100000 + Math.floor(Math.random() * 900000));
    } while (h.fallbackCode === oldCode);
    h.qrToken = this.id(`QR-${o.id}`);
  }
  approveAdjustment(
    orderId: string,
    adjustmentId: string,
    accept = true,
  ): void {
    const o = this.order(orderId, "CLIENT");
    this.active(o);
    const a = o.adjustments.find((a) => a.id === adjustmentId);
    if (!a || a.status !== "PENDING_CUSTOMER")
      throw Error("El ajuste ya fue resuelto.");
    a.status = accept ? "APPROVED" : "REJECTED";
    a.resolvedAt = this.stamp();
    if (accept) o.pricing.total = round(o.pricing.total + a.amountDifference);
    this.event(
      o,
      "IN_PROCESS",
      accept
        ? "El ajuste fue aprobado y la ropa continúa en lavado."
        : "El ajuste fue rechazado. Continúa el tratamiento original.",
      accept ? "Ajuste aprobado" : "Ajuste rechazado",
    );
  }
  confirmWeightAndPay(orderId: string, method = "Billetera"): void {
    const o = this.order(orderId, "CLIENT");
    const c = this.client();
    if (
      o.pricingModel !== "PER_WEIGHT" ||
      o.pricingStatus !== "CALCULATED" ||
      o.paymentStatus === "PAGADO"
    )
      throw Error("No hay un pesaje pendiente de pago.");
    this.debit(
      c,
      o.pricing.total,
      o.id,
      `Pago final por peso de ${o.id}`,
      method,
    );
    o.paymentMethod = method;
    o.paymentStatus = "PAGADO";
    o.pricingStatus = "FINAL";
    c.loyaltyPoints += Math.floor(o.pricing.total * 10);
    this.event(
      o,
      "IN_PROCESS",
      "Peso y valor final confirmados. Pago registrado.",
    );
  }
  private editable(o: Order, legName: "INBOUND" | "OUTBOUND"): void {
    this.active(o);
    const leg =
      legName === "INBOUND"
        ? o.fulfillmentPlan.inbound
        : o.fulfillmentPlan.outbound;
    if (
      ["COMPLETED", "IN_PROGRESS"].includes(leg.status) ||
      (legName === "INBOUND" &&
        ![
          "AWAITING_INTAKE",
          "PICKUP_ASSIGNED",
          "PICKUP_PENDING",
          "CONFIRMED",
        ].includes(o.status)) ||
      (legName === "OUTBOUND" &&
        (!o.canChangeOutboundMethod ||
          ["OUT_FOR_DELIVERY", "ARRIVED_FOR_DELIVERY"].includes(o.status)))
    )
      throw Error("Este tramo ya inició y no permite cambios.");
  }
  changeLeg(orderId: string, legName: "INBOUND" | "OUTBOUND", next: Leg): void {
    slotContext(legName, next.method);
    const o = this.order(orderId, "CLIENT");
    this.editable(o, legName);
    this.validateLeg(next);
    const old =
      legName === "INBOUND"
        ? o.fulfillmentPlan.inbound
        : o.fulfillmentPlan.outbound;
    const scheduled = new Date(
      `${scheduleDate(old.scheduledDate, this.now)}T${old.timeSlotText.slice(0, 5)}:00-05:00`,
    ).getTime();
    if (
      !o.pickupNeedsScheduling &&
      old.scheduledDate &&
      old.timeSlotText &&
      Number.isFinite(scheduled) &&
      scheduled - this.now.getTime() < 3600000
    )
      throw Error("La reprogramación requiere 60 minutos de anticipación.");
    const nextTime = new Date(
      `${next.scheduledDate}T${next.timeSlotText.slice(0, 5)}:00-05:00`,
    ).getTime();
    const other =
      legName === "INBOUND"
        ? o.fulfillmentPlan.outbound
        : o.fulfillmentPlan.inbound;
    const otherTime = new Date(
      `${scheduleDate(other.scheduledDate, this.now)}T${other.timeSlotText.slice(0, 5)}:00-05:00`,
    ).getTime();
    if (
      !Number.isFinite(nextTime) ||
      (other.scheduledDate &&
        other.timeSlotText &&
        Number.isFinite(otherTime) &&
        (legName === "INBOUND" ? nextTime >= otherTime : nextTime <= otherTime))
    )
      throw Error("La salida debe ser posterior a la entrada.");
    if (old.timeSlotId)
      this.reserve(old, slotContext(legName, old.method), true);
    this.reserve(next, slotContext(legName, next.method));
    if (legName === "INBOUND") {
      o.fulfillmentPlan.inbound = clone(next);
      Object.assign(o.pickup, {
        addressId: next.addressId ?? next.facilityId,
        addressFull: next.addressFull,
        addressTitle: next.facilityName ?? "Domicilio",
        date: next.scheduledDate,
        timeSlot: next.timeSlotText,
      });
      o.handoffs
        .filter(
          (h) =>
            ["CUSTOMER_TO_DRIVER", "CUSTOMER_TO_FACILITY"].includes(h.type) &&
            h.status !== "USED",
        )
        .forEach((h) => {
          h.status = "REVOKED";
        });
      this.addHandoff(o, "CUSTOMER_TO_DRIVER");
      o.status = "PICKUP_ASSIGNED";
      o.pickupNeedsScheduling = false;
    } else {
      o.fulfillmentPlan.outbound = clone(next);
      Object.assign(o.delivery, {
        addressId: next.addressId ?? next.facilityId,
        addressFull: next.addressFull,
        addressTitle: next.facilityName ?? "Domicilio",
        date: next.scheduledDate,
        timeSlot: next.timeSlotText,
      });
      o.handoffs
        .filter(
          (h) =>
            ["DRIVER_TO_CUSTOMER", "FACILITY_TO_CUSTOMER"].includes(h.type) &&
            h.status !== "USED",
        )
        .forEach((h) => {
          h.status = "REVOKED";
        });
      if (
        [
          "READY_FOR_PICKUP",
          "READY_FOR_DELIVERY",
          "DELIVERY_ASSIGNED",
          "DELIVERY_SCHEDULED",
        ].includes(o.status)
      ) {
        o.status =
          next.method === "CUSTOMER" ? "READY_FOR_PICKUP" : "DELIVERY_ASSIGNED";
        this.addHandoff(
          o,
          next.method === "CUSTOMER"
            ? "FACILITY_TO_CUSTOMER"
            : "DRIVER_TO_CUSTOMER",
          next.method === "DRIVER",
        );
      }
    }
    o.fulfillmentPlan.mode = modeFor(
      o.fulfillmentPlan.inbound.method,
      o.fulfillmentPlan.outbound.method,
    );
    this.state.rescheduleRequests.unshift({
      id: this.id("reschedule"),
      orderId,
      leg: legName,
      newDate: next.scheduledDate,
      newTimeSlot: next.timeSlotText,
      createdAt: this.stamp(),
    });
    this.event(
      o,
      o.status,
      `${next.scheduledDate} · ${next.timeSlotText} · ${next.addressFull}`,
      "Horario y modalidad actualizados",
    );
  }
  cancelOrder(orderId: string): void {
    const o = this.order(orderId, "CLIENT");
    this.active(o);
    const late = isLateCancellation(o, this.now);
    if (
      !["COMPLETED", "IN_PROGRESS"].includes(o.fulfillmentPlan.inbound.status)
    )
      this.reserve(
        o.fulfillmentPlan.inbound,
        slotContext("INBOUND", o.fulfillmentPlan.inbound.method),
        true,
      );
    this.reserve(
      o.fulfillmentPlan.outbound,
      slotContext("OUTBOUND", o.fulfillmentPlan.outbound.method),
      true,
    );
    o.handoffs
      .filter((h) => h.status !== "USED")
      .forEach((h) => {
        h.status = "REVOKED";
      });
    if (late)
      this.state.customerCharges.unshift({
        id: this.id("chg"),
        customerId: o.customerId,
        orderId,
        type: "LATE_CANCELLATION",
        amount: 5,
        status: "PENDING",
        reason:
          "Cancelación a menos de 60 minutos de la franja o con recogida iniciada.",
        createdAt: this.stamp(),
      });
    this.event(
      o,
      "CANCELLED",
      late
        ? "Cancelación tardía: cargo de $5.00. Regularízalo en la billetera."
        : "Cancelación sin cargo. Los pagos y reembolsos requieren revisión de operaciones.",
    );
  }
  payCustomerCharge(chargeId: string, method = "Billetera"): void {
    const c = this.client();
    const ch = this.state.customerCharges.find(
      (ch) => ch.id === chargeId && ch.customerId === c.id,
    );
    if (!ch || ch.status !== "PENDING")
      throw Error("El cargo ya fue regularizado.");
    this.debit(c, ch.amount, "CARGO", ch.reason, method);
    ch.status = "PAID";
    ch.paidAt = this.stamp();
  }
  addWalletCredit(amount: number): void {
    const c = this.client();
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000)
      throw Error("La recarga debe estar entre $0.01 y $1,000.");
    c.walletBalance = round(c.walletBalance + amount);
    this.state.walletTransactions.unshift({
      id: this.id("tx"),
      customerId: c.id,
      amount: round(amount),
      type: "CREDIT",
      reference: "Recarga Online",
      description: "Recarga a tu Billetera Laundry",
      date: this.stamp(),
    });
  }
  syncPointsFromApi(
    balance: number,
    redemptions?: import("./models").LoyaltyRedemption[],
  ): void {
    const c = this.client();
    c.loyaltyPoints = Math.max(0, Math.floor(balance));
    if (redemptions) {
      const others = this.state.loyaltyRedemptions.filter(
        (r) => r.customerId !== c.id && !redemptions.some((incoming) => incoming.id === r.id),
      );
      // /redemptions está limitado a la cuenta autenticada. La app usa User.id como
      // identidad local; el servidor devuelve Customer.id, que es un UUID diferente.
      this.state.loyaltyRedemptions = [...redemptions.map((r) => ({ ...r, customerId: c.id })), ...others];
    }
  }
  upsertRedemptionFromApi(redemption: import("./models").LoyaltyRedemption): void {
    const c = this.client();
    this.state.loyaltyRedemptions = [
      { ...redemption, customerId: c.id },
      ...this.state.loyaltyRedemptions.filter((r) => r.id !== redemption.id),
    ];
  }
  changeMembershipPlan(
    planIdOrName: string | null,
    meta?: {
      expiresAt?: string | null;
      status?: Customer["membershipStatus"];
      walletBalance?: number;
    },
  ): void {
    const c = this.client();
    if (!planIdOrName) {
      c.membershipPlanId = null;
      c.membershipTier = "";
      c.membershipStatus = meta?.status ?? "CANCELLED";
      c.membershipExpiresAt = null;
      return;
    }
    const plan = plans.find(
      (p) => p.id === planIdOrName || p.name === planIdOrName,
    );
    if (!plan) throw Error("Plan inválido.");
    c.membershipPlanId = plan.id;
    c.membershipTier = plan.name;
    c.membershipStatus = meta?.status ?? "ACTIVE";
    c.membershipExpiresAt = meta?.expiresAt ?? null;
    if (
      meta?.walletBalance !== undefined &&
      Number.isFinite(meta.walletBalance)
    ) {
      c.walletBalance = round(meta.walletBalance);
    }
  }
  saveAddress(address: Address): void {
    const c = this.client();
    this.validateLeg({
      ...address,
      method: "DRIVER",
      addressFull: address.fullAddress,
      scheduledDate: "",
      timeSlotText: "",
      status: "",
    });
    if (!address.title.trim())
      throw Error("Ingresa un nombre para la dirección.");
    if (!c.addresses.length) address.isPrimary = true;
    if (address.isPrimary)
      c.addresses.forEach((a) => {
        a.isPrimary = false;
      });
    const index = c.addresses.findIndex((a) => a.id === address.id);
    if (index >= 0) c.addresses[index] = clone(address);
    else c.addresses.push(clone(address));
  }
  setDefaultAddress(addressId: string): void {
    const c = this.client();
    if (!c.addresses.some((a) => a.id === addressId))
      throw Error("Dirección inexistente.");
    c.addresses.forEach((a) => {
      a.isPrimary = a.id === addressId;
    });
  }
  removeAddress(addressId: string): void {
    const c = this.client();
    c.addresses = c.addresses.filter((a) => a.id !== addressId);
    if (c.addresses.length && !c.addresses.some((a) => a.isPrimary))
      c.addresses[0].isPrimary = true;
  }
  updateBillingData(
    data: Pick<
      Customer,
      | "billingName"
      | "billingTaxId"
      | "billingEmail"
      | "billingPhone"
      | "billingAddress"
    >,
  ): void {
    const c = this.client();
    if (
      Object.values(data).some((v) => !v.trim()) ||
      !/^\S+@\S+\.\S+$/.test(data.billingEmail)
    )
      throw Error("Completa los datos de facturación.");
    Object.assign(c, data);
  }
  markNotificationRead(id: string): void {
    const c = this.client();
    const n = this.state.notifications.find(
      (n) => n.id === id && n.customerId === c.id,
    );
    if (n) n.isRead = true;
  }
  syncNotificationsFromApi(items: NotificationItem[]): void {
    const c = this.client();
    const others = this.state.notifications.filter(
      (n) => n.customerId !== c.id,
    );
    this.state.notifications = [
      ...items.map((item) => ({ ...item, customerId: c.id })),
      ...others,
    ];
  }
  pruneReadNotifications(): void {
    const customer = this.client();
    this.state.notifications = this.state.notifications.filter(item =>
      item.customerId !== customer.id || retainNotification(item),
    );
  }
  upsertNotificationFromApi(item: NotificationItem): void {
    const c = this.client();
    const normalized = { ...item, customerId: c.id };
    const index = this.state.notifications.findIndex(
      (n) => n.id === normalized.id && n.customerId === c.id,
    );
    if (index >= 0) {
      this.state.notifications[index] = normalized;
    } else {
      this.state.notifications.unshift(normalized);
    }
  }
}
export function transact<T>(
  state: AppState,
  action: (repo: LaundryRepository) => T,
  now = new Date(),
): { state: AppState; result: T } {
  const next = clone(state);
  refreshSchedule(next, now);
  const repo = new LaundryRepository(next, now);
  const result = action(repo);
  return { state: repo.state, result };
}
