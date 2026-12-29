import { Accordion, ListItem, Stepper } from "../components/presentation";
import { BottomSheet } from "../components/overlay/OverlayPortal";
import { MotionSection } from "../design-system/MotionProvider";
import { tactile } from "../design-system/interaction";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Page } from "../components/Page";
import { contentColors,
  Badge,
  Body,
  Button,
  Card,
  Check,
  Choice,
  Field,
  IconButton,
  Icon,
  Title,
  ui,
  useAction,
  type IconName,
 } from "../components/ui";
import { FulfillmentPicker } from "../components/FulfillmentPicker";
import { requestStyles } from "../components/FulfillmentPresentation";
import { ScheduledCheck, ScheduledInfo, scheduledStyles } from "../components/ScheduledPresentation";
import { ConfirmationGroup, confirmationStyles } from "../components/ConfirmationPresentation";
import { ExtraContent, GarmentSurface, extraTone, garmentStyles } from "../components/GarmentsExtrasPresentation";
import { useApp } from "../store/AppProvider";
import {
  calculatePricing,
  currentCustomer,
  today,
} from "../domain/repository";
import { slotEnd, slotService } from "../services/slots/slotService";
import { deliveryPayload } from "../services/orders/deliveryPayload";
import { isUuid, orderService } from "../services/orders/orderService";
import { getStoredAuthSession } from "../services/auth/authService";
import { fetchFacilities } from "../services/catalog/catalogService";
import {
  extras,
  garments,
  services,
  serviceTimeLabel,
  weightRestrictions,
  weightTiers,
  type CatalogGarment,
  type CatalogService,
  type WeightRestriction,
  type WeightTier,
} from "../domain/catalog";
import {
  fetchExtras,
  fetchGarments,
  fetchServices,
  fetchWeightRestrictions,
  fetchWeightTiers,
  validatePromotion,
} from "../services/catalog/catalogService";
import { WeightServiceCard, perPound } from "../components/WeightServiceCard";
import {
  modeFor,
  modeLabels,
  money,
  round,
  type Leg,
  type OrderExtra,
  type OrderItem,
  type PricingModel,
} from "../domain/models";
import type { ScreenProps } from "../navigation/routes";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";

const blankLeg = (): Leg => ({
  method: "DRIVER",
  addressFull: "",
  scheduledDate: "",
  timeSlotText: "",
  status: "SCHEDULED",
  latitude: 0,
  longitude: 0,
});
export function PricingSummary({
  pricing,
  unknown = false,
  appearance = "default",
}: {
  pricing: ReturnType<typeof calculatePricing>;
  unknown?: boolean;
  appearance?: "default" | "confirmation";
}) {
  const confirmation = appearance === "confirmation";
  return (
    <Card style={confirmation && confirmationStyles.card}>
      <Title style={confirmation && confirmationStyles.title}>
        Resumen de valor
      </Title>
      {(
        [
          [
            "Prendas",
            unknown ? "Pendiente de pesaje" : money(pricing.itemsSubtotal),
          ],
          ["Extras", money(pricing.extrasTotal)],
          ["Promoción", `−${money(pricing.discount)}`],
          [
            "Beneficio de membresía",
            `−${money(pricing.membershipBenefitDiscount)}`,
          ],
          ["Envío", money(pricing.deliveryFee)],
        ] as const
      ).map(([label, value]) => (
        <View
          key={label}
          style={
            confirmation
              ? confirmationStyles.priceRow
              : [ui.row, { justifyContent: "space-between" }]
          }
        >
          <Body style={confirmation && confirmationStyles.priceLabel}>
            {label}
          </Body>
          <Body
            style={[
              { fontVariant: ["tabular-nums"] },
              confirmation && [
                confirmationStyles.priceValue,
                (label === "Promoción" || label === "Beneficio de membresía") &&
                  confirmationStyles.discount,
              ],
            ]}
          >
            {value}
          </Body>
        </View>
      ))}
      <View
        style={
          confirmation
            ? [confirmationStyles.priceRow, confirmationStyles.totalRow]
            : [ui.row, { justifyContent: "space-between" }]
        }
      >
        <Title style={confirmation && confirmationStyles.totalLabel}>
          {unknown ? "Valor final" : "Total"}
        </Title>
        <Title
          style={[
            { fontVariant: ["tabular-nums"] },
            confirmation && confirmationStyles.totalAmount,
          ]}
        >
          {unknown ? "Por determinar" : money(pricing.total)}
        </Title>
      </View>
      {unknown && (
        <Body muted>
          El peso estimado es orientativo. Planta certificará las libras y
          podrás confirmar el valor antes de pagar.
        </Body>
      )}
    </Card>
  );
}

