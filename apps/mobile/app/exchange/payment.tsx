import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PaymentAddressSection,
} from "../../src/components/ui/PaymentAddressSection";
import {
  PaymentDeliveryOptions,
  type ShippingOptionQuote,
} from "../../src/components/ui/PaymentDeliveryOptions";
import { PaymentPayerNotice } from "../../src/components/ui/PaymentPayerNotice";
import { PaymentSummaryCard } from "../../src/components/ui/PaymentSummaryCard";
import { fetchExchangeById } from "../../src/services/exchangeService";
import {
  fetchMyDefaultShippingAddress,
  fetchMyExchangeShipment,
  fetchShippingQuoteOptions,
  saveDefaultShippingAddress,
} from "../../src/services/shippingService";
import {
  isServiceFeeBypassedForTesting,
  isStripeConfigured,
  startServiceFeeCheckout,
} from "../../src/services/stripeService";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured, supabase } from "../../src/lib/supabase";
import {
  canPayServiceFeeForUser,
  computePaymentBreakdown,
  formatPriceEur,
  getCheckoutShipmentUserId,
  hasUserPaidServiceFee,
  isHandDelivery,
  isPremiumProfile,
  type DeliveryMethod,
  type Exchange,
  type Profile,
  type ShippingAddressInput,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

const EMPTY_ADDRESS: ShippingAddressInput = {
  fullName: "",
  phone: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "FR",
};

type CounterpartyProfile = Pick<
  Profile,
  | "subscriptionStatus"
  | "premiumGraceUntil"
  | "referralPremiumUntil"
  | "leaderboardPremiumUntil"
>;

async function fetchCounterpartyProfile(
  userId: string
): Promise<CounterpartyProfile | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from("profiles")
    .select(
      "subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until"
    )
    .eq("id", userId)
    .maybeSingle();

  if (!data) return null;
  return {
    subscriptionStatus: data.subscription_status,
    premiumGraceUntil: data.premium_grace_until,
    referralPremiumUntil: data.referral_premium_until,
    leaderboardPremiumUntil: data.leaderboard_premium_until,
  };
}

function isAddressComplete(input: ShippingAddressInput): boolean {
  return (
    input.fullName.trim().length > 0 &&
    input.phone.trim().length > 0 &&
    input.addressLine1.trim().length > 0 &&
    input.postalCode.trim().length > 0 &&
    input.city.trim().length > 0
  );
}

