import { SegmentedControl, Skeleton } from "../components/presentation";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Page } from "../components/Page";
import {
  BenefitIcon,
  PointsSummary,
  benefitStyles,
  membershipTone,
} from "../components/BenefitsPresentation";
import {
  ProfileHero,
  ProfileLogout,
  ProfileRow,
  ProfileSection,
  ProfileStats,
} from "../components/ProfilePresentation";
import {
  Badge,
  Body,
  Button,
  Card,
  Empty,
  Icon,
  Title,
  useAction,
} from "../components/ui";
import { useApp } from "../store/AppProvider";
import { currentCustomer } from "../domain/repository";
import { plans, promos, rewards } from "../domain/catalog";
import { isPublicPromotion } from "../features/promotions/model/publicPromotions";
import { clearAuthSession } from "../services/auth/authService";
import {
  fetchMemberships,
  fetchRewards,
} from "../services/catalog/catalogService";
import {
  money,
  type LoyaltyReward,
  type MembershipPlan,
  type Promo,
} from "../domain/models";
import { useLaundryNavigation } from "../navigation/useLaundryNavigation";
import { useReducedMotion } from "../design-system/MotionProvider";
import { logoutWithBubbles } from "../design-system/motion/sessionActions";
import { useFocusEffect } from "@react-navigation/native";
import {
  takeRequestedBenefitsTab,
  usePromotionNavigation,
} from "../features/promotions/model/usePromotionNavigation";
import { PromotionCard } from "../features/promotions/ui/PromotionCard";
import { PromotionDetailsSheet } from "../features/promotions/ui/PromotionDetailsSheet";
import {
  membershipService,
  type CurrentMembershipResponse,
} from "../services/customer/membershipService";
import { pointsService, mapServerRedemptionToDomain } from "../services/points/pointsService";
import { useRewardsSync } from "../features/rewards/useRewardsSync";
export function ClientProfileScreen() {
  const reduced = useReducedMotion();
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const c = currentCustomer(state);
  return (
    <Page>
      <ProfileHero title={c.name} email={c.email}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="shield-checkmark-outline" size={18} />
          <Badge>Identidad verificada</Badge>
        </View>
      </ProfileHero>
      <ProfileStats
        items={[
          { label: "Membresía", text: c.membershipTier || "Sin membresía" },
          { label: "Puntos", text: c.loyaltyPoints },
        ]}
      />
      <ProfileSection title="Direcciones y facturación">
        <ProfileRow
          title="Direcciones guardadas"
          icon="location-outline"
          tone="amber"
          onPress={() => navigation.navigate("ClientAddresses")}
        />
        <ProfileRow
          title="Datos de facturación"
          icon="receipt-outline"
          tone="green"
          last
          onPress={() => navigation.navigate("ClientBilling")}
        />
      </ProfileSection>
      <ProfileSection title="Saldo y beneficios">
        <ProfileRow
          title={`Billetera Laundry · ${money(c.walletBalance)}`}
          label="Billetera Laundry"
          subtitle={money(c.walletBalance)}
          icon="wallet-outline"
          onPress={() => navigation.navigate("ClientWallet")}
        />
        <ProfileRow
          title="Métodos de pago"
          icon="card-outline"
          last
          onPress={() => navigation.navigate("ClientPaymentMethods")}
        />
      </ProfileSection>
      <ProfileSection title="Preferencias y seguridad">
        <ProfileRow
          title="Notificaciones"
          icon="notifications-outline"
          tone="red"
          onPress={() => navigation.navigate("ClientNotifications")}
        />
        <ProfileRow
          title="Seguridad y contraseña"
          icon="lock-closed-outline"
          tone="gray"
          onPress={() => navigation.navigate("ClientSecurity")}
        />
        <ProfileRow
          title="Ayuda y soporte"
          icon="help-circle-outline"
          tone="gray"
          last
          onPress={() => navigation.navigate("ClientSupport")}
        />
      </ProfileSection>
      <ProfileLogout
        onPress={() =>
          logoutWithBubbles(() => {
            void clearAuthSession();
            execute((r) => r.logout());
          }, reduced)
        }
      />
    </Page>
  );
}
export function BenefitsScreen() {
  const navigation = useLaundryNavigation();
  const { state, execute } = useApp();
  const c = currentCustomer(state);
  const a = useAction();
  const [tab, setTab] = useState("Promociones");
  const [promoDetail, setPromoDetail] = useState<Promo | null>(null);
  const { startWithPromotion } = usePromotionNavigation();
  // "Ver todas" desde el Home abre directamente Promociones.
  useFocusEffect(
    useCallback(() => {
      const requested = takeRequestedBenefitsTab();
      if (requested) setTab(requested);
    }, []),
  );
  const [catalogPromos, setCatalogPromos] = useState<Promo[]>(() => [
      ...promos.filter(isPublicPromotion),
    ]),
    [catalogRewards, setCatalogRewards] = useState<LoyaltyReward[]>(() => [
      ...rewards,
    ]),
    [catalogPlans, setCatalogPlans] = useState<MembershipPlan[]>(() => [
      ...plans,
    ]),
    [membershipInfo, setMembershipInfo] =
      useState<CurrentMembershipResponse | null>(null);
  const rewardsSync = useRewardsSync(c.id, (loaded) => setCatalogPromos([...loaded]));
  const myRedemptions = state.loyaltyRedemptions.filter((r) => r.customerId === c.id);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchRewards(),
      fetchMemberships(),
      membershipService.getCurrent().catch(() => null),
    ]).then(
      ([
        loadedRewards,
        loadedPlans,
        currentMembership,
      ]) => {
        if (!active) return;
        setCatalogRewards([...loadedRewards]);
        setCatalogPlans([...loadedPlans]);
        if (currentMembership) {
          setMembershipInfo(currentMembership);
          const bal = Number(currentMembership.walletBalance);
          execute((r) =>
            r.changeMembershipPlan(currentMembership.membershipPlan?.id ?? null, {
              expiresAt: currentMembership.expiresAt,
              status: currentMembership.status,
              walletBalance: Number.isFinite(bal) ? bal : undefined,
            }),
          );
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <Page>
      <SegmentedControl
        options={["Promociones", "Recompensas", "Membresía"].map((t) => ({
          value: t,
          label: t,
        }))}
        value={tab}
        onChange={setTab}
      />
      {a.feedback}
      {tab === "Promociones" && (
        <>
          {catalogPromos.length === 0 ? (
            <Empty
              title="Sin promociones por ahora"
              text="No tienes promociones disponibles en este momento. Te avisaremos cuando haya una nueva."
            />
          ) : (
            <View style={benefitStyles.promoListHeader}>
              <Title style={benefitStyles.promoListTitle}>Disponibles para ti</Title>
              <Text style={benefitStyles.promoCount}>
                {catalogPromos.length === 1
                  ? "1 promoción"
                  : `${catalogPromos.length} promociones`}
              </Text>
            </View>
          )}
          <View style={benefitStyles.promoGrid}>
            {catalogPromos.map((p) => (
              <PromotionCard
                key={p.code}
                promo={p}
                onDetail={setPromoDetail}
                onUse={startWithPromotion}
              />
            ))}
          </View>
          <PromotionDetailsSheet
            promo={promoDetail}
            onClose={() => setPromoDetail(null)}
            onUse={startWithPromotion}
          />
        </>
      )}
      {tab === "Recompensas" && (
        <>
          <Title style={benefitStyles.sectionTitle}>Recompensas</Title>
          <PointsSummary points={c.loyaltyPoints}>
            <Body muted style={benefitStyles.pointsExplanation}>
              Acumulas puntos al completar tus órdenes según la política vigente.
              Los canjes se aprueban desde administración.
            </Body>
          </PointsSummary>
          {catalogRewards.map((r) => {
            const rewardBenefit =
              r.fulfillmentType === "WALLET_CREDIT" && r.walletCreditAmount
                ? `Acredita ${money(r.walletCreditAmount)} en tu billetera al aprobar.`
                : r.fulfillmentType === "PROMO_COUPON" && r.couponDiscountValue
                  ? `Genera cupón personal de ${
                      r.couponDiscountType === "PERCENTAGE"
                        ? `${r.couponDiscountValue}%`
                        : money(r.couponDiscountValue)
                    } (${r.couponValidityDays ?? 30} días).`
                  : null;
            return (
              <Card key={r.id} style={benefitStyles.rewardCard}>
                <View style={benefitStyles.rewardHeading}>
                  <BenefitIcon name="gift-outline" />
                  <View style={benefitStyles.rewardInfo}>
                    <Title style={benefitStyles.rewardTitle}>{r.title}</Title>
                    <Text style={benefitStyles.rewardCost}>
                      {r.pointsCost} puntos
                    </Text>
                  </View>
                </View>
                <Body style={benefitStyles.rewardDescription}>
                  {r.description}
                </Body>
                {!!rewardBenefit && (
                  <Body muted style={benefitStyles.conditionText}>
                    {rewardBenefit}
                  </Body>
                )}
                <Button
                  label={`Canjear ${r.title}`}
                  style={benefitStyles.rewardButton}
                  disabled={rewardsSync.loading || !!rewardsSync.error || c.loyaltyPoints < r.pointsCost}
                  busy={a.busy}
                  onPress={() =>
                    void a.asyncRun(async () => {
                      const created = await pointsService.redeem(r.id);
                      execute((repo) => {
                        if (currentCustomer(repo.state).id !== c.id) return;
                        repo.upsertRedemptionFromApi({
                          ...mapServerRedemptionToDomain(created), rewardTitle: r.title,
                        });
                      });
                      // El canje ya existe aunque falle la consulta posterior. No se vuelve
                      // a solicitar ni se presenta esa actualización como un canje fallido.
                      await rewardsSync.refresh();
                    }, "Canje solicitado. Pendiente de aprobación.")
                  }
                />
              </Card>
            );
          })}
          <Title style={benefitStyles.sectionTitle}>Mis canjes</Title>
          {rewardsSync.loading && <Skeleton lines={3} />}
          {!!rewardsSync.error && <View style={{ gap: 8 }}>
            <Text accessibilityRole="alert">{rewardsSync.error}</Text>
            <Button label="Actualizar mis canjes" secondary onPress={() => void rewardsSync.refresh()} />
          </View>}
          {!rewardsSync.loading && !rewardsSync.error && myRedemptions.length === 0 &&
            <Body muted>Todavía no tienes canjes. Aquí aparecerán tus solicitudes y su estado.</Body>}
          {myRedemptions
            .map((r) => (
              <Card key={r.id} style={benefitStyles.redemption}>
                <Title style={benefitStyles.rewardTitle}>{r.rewardTitle}</Title>
                <Body muted>
                  {r.pointsCost} puntos · {r.date}
                </Body>
                {!!r.walletCreditAmount && r.walletCreditAmount > 0 && (
                  <Body>
                    Crédito abonado a billetera: {money(r.walletCreditAmount)}
                  </Body>
                )}
                {!!r.generatedPromoCode && (
                  <>
                    <Body>Cupón personal: {r.generatedPromoCode}</Body>
                    {!!r.couponStatus && <Body muted>{
                      r.couponStatus === "USED" ? "Cupón utilizado en una solicitud" :
                      r.couponStatus === "EXPIRED" ? "Cupón vencido" :
                      r.couponStatus === "UNAVAILABLE" ? "Cupón no disponible" : "Cupón disponible para un solo uso"
                    }</Body>}
                    {r.status === "Aprobado" && r.couponStatus === "AVAILABLE" &&
                    <Button
                      label={`Usar ${r.generatedPromoCode}`}
                      secondary
                      onPress={() =>
                        navigation.navigate("ClientNewOrderWizard", {
                          promoCode: r.generatedPromoCode!,
                        })
                      }
                    />}
                  </>
                )}
                {!!r.reviewReason && (
                  <Body muted>Motivo: {r.reviewReason}</Body>
                )}
                <Badge>{r.status}</Badge>
              </Card>
            ))}
        </>
      )}
      {tab === "Membresía" && (
        <>
          <Title style={benefitStyles.sectionTitle}>Membresía</Title>
          {catalogPlans.map((plan, index) => {
            const tone = membershipTone(plan.id, plan.name, index);
            const isCurrent = c.membershipPlanId
              ? c.membershipPlanId === plan.id
              : c.membershipTier === plan.name;
            const periodLabel =
              plan.interval === "YEARLY"
                ? "/ año"
                : plan.interval === "QUARTERLY"
                  ? "/ trimestre"
                  : "/ mes";
            return (
              <Card
                key={plan.id}
                style={[
                  benefitStyles.planCard,
                  { borderColor: tone.ink },
                  isCurrent && benefitStyles.currentPlan,
                ]}
              >
                {isCurrent && (
                  <View
                    style={[
                      benefitStyles.planBadge,
                      { backgroundColor: tone.soft },
                    ]}
                  >
                    <Icon
                      name="checkmark-circle"
                      size={14}
                      color={tone.ink}
                    />
                    <Text
                      style={[
                        benefitStyles.planBadgeText,
                        { color: tone.ink },
                      ]}
                    >
                      Plan actual
                    </Text>
                  </View>
                )}
                <View style={benefitStyles.planHeader}>
                  <Title
                    style={[
                      benefitStyles.planName,
                      { color: tone.ink },
                    ]}
                  >
                    {plan.name}
                  </Title>
                  <View style={benefitStyles.planPriceRow}>
                    <Text style={benefitStyles.planPrice}>
                      {money(plan.priceMonthly)}
                    </Text>
                    <Body muted style={benefitStyles.planPeriod}>
                      {periodLabel}
                    </Body>
                  </View>
                </View>
                {!!plan.description && (
                  <Body muted>{plan.description}</Body>
                )}
                <View style={benefitStyles.features}>
                  <View style={benefitStyles.feature}>
                    <Icon
                      name="checkmark-circle"
                      size={15}
                      color={tone.ink}
                    />
                    <Body style={benefitStyles.featureText}>
                      {plan.weeklyPickups === null
                        ? "Envíos gratis ilimitados"
                        : plan.weeklyPickups > 0
                          ? `${plan.weeklyPickups} envíos gratis por semana`
                          : "Sin envíos gratis incluidos"}
                    </Body>
                  </View>
                  {!!plan.includedWeight && plan.includedWeight > 0 && (
                    <View style={benefitStyles.feature}>
                      <Icon
                        name="checkmark-circle"
                        size={15}
                        color={tone.ink}
                      />
                      <Body style={benefitStyles.featureText}>
                        {plan.includedWeight} {plan.weightUnit ?? "KG"} incluidos{" "}{periodLabel}
                      </Body>
                    </View>
                  )}
                  {plan.priorityService && (
                    <View style={benefitStyles.feature}>
                      <Icon
                        name="checkmark-circle"
                        size={15}
                        color={tone.ink}
                      />
                      <Body style={benefitStyles.featureText}>
                        Atención prioritaria en planta y ruta
                      </Body>
                    </View>
                  )}
                  {plan.benefits.map((b) => (
                    <View key={b} style={benefitStyles.feature}>
                      <Icon
                        name="checkmark-circle"
                        size={15}
                        color={tone.ink}
                      />
                      <Body style={benefitStyles.featureText}>{b}</Body>
                    </View>
                  ))}
                </View>
                {isCurrent ? (
                  <>
                    {c.membershipExpiresAt && (
                      <Body muted>
                        Vigente hasta {c.membershipExpiresAt.slice(0, 10)}
                        {membershipInfo &&
                        membershipInfo.weeklyPickupsLimit !== null
                          ? ` · Envíos usados esta semana: ${membershipInfo.weeklyPickupsUsed}/${membershipInfo.weeklyPickupsLimit}`
                          : ""}
                      </Body>
                    )}
                    <Button
                      label="Cancelar membresía"
                      secondary
                      busy={a.busy}
                      onPress={() =>
                        void a.asyncRun(async () => {
                          await membershipService.cancel();
                          execute((r) => r.changeMembershipPlan(null));
                          const updated = await membershipService
                            .getCurrent()
                            .catch(() => null);
                          if (updated) setMembershipInfo(updated);
                        }, "Membresía cancelada.")
                      }
                    />
                  </>
                ) : (
                  <>
                    {plan.priceMonthly > 0 && (
                      <Body muted>
                        Se descontará {money(plan.priceMonthly)} de tu Billetera
                        Laundry al activar.
                      </Body>
                    )}
                    <Button
                      label={`Elegir plan ${plan.name}`}
                      style={[
                        benefitStyles.planButton,
                        { backgroundColor: tone.ink },
                      ]}
                      busy={a.busy}
                      onPress={() =>
                        void a.asyncRun(async () => {
                          const res = await membershipService.choose(plan.id);
                          execute((r) =>
                            r.changeMembershipPlan(plan.id, {
                              expiresAt: res.expiresAt,
                              status: res.status,
                              walletBalance: Number(res.walletBalance),
                            }),
                          );
                          const updated = await membershipService
                            .getCurrent()
                            .catch(() => null);
                          if (updated) setMembershipInfo(updated);
                        }, `Membresía ${plan.name} activada.`)
                      }
                    />
                  </>
                )}
              </Card>
            );
          })}
        </>
      )}
    </Page>
  );
}