// Cada bolsa tiene su precio: se muestra el de la elegida o, si no hay, desde el más bajo.
function weightChoiceLabel(tiers: WeightTier[], selected?: WeightTier) {
  if (selected) return `Ropa por peso · ${perPound(selected.pricePerPound)} / lb`;
  if (!tiers.length) return "Ropa por peso";
  const lowest = Math.min(...tiers.map((t) => t.pricePerPound));
  return `Ropa por peso · desde ${perPound(lowest)} / lb`;
}

function buildDefaultSelection(
  catalogGarments: CatalogGarment[],
  catalogServices: CatalogService[],
): { defaultService: string; defaultItems: OrderItem[] } {
  const preferredSvc =
    catalogServices.find((s) => /planchado/i.test(s.name)) ??
    catalogServices[0];
  const secondarySvc =
    catalogServices.find((s) => s.id !== preferredSvc?.id) ?? preferredSvc;
  const serviceName = preferredSvc?.name ?? "Lavado + Planchado";
  const defaultItems: OrderItem[] = [];
  if (catalogGarments[0] && preferredSvc) {
    defaultItems.push({
      id: catalogGarments[0].id,
      garmentType: catalogGarments[0].name,
      quantity: 3,
      serviceType: preferredSvc.name,
      unitPrice: round(catalogGarments[0].basePrice + preferredSvc.extraPrice),
      notes: "",
      iconName: catalogGarments[0].iconKey,
    });
  }
  if (catalogGarments[1] && secondarySvc) {
    defaultItems.push({
      id: catalogGarments[1].id,
      garmentType: catalogGarments[1].name,
      quantity: 2,
      serviceType: secondarySvc.name,
      unitPrice: round(catalogGarments[1].basePrice + secondarySvc.extraPrice),
      notes: "",
      iconName: catalogGarments[1].iconKey,
    });
  }
  return { defaultService: serviceName, defaultItems };
}