export default function ExchangePaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const userId = session?.user?.id;

  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [otherProfile, setOtherProfile] = useState<CounterpartyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAddress, setSavedAddress] = useState<Awaited<
    ReturnType<typeof fetchMyDefaultShippingAddress>
  > | null>(null);
  const [addressDraft, setAddressDraft] = useState<ShippingAddressInput>(EMPTY_ADDRESS);
  const [editingAddress, setEditingAddress] = useState(false);
  const [shippingOptions, setShippingOptions] = useState<ShippingOptionQuote[]>([]);
  const [selectedCarrier, setSelectedCarrier] = useState<DeliveryMethod | null>(null);
  const [selectedShippingCents, setSelectedShippingCents] = useState(0);
  const [quotesLoading, setQuotesLoading] = useState(false);

  const handDelivery = exchange ? isHandDelivery(exchange.deliveryMethod) : false;

  const load = useCallback(async () => {
    if (!id || !userId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchExchangeById(id, userId);
      if (!data) {
        setError("Échange introuvable.");
        setExchange(null);
        return;
      }
      if (data.status !== "awaiting_shipment") {
        setError("Cet échange n'est pas en attente de paiement.");
        setExchange(data);
        return;
      }
      if (!canPayServiceFeeForUser(data, userId)) {
        setError("Vous n'êtes pas autorisé à régler les frais pour cet échange.");
        setExchange(data);
        return;
      }
      if (hasUserPaidServiceFee(data, userId)) {
        router.replace(`/exchange/${id}`);
        return;
      }

      setExchange(data);
      const otherId =
        data.initiatorId === userId ? data.recipientId : data.initiatorId;
      setOtherProfile(await fetchCounterpartyProfile(otherId));

      const address = await fetchMyDefaultShippingAddress();
      setSavedAddress(address);
      if (address) {
        setAddressDraft({
          fullName: address.fullName,
          phone: address.phone,
          email: address.email ?? "",
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2 ?? "",
          postalCode: address.postalCode,
          city: address.city,
          countryCode: address.countryCode,
        });
      }

      if (!isHandDelivery(data.deliveryMethod)) {
        const shipmentUserId = getCheckoutShipmentUserId(data, userId);
        const existingShipment = await fetchMyExchangeShipment(data.id, shipmentUserId);
        if (existingShipment?.shippingCostCents && existingShipment.carrier) {
          setSelectedCarrier(existingShipment.carrier);
          setSelectedShippingCents(existingShipment.shippingCostCents);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [id, router, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadQuoteOptions = useCallback(async () => {
    if (!exchange || handDelivery || !isAddressComplete(addressDraft)) return;
    setQuotesLoading(true);
    setError(null);
    try {
      await saveDefaultShippingAddress(addressDraft);
      const result = await fetchShippingQuoteOptions(exchange.id);
      setShippingOptions(
        result.options.map((o) => ({
          carrier: o.carrier as DeliveryMethod,
          costCents: o.costCents,
          costEur: o.costEur,
          estimatedDays: o.estimatedDays,
        }))
      );
      if (!selectedCarrier && result.options.length > 0) {
        const preferred =
          result.options.find((o) => o.carrier === exchange.deliveryMethod) ??
          result.options[0];
        setSelectedCarrier(preferred.carrier as DeliveryMethod);
        setSelectedShippingCents(preferred.costCents);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Devis indisponible");
    } finally {
      setQuotesLoading(false);
    }
  }, [addressDraft, exchange, handDelivery, selectedCarrier]);

  useEffect(() => {
    if (!loading && exchange && !handDelivery && isAddressComplete(addressDraft)) {
      void loadQuoteOptions();
    }
  }, [loading, exchange, handDelivery, addressDraft.fullName, addressDraft.addressLine1]);

  async function handleSelectCarrier(carrier: DeliveryMethod) {
    if (!exchange) return;
    setSelectedCarrier(carrier);
    setQuotesLoading(true);
    setError(null);
    try {
      const result = await fetchShippingQuoteOptions(exchange.id, carrier);
      const selected = result.selected;
      if (selected) {
        setSelectedShippingCents(selected.costCents);
      } else {
        const match = result.options.find((o) => o.carrier === carrier);
        setSelectedShippingCents(match?.costCents ?? 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sélection impossible");
    } finally {
      setQuotesLoading(false);
    }
  }

  const breakdown = useMemo(() => {
    if (!exchange || !userId) return null;
    return computePaymentBreakdown({
      exchangeType: exchange.type,
      payerUserId: userId,
      initiatorId: exchange.initiatorId,
      recipientId: exchange.recipientId,
      payerProfile: profile,
      otherPartyProfile: otherProfile,
      bundleItemCount: exchange.bundleItemCount ?? 1,
      shippingCostCents: selectedShippingCents,
      handDelivery,
    });
  }, [exchange, userId, profile, otherProfile, selectedShippingCents, handDelivery]);

  const canPay =
    breakdown &&
    isAddressComplete(addressDraft) &&
    (handDelivery || (selectedCarrier !== null && selectedShippingCents > 0));

  async function handlePay() {
    if (!exchange || !userId || !breakdown || !canPay) return;

    setActing(true);
    setError(null);
    try {
      await saveDefaultShippingAddress(addressDraft);
      if (!handDelivery && selectedCarrier) {
        await fetchShippingQuoteOptions(exchange.id, selectedCarrier);
      }
      if (!isStripeConfigured && !isServiceFeeBypassedForTesting) {
        throw new Error("Stripe non configuré — impossible de régler les frais.");
      }
      await startServiceFeeCheckout(exchange.id);
      router.replace(`/exchange/${exchange.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Paiement impossible");
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  if (!exchange || !breakdown) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? "Échange introuvable"}</Text>
      </View>
    );
  }

  const exchangeTypeLabel =
    exchange.type === "don"
      ? "🎁 Don"
      : `🔄 Échange${isPremiumProfile(profile) ? " · Premium" : " · Gratuit"}`;
  const itemLabel =
    exchange.type === "don" ? "Valeur du don" : "Valeur de l'échange";
  const payLabel =
    breakdown.totalEur === 0
      ? "Confirmer"
      : `Payer ${formatPriceEur(breakdown.totalEur)}`;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <PaymentPayerNotice breakdown={breakdown} exchangeTypeLabel={exchangeTypeLabel} />

        <PaymentAddressSection
          address={savedAddress}
          editing={editingAddress}
          onToggleEdit={() => setEditingAddress((v) => !v)}
          addressDraft={addressDraft}
          onAddressChange={setAddressDraft}
        />

        {!handDelivery ? (
          <>
            {quotesLoading && shippingOptions.length === 0 ? (
              <ActivityIndicator color={colors.mint} style={styles.loader} />
            ) : (
              <PaymentDeliveryOptions
                options={shippingOptions}
                selectedCarrier={selectedCarrier}
                onSelect={(carrier) => void handleSelectCarrier(carrier)}
                loading={quotesLoading}
              />
            )}
          </>
        ) : null}

        <PaymentSummaryCard breakdown={breakdown} itemLabel={itemLabel} />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {!isSupabaseConfigured ? (
          <Text style={styles.hint}>Backend non connecté.</Text>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.footerTotal}>
          <Text style={styles.footerLabel}>Total à payer</Text>
          <Text style={styles.footerAmount}>{formatPriceEur(breakdown.totalEur)}</Text>
        </View>
        <Pressable
          style={[styles.payBtn, (!canPay || acting) && styles.payBtnDisabled]}
          disabled={!canPay || acting}
          onPress={() => void handlePay()}
        >
          {acting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.payBtnText}>{payLabel}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  loader: { marginVertical: spacing.md },
  errorText: {
    ...text.body,
    color: colors.error,
    textAlign: "center",
  },
  hint: {
    ...text.caption,
    color: colors.slate,
    textAlign: "center",
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.sm,
    ...{
      shadowColor: "#000",
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 8,
    },
  },
  footerTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerLabel: { ...text.body, color: colors.slate },
  footerAmount: { ...text.h2, color: colors.deep },
  payBtn: {
    backgroundColor: colors.mint,
    borderRadius: radius.lg,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  payBtnDisabled: { opacity: 0.5 },
  payBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 17,
    color: colors.white,
    fontWeight: "800",
  },
});