export function NewOrderScreen({ route }: ScreenProps<"ClientNewOrderWizard">) {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const c = currentCustomer(state);
  const a = useAction();
  const submitted = useRef(false);
  const [panel, setPanel] = useState<"service" | "payment">();
  const [step, setStep] = useState(1),
    [inbound, setInbound] = useState<Leg>(blankLeg),
    [outbound, setOutbound] = useState<Leg>(blankLeg);
  const [catalogGarments, setCatalogGarments] = useState<CatalogGarment[]>(() => [
      ...garments,
    ]),
    [catalogServices, setCatalogServices] = useState<CatalogService[]>(() => [
      ...services,
    ]),
    [catalogExtras, setCatalogExtras] = useState<OrderExtra[]>(() => [
      ...extras,
    ]);
  const initialSelection = buildDefaultSelection(
    catalogGarments,
    catalogServices,
  );
  const [tiers, setTiers] = useState<WeightTier[]>(() => [...weightTiers]),
    [restrictions, setRestrictions] = useState<WeightRestriction[]>(() => [
      ...weightRestrictions,
    ]);
  const [model, setModel] = useState<PricingModel>("FIXED"),
    [tierId, setTierId] = useState<string | undefined>(() => weightTiers[0]?.id),
    [service, setService] = useState(initialSelection.defaultService);
  const selectedTier = tiers.find((t) => t.id === tierId);
  const [items, setItems] = useState<OrderItem[]>(
    initialSelection.defaultItems,
  );
  const [extraIds, setExtraIds] = useState<string[]>(() => {
      const preferred =
        catalogExtras.find((e) => /perfum/i.test(e.name)) ??
        catalogExtras[0];
      return preferred ? [preferred.id] : [];
    }),
    [notes, setNotes] = useState(""),
    [promoInput, setPromoInput] = useState(
      route.params?.promoCode ?? "",
    ),
    [appliedPromo, setAppliedPromo] = useState<string>(),
    [validatedPromo, setValidatedPromo] = useState<{
      code: string;
      estimatedDiscount: number;
    } | null>(null),
    [payment, setPayment] = useState("Billetera"),
    [confirmedId, setConfirmedId] = useState<string>(),
    // Resultado del pago en el servidor (solo para solicitudes creadas en el servidor).
    [paymentResult, setPaymentResult] = useState<
      | { kind: "paid"; amount: number }
      | { kind: "transfer"; amount: number }
      | { kind: "pending"; message: string }
    >();

  // React Navigation puede reutilizar esta pantalla. Un código nuevo reemplaza el
  // anterior y descarta su validación; nunca hereda el descuento de otro cupón.
  useEffect(() => {
    setPromoInput(route.params?.promoCode ?? "");
    setAppliedPromo(undefined);
    setValidatedPromo(null);
  }, [route.params?.promoCode]);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchWeightTiers(), fetchWeightRestrictions()]).then(
      ([loadedTiers, loadedRestrictions]) => {
        if (!active) return;
        setTiers([...loadedTiers]);
        setRestrictions([...loadedRestrictions]);
        // Conserva la bolsa elegida si sigue disponible; si no, propone la primera.
        setTierId((prev) =>
          loadedTiers.some((t) => t.id === prev) ? prev : loadedTiers[0]?.id,
        );
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchGarments(), fetchServices(), fetchExtras()]).then(
      ([loadedGarments, loadedServices, loadedExtras]) => {
        if (!active) return;
        setCatalogGarments([...loadedGarments]);
        setCatalogServices([...loadedServices]);
        setCatalogExtras([...loadedExtras]);

        setService((prevService) => {
          if (loadedServices.some((s) => s.name === prevService))
            return prevService;
          return (
            loadedServices.find((s) => /planchado/i.test(s.name))?.name ??
            loadedServices[0]?.name ??
            prevService
          );
        });

        setItems((prevItems) => {
          const allExist =
            prevItems.length > 0 &&
            prevItems.every(
              (item) =>
                loadedGarments.some((g) => g.id === item.id) &&
                loadedServices.some((s) => s.name === item.serviceType),
            );
          if (allExist) return prevItems;
          return buildDefaultSelection(loadedGarments, loadedServices)
            .defaultItems;
        });

        setExtraIds((prevExtraIds) => {
          const validIds = prevExtraIds.filter((id) =>
            loadedExtras.some((e) => e.id === id),
          );
          if (validIds.length > 0 || prevExtraIds.length === 0) return validIds;
          const fallbackExtra =
            loadedExtras.find((e) => /perfum/i.test(e.name)) ?? loadedExtras[0];
          return fallbackExtra ? [fallbackExtra.id] : [];
        });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void orderService
      .ensureGuayaquilAddress()
      .then((address) => {
        if (!active) return;
        execute((repo) => repo.syncAddressesFromApi([address]));
        setInbound((prev) => {
          if (prev.addressId) return prev;
          return {
            ...prev,
            addressId: address.id,
            addressFull: address.fullAddress,
            latitude: Number(address.latitude),
            longitude: Number(address.longitude),
          };
        });
        setOutbound((prev) => {
          if (prev.addressId || prev.method !== "DRIVER") return prev;
          return {
            ...prev,
            addressId: address.id,
            addressFull: address.fullAddress,
            latitude: Number(address.latitude),
            longitude: Number(address.longitude),
          };
        });
      })
      .catch(() => {
        // Fallback to local addresses
      });
    return () => {
      active = false;
    };
  }, []);

  // La entrega debe ser de la misma sede y empezar cuando termina la recogida o después.
  const pickupEnd = inbound.timeSlotId
    ? slotEnd(inbound.scheduledDate, inbound.timeSlotText)
    : undefined;
  useEffect(() => {
    setOutbound((prev) => {
      if (!prev.timeSlotId) return prev;
      const start = prev.timeSlotText.split(" - ")[0]?.trim() ?? "";
      const tooEarly =
        !!pickupEnd && `${prev.scheduledDate} ${start}` < `${pickupEnd.date} ${pickupEnd.time}`;
      const otherSite =
        !!inbound.facilityId && !!prev.facilityId && prev.facilityId !== inbound.facilityId;
      if (!tooEarly && !otherSite) return prev;
      return {
        ...prev,
        timeSlotId: undefined,
        timeSlotText: "",
        scheduledDate: "",
        ...(prev.method === "CUSTOMER" && otherSite
          ? { facilityId: undefined, facilityName: undefined, addressFull: "" }
          : {}),
      };
    });
  }, [inbound.timeSlotId, inbound.facilityId]);

  const blocked = state.customerCharges.some(
    (ch) => ch.customerId === c.id && ch.status === "PENDING",
  );
  const membershipKey = c.membershipPlanId || c.membershipTier;
  let pricing = calculatePricing(items, extraIds, model, membershipKey);
  try {
    pricing = calculatePricing(
      items,
      extraIds,
      model,
      membershipKey,
      appliedPromo,
    );
  } catch {
    /* Submission shows the promotion validation error. */
  }
  if (validatedPromo && validatedPromo.code === appliedPromo) {
    pricing = {
      ...pricing,
      discount: validatedPromo.estimatedDiscount,
      total: round(
        Math.max(
          0,
          pricing.itemsSubtotal +
            pricing.extrasTotal -
            pricing.membershipBenefitDiscount -
            validatedPromo.estimatedDiscount,
        ),
      ),
    };
  }
  const promoBaseSubtotal =
    model === "PER_WEIGHT" && selectedTier
      ? round(selectedTier.estimatedWeightLb * selectedTier.pricePerPound) +
        pricing.extrasTotal
      : round(
          Math.max(
            0,
            pricing.itemsSubtotal +
              pricing.extrasTotal -
              pricing.membershipBenefitDiscount,
          ),
        );
  const activeServiceObj =
    catalogServices.find((s) => s.name === service) ?? catalogServices[0];

  const changeCount = (id: string, delta: number) => {
    const garment = catalogGarments.find((g) => g.id === id);
    if (!garment) return;
    const existing = items.find((i) => i.id === id);
    const quantity = (existing?.quantity ?? 0) + delta;
    if (quantity < 0) return;
    if (quantity === 0) setItems(items.filter((i) => i.id !== id));
    else if (existing)
      setItems(items.map((i) => (i.id === id ? { ...i, quantity } : i)));
    else
      setItems([
        ...items,
        {
          id,
          garmentType: garment.name,
          quantity,
          serviceType: activeServiceObj?.name ?? service,
          unitPrice: round(
            garment.basePrice + (activeServiceObj?.extraPrice ?? 0),
          ),
          notes: "",
          iconName: garment.iconKey,
        },
      ]);
    setAppliedPromo(undefined);
    setValidatedPromo(null);
  };
  const next = () => {
    if (step === 1 && (!inbound.addressFull || !inbound.timeSlotId)) {
      a.run(() => {
        throw Error("Selecciona dirección o sede y una franja de entrada.");
      });
      return;
    }
    if (step === 2 && (!outbound.addressFull || !outbound.timeSlotId)) {
      a.run(() => {
        throw Error("Selecciona dirección o sede y una franja de salida.");
      });
      return;
    }
    if (step === 3 && (model === "FIXED" ? !items.length : !selectedTier)) {
      a.run(() => {
        throw Error(
          model === "FIXED"
            ? "Agrega al menos una prenda."
            : "Elige cuántas bolsas entregarás.",
        );
      });
      return;
    }
    if (step < 5) {
      setStep(step + 1);
      return;
    }

    // Paso 5: Confirmar orden asíncronamente con el backend
    void a.asyncRun(async () => {
      if (submitted.current) return;
      let createdCode: string | undefined;

      const facilityId =
        inbound.facilityId ||
        outbound.facilityId ||
        (await fetchFacilities())[0]?.id;
      if (!facilityId) {
        throw Error("No hay sedes disponibles en el servidor.");
      }

      const session = await getStoredAuthSession();

      const resolveBackendAddressId = async (leg: Leg): Promise<string> => {
        if (isUuid(leg.addressId)) {
          return leg.addressId;
        }
        const localAddr = c.addresses.find((addr) => addr.id === leg.addressId);
        let resolved;
        if (
          leg.addressFull?.trim() &&
          Number.isFinite(leg.latitude) &&
          Number.isFinite(leg.longitude) &&
          leg.latitude !== 0
        ) {
          resolved = await orderService.createAddress(
            {
              title: localAddr?.title || "Mi Domicilio",
              fullAddress: leg.addressFull.trim(),
              reference: localAddr?.reference || undefined,
              latitude: Number(leg.latitude),
              longitude: Number(leg.longitude),
              isPrimary: localAddr?.isPrimary ?? false,
            },
            session.accessToken,
          );
        } else {
          resolved = await orderService.ensureGuayaquilAddress(
            session.accessToken,
          );
        }

        const allAddresses = await orderService
          .getAddresses(session.accessToken)
          .catch(() => null);
        execute((r) => {
          if (allAddresses?.length) {
            r.syncAddressesFromApi(allAddresses);
          } else {
            const existingReal = c.addresses.filter(
              (addr) => addr.id !== leg.addressId && isUuid(addr.id),
            );
            r.syncAddressesFromApi([...existingReal, resolved]);
          }
        });
        return resolved.id;
      };

      const orderItemsPayload = items.map((it) => {
        const serviceObj =
          catalogServices.find((s) => s.name === it.serviceType) ??
          catalogServices[0];
        if (!serviceObj) {
          throw Error("Selecciona un servicio válido del catálogo.");
        }
        return {
          garmentId: it.id,
          serviceId: serviceObj.id,
          quantity: it.quantity,
          notes: it.notes?.trim() || undefined,
        };
      });

      try {
        // Sin sesión no se llama al servidor: el catch crea la solicitud en el teléfono.
        if (!session.accessToken) {
          throw Error("No hay sesión activa");
        }

        // Las direcciones guardadas solo en el teléfono se registran en el servidor antes de
        // crear la solicitud: el servidor solo acepta direcciones propias del cliente (UUID).
        const pickupAddressId = await resolveBackendAddressId(inbound);
        const homeDelivery = modeFor(inbound.method, outbound.method) === "HOME_HOME";
        const outboundAddressId = !homeDelivery
          ? undefined
          : outbound.addressId && outbound.addressId === inbound.addressId
            ? pickupAddressId
            : await resolveBackendAddressId(outbound);

        // La franja de recogida debe ser del servidor. Si no se eligió, se toma la primera con
        // cupo; si viene de la agenda guardada en el teléfono, se pide elegirla de nuevo en lugar
        // de cambiarla por otra sin avisar (igual que la franja de entrega).
        let pickupSlotId = inbound.timeSlotId;
        if (!pickupSlotId) {
          const slots = await slotService.fetchPickupSlots(facilityId);
          const future =
            slots.find((s) => s.date >= today() && s.available > 0) ??
            slots[0];
          if (future) pickupSlotId = future.id;
        } else if (!isUuid(pickupSlotId)) {
          throw Error(
            "Los horarios de recogida no están actualizados. Vuelve a elegir la franja de recogida.",
          );
        }

        // La franja de entrega se envía y se reserva junto con la de recogida, con la dirección
        // de entrega ya registrada en el servidor.
        const delivery = deliveryPayload(
          inbound,
          { ...outbound, addressId: outboundAddressId ?? outbound.addressId },
          pickupAddressId,
        );
        const apiOrder = await orderService.createOrder({
          facilityId,
          mode: delivery.mode,
          pickupAddressId,
          pickupSlotId: pickupSlotId!,
          outbound: delivery.outbound,
          // Por peso solo viaja la bolsa: libras y precio los pone el servidor.
          ...(model === "PER_WEIGHT"
            ? { weightTierId: selectedTier!.id }
            : { items: orderItemsPayload }),
          extraIds: extraIds.length > 0 ? extraIds : undefined,
          promotionCode: appliedPromo || undefined,
          notes: notes.trim() || undefined,
          paymentMethodKind: payment === "Billetera" ? "WALLET" : "TRANSFER",
        });

        const registered = execute((r) =>
          r.registerApiOrder(apiOrder, {
            items,
            extraIds,
            inbound,
            outbound,
            pricingModel: model,
            weightTier: model === "PER_WEIGHT" ? selectedTier : undefined,
            promoCode: appliedPromo,
            paymentMethod: payment,
            notes,
          }),
        );

        createdCode = registered.id;

        // Pago al crear: con billetera se cobra ya; si no alcanza el saldo, la solicitud queda
        // creada y pendiente de pago (se paga desde el detalle). Con transferencia, la sede
        // confirma el pago y entonces la solicitud avanza.
        if (payment === "Billetera") {
          try {
            const paid = await orderService.payOrder(apiOrder.id, apiOrder.version);
            execute((r) => r.syncOrdersFromApi([paid]));
            setPaymentResult({ kind: "paid", amount: Number(paid.total) || 0 });
          } catch (payError) {
            setPaymentResult({
              kind: "pending",
              message:
                payError instanceof Error ? payError.message : "No se pudo cobrar con la billetera.",
            });
          }
        } else {
          setPaymentResult({ kind: "transfer", amount: Number(apiOrder.total) || 0 });
        }
      } catch (apiError) {
        if (!session.accessToken) {
          const localOrder = execute((r) =>
            r.createOrder({
              items,
              extraIds,
              inbound,
              outbound,
              pricingModel: model,
              weightTier: model === "PER_WEIGHT" ? selectedTier : undefined,
              promoCode: appliedPromo,
              paymentMethod: payment,
              notes,
            }),
          );
          createdCode = localOrder.id;
        } else {
          throw apiError;
        }
      }

      if (createdCode) {
        submitted.current = true;
        tactile("success");
        setConfirmedId(createdCode);
      }
    });
  };

  const canContinue =
    step === 1
      ? !!inbound.addressFull && !!inbound.timeSlotId
      : step === 2
        ? !!outbound.addressFull && !!outbound.timeSlotId
        : step === 3
          ? model === "FIXED"
            ? items.length > 0
            : !!selectedTier
          : true;
  if (blocked)
    return (
      <Page>
        <Card>
          <Title>Regulariza tu cuenta</Title>
          <Body>
            Tienes cargos pendientes. Puedes volver a solicitar cuando los
            pagues en tu billetera.
          </Body>
          <Button
            label="Ir a billetera"
            onPress={() => navigation.navigate("ClientWallet")}
          />
        </Card>
      </Page>
    );
  if (confirmedId)
    return (
      <Page
        header={null}
        backgroundColor={contentColors.background}
        contentContainerStyle={scheduledStyles.page}
      >
        <View style={scheduledStyles.hero}>
          <ScheduledCheck />
          <Text style={scheduledStyles.heroTitle}>Solicitud agendada</Text>
          <Text style={scheduledStyles.heroSub}>
            Recibimos tu pedido y reservamos tu franja horaria.
          </Text>
          <View style={scheduledStyles.codePill}>
            <Text style={scheduledStyles.codePillText}>{confirmedId}</Text>
          </View>
        </View>
        <View style={scheduledStyles.card}>
          <View style={scheduledStyles.info}>
            <ScheduledInfo icon="location-outline">
              <Body style={scheduledStyles.text}>
                {modeLabels[modeFor(inbound.method, outbound.method)]}
              </Body>
            </ScheduledInfo>
            <View style={scheduledStyles.divider} />
            <ScheduledInfo icon="calendar-outline">
              <Body style={scheduledStyles.text}>
                {inbound.scheduledDate} · {inbound.timeSlotText}
              </Body>
            </ScheduledInfo>
            <View style={scheduledStyles.divider} />
            <ScheduledInfo icon="wallet-outline">
              <Body style={scheduledStyles.text}>
                {paymentResult?.kind === "paid"
                  ? model === "PER_WEIGHT"
                    ? `Pagaste el estimado: ${money(paymentResult.amount)}. Tras el pesaje se devuelve o se cobra la diferencia.`
                    : `Pago confirmado: ${money(paymentResult.amount)}.`
                  : paymentResult?.kind === "transfer"
                    ? `Transfiere ${money(paymentResult.amount)} y adjunta la foto del comprobante en tu solicitud para que la sede verifique tu pago.`
                    : paymentResult?.kind === "pending"
                      ? `Tu solicitud quedó pendiente de pago: ${paymentResult.message} Puedes pagarla desde el detalle.`
                      : model === "PER_WEIGHT"
                        ? "El pago se confirma después del pesaje certificado."
                        : `Pago confirmado: ${money(pricing.total)}.`}
              </Body>
            </ScheduledInfo>
          </View>
          <Button
            label={
              paymentResult?.kind === "transfer"
                ? "Adjuntar comprobante ahora"
                : "Ver mi solicitud"
            }
            icon="arrow-forward"
            style={scheduledStyles.action}
            onPress={() =>
              navigation.replace("ClientOrderDetail", { orderId: confirmedId })
            }
          />
          <Button
            label="Volver al inicio"
            secondary
            style={scheduledStyles.secondary}
            textStyle={scheduledStyles.secondaryText}
            onPress={() => navigation.navigate("ClientHome")}
          />
        </View>
      </Page>
    );
  const stepLabels = ["Entrada", "Salida", "Prendas", "Extras", "Confirmación"] as const;
  const wizardMode = modeFor(inbound.method, outbound.method);
  const rightPillText =
    step === 1
      ? inbound.method === "DRIVER"
        ? "Domicilio"
        : "Sede"
      : step === 2
        ? outbound.method === "DRIVER"
          ? "Domicilio"
          : "Pick up"
        : step < 5
          ? model === "PER_WEIGHT"
            ? "Por peso"
            : money(pricing.total)
          : "Listo";
  return (
    <Page
      scrollResetKey={step}
      backgroundColor={contentColors.background}
      onBack={() => (step > 1 ? setStep(step - 1) : navigation.goBack())}
      headerTitle={stepLabels[step - 1]}
      headerOverline={`Paso ${step} de ${stepLabels.length} · Nueva solicitud`}
      headerRight={
        <View
          style={{
            backgroundColor: step === 5 ? "#8FCF6A" : "#133B70",
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderWidth: 1,
            borderColor: step === 5 ? "#8FCF6A" : "rgba(185,222,255,0.22)",
          }}
        >
          <Text
            style={{
              fontSize: 12,
              lineHeight: 16,
              fontWeight: "700",
              color: step === 5 ? "#0A1F44" : "#B9DEFF",
              fontVariant: ["tabular-nums"],
            }}
          >
            {rightPillText}
          </Text>
        </View>
      }
      headerBottom={<Stepper step={step} labels={stepLabels} appearance="header" />}
      footer={
        <>
          <Button
            label={step === 5 ? "Confirmar solicitud" : "Continuar"}
            disabled={!canContinue || a.busy}
            busy={a.busy}
            style={
              step < 3
                ? requestStyles.next
                : step < 5
                  ? garmentStyles.next
                  : confirmationStyles.confirm
            }
            icon={step < 5 ? "arrow-forward" : "checkmark-circle-outline"}
            onPress={next}
          />
          <Button
            label={step > 1 ? "Volver al paso anterior" : "Cancelar y volver"}
            secondary
            onPress={() => (step > 1 ? setStep(step - 1) : navigation.goBack())}
          />
        </>
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Badge>{modeLabels[wizardMode]}</Badge>
      </View>
      {a.feedback}
      {!canContinue && (
        <Body muted>
          {step < 3
            ? "Elige una dirección o sede y un horario para continuar."
            : model === "PER_WEIGHT"
              ? "Elige cuántas bolsas entregarás para continuar."
              : "Agrega prendas para continuar."}
        </Body>
      )}
      <MotionSection key={step}>
        {step === 1 && (
          <>
            <FulfillmentPicker
              leg="INBOUND"
              appearance="request"
              value={inbound}
              onChange={setInbound}
            />
            <Card style={requestStyles.noteCard}>
              <Accordion
                title="Instrucciones de recogida (opcional)"
                appearance="list"
              >
                <Field
                  label="Instrucciones de recogida"
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                />
              </Accordion>
            </Card>
          </>
        )}
        {step === 2 && (
          <FulfillmentPicker
            leg="OUTBOUND"
            appearance="request"
            value={outbound}
            onChange={setOutbound}
            facilityId={inbound.facilityId}
            notBefore={pickupEnd}
          />
        )}
        {step === 3 && (
          <>
            <Card style={garmentStyles.card}>
              <Title style={garmentStyles.sectionTitle}>
                Cómo calculamos el servicio
              </Title>
              <Choice
                label="Por prenda · Precio fijo"
                style={[
                  garmentStyles.choice,
                  model === "FIXED" && garmentStyles.selectedChoice,
                ]}
                textStyle={garmentStyles.choiceText}
                selected={model === "FIXED"}
                onPress={() => setModel("FIXED")}
              />
              <Choice
                label={weightChoiceLabel(tiers, selectedTier)}
                style={[
                  garmentStyles.choice,
                  model === "PER_WEIGHT" && garmentStyles.selectedChoice,
                ]}
                textStyle={garmentStyles.choiceText}
                selected={model === "PER_WEIGHT"}
                disabled={tiers.length === 0}
                onPress={() => setModel("PER_WEIGHT")}
              />
              {tiers.length === 0 && (
                <Body muted>
                  El servicio por peso no está disponible por ahora.
                </Body>
              )}
            </Card>
            {model === "PER_WEIGHT" ? (
              <WeightServiceCard
                tiers={tiers}
                restrictions={restrictions}
                selectedId={selectedTier?.id}
                onSelect={setTierId}
              />
            ) : (
              <>
                <Card style={garmentStyles.card}>
                  <ListItem
                    title="Elegir servicio"
                    subtitle={service}
                    icon="shirt-outline"
                    onPress={() => setPanel("service")}
                  />
                  <BottomSheet
                    title="Servicio de las prendas"
                    visible={panel === "service"}
                    onClose={() => setPanel(undefined)}
                  >
                    {catalogServices.map((s) => (
                      <Choice
                        key={s.id}
                        label={`${s.name} · adicional ${money(s.extraPrice)}`}
                        detail={
                          [s.description, serviceTimeLabel(s.estimatedHours)]
                            .filter(Boolean)
                            .join(" · ") || undefined
                        }
                        style={[
                          garmentStyles.choice,
                          service === s.name && garmentStyles.selectedChoice,
                        ]}
                        textStyle={garmentStyles.choiceText}
                        selected={service === s.name}
                        onPress={() => {
                          setService(s.name);
                          setPanel(undefined);
                          setItems(
                            items.map((i) => {
                              const garment = catalogGarments.find(
                                (g) => g.id === i.id,
                              );
                              return {
                                ...i,
                                serviceType: s.name,
                                unitPrice: round(
                                  (garment?.basePrice ?? i.unitPrice) +
                                    s.extraPrice,
                                ),
                              };
                            }),
                          );
                          setAppliedPromo(undefined);
                        }}
                      />
                    ))}
                  </BottomSheet>
                </Card>
                <Card style={garmentStyles.catalog}>
                  <Title style={garmentStyles.sectionTitle}>
                    Catálogo completo
                  </Title>
                  {catalogGarments.length === 0 && (
                    <Body muted>
                      Todavía no hay prendas disponibles en el catálogo. Puedes
                      elegir la opción de ropa por peso para continuar, o
                      intentarlo más tarde.
                    </Body>
                  )}
                  {catalogGarments.map((g) => {
                    const selected = items.find((i) => i.id === g.id);
                    const unitPrice =
                      selected?.unitPrice ??
                      round(g.basePrice + (activeServiceObj?.extraPrice ?? 0));
                    return (
                      <GarmentSurface
                        key={g.id}
                        icon={g.iconKey as IconName}
                        controls={
                          <>
                            <View style={garmentStyles.quantityButton}>
                              <IconButton
                                label={"Quitar " + g.name}
                                icon="remove"
                                haptic="light"
                                onPress={() => changeCount(g.id, -1)}
                                disabled={!selected}
                              />
                            </View>
                            <Text style={garmentStyles.quantity}>
                              {selected?.quantity ?? 0}
                            </Text>
                            <View style={garmentStyles.quantityButton}>
                              <IconButton
                                label={"Agregar " + g.name}
                                icon="add"
                                haptic="light"
                                onPress={() => changeCount(g.id, 1)}
                              />
                            </View>
                          </>
                        }
                      >
                        <View style={{ flex: 1, gap: 4 }}>
                          <Body style={garmentStyles.name}>{g.name}</Body>
                          <Body muted style={garmentStyles.description}>
                            {g.category} · {g.estimatedHours} h ·{" "}
                            {money(unitPrice)} por unidad
                          </Body>
                          {selected && (
                            <Body muted style={garmentStyles.service}>
                              {selected.serviceType}
                            </Body>
                          )}
                        </View>
                      </GarmentSurface>
                    );
                  })}
                </Card>
              </>
            )}
          </>
        )}
        {step === 4 && (
          <Card style={garmentStyles.catalog}>
            <Title style={garmentStyles.sectionTitle}>
              Personaliza tu cuidado
            </Title>
            {catalogExtras.map((e) => (
              <View key={e.id} style={{ gap: 4 }}>
                <Check
                  label={`${e.name} · ${money(e.price)}`}
                  style={[
                    garmentStyles.extra,
                    extraIds.includes(e.id) && garmentStyles.selectedExtra,
                    extraIds.includes(e.id) && {
                      borderColor: extraTone(e.id, e.name).color,
                    },
                  ]}
                  checked={extraIds.includes(e.id)}
                  onChange={(selected) =>
                    setExtraIds(
                      selected
                        ? [...extraIds, e.id]
                        : extraIds.filter((id) => id !== e.id),
                    )
                  }
                >
                  <ExtraContent
                    id={e.id}
                    name={e.name}
                    description={e.description}
                    price={money(e.price)}
                    checked={extraIds.includes(e.id)}
                  />
                </Check>
              </View>
            ))}
          </Card>
        )}
        {step === 5 && (
          <>
            <Card style={confirmationStyles.card}>
              <Title style={confirmationStyles.title}>Revisa tu agenda</Title>
              <ConfirmationGroup icon="location-outline">
                <Body style={confirmationStyles.address}>
                  Entrada: {inbound.addressFull}
                </Body>
                <Body muted style={confirmationStyles.caption}>
                  {inbound.scheduledDate} · {inbound.timeSlotText}
                </Body>
              </ConfirmationGroup>
              <ConfirmationGroup icon="location-outline">
                <Body style={confirmationStyles.address}>
                  Salida: {outbound.addressFull}
                </Body>
                <Body muted style={confirmationStyles.caption}>
                  {outbound.scheduledDate} · {outbound.timeSlotText}
                </Body>
              </ConfirmationGroup>
              <Body muted style={confirmationStyles.notice}>
                Cancelación y reprogramación: corte de 60 minutos. Cargo por
                cancelación tardía: $5.00.
              </Body>
            </Card>
            <Card style={confirmationStyles.card}>
              <View style={confirmationStyles.promoRow}>
                <View style={confirmationStyles.promoField}>
                  <Field
                    label="Código promocional"
                    style={confirmationStyles.input}
                    labelStyle={confirmationStyles.label}
                    autoCapitalize="characters"
                    value={promoInput}
                    onChangeText={setPromoInput}
                  />
                </View>
                <Button
                  label="Aplicar promoción"
                  secondary
                  variant="primary"
                  busy={a.busy}
                  style={confirmationStyles.apply}
                  textStyle={confirmationStyles.applyText}
                  onPress={() =>
                    void a.asyncRun(async () => {
                      const code = promoInput.trim().toUpperCase();
                      if (!code) {
                        setAppliedPromo(undefined);
                        setValidatedPromo(null);
                        return;
                      }
                      const session = await getStoredAuthSession();
                      if (session.accessToken) {
                        const res = await validatePromotion(
                          code,
                          promoBaseSubtotal,
                        );
                        setAppliedPromo(res.promotion.code);
                        setValidatedPromo({
                          code: res.promotion.code,
                          estimatedDiscount: res.estimatedDiscount ?? 0,
                        });
                      } else {
                        calculatePricing(
                          items,
                          extraIds,
                          model,
                          membershipKey,
                          code,
                        );
                        setAppliedPromo(code);
                        setValidatedPromo(null);
                      }
                    }, "Promoción aplicada.")
                  }
                />
              </View>
              {appliedPromo && (
                <View style={confirmationStyles.promoApplied}>
                  <Icon name="checkmark-circle" size={16} color={contentColors.success} />
                  <Text style={confirmationStyles.promoText}>
                    {appliedPromo}
                  </Text>
                </View>
              )}
            </Card>
            <PricingSummary
              pricing={pricing}
              unknown={model === "PER_WEIGHT"}
              appearance="confirmation"
            />
            <Card style={confirmationStyles.card}>
              <ListItem
                title="Elegir método de pago"
                subtitle={
                  payment === "Billetera"
                    ? "Billetera Laundry · " + money(c.walletBalance)
                    : "Transferencia bancaria"
                }
                icon="card-outline"
                onPress={() => setPanel("payment")}
              />
              <BottomSheet
                title="Método de pago"
                visible={panel === "payment"}
                onClose={() => setPanel(undefined)}
              >
                <Body muted>
                  Con billetera se cobra al confirmar. Con transferencia, la sede confirma tu pago
                  y entonces la solicitud avanza.
                </Body>
                {["Billetera", "Transferencia"].map((method) => (
                  <Choice
                    key={method}
                    style={[
                      confirmationStyles.paymentChoice,
                      payment === method && confirmationStyles.paymentSelected,
                    ]}
                    textStyle={confirmationStyles.paymentText}
                    label={
                      method === "Billetera"
                        ? `Billetera Laundry · ${money(c.walletBalance)}`
                        : "Transferencia"
                    }
                    selected={payment === method}
                    onPress={() => {
                      setPayment(method);
                      setPanel(undefined);
                    }}
                  />
                ))}
              </BottomSheet>
            </Card>
          </>
        )}
      </MotionSection>
    </Page>
  );
}
