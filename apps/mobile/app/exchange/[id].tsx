import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ExchangeChat } from "../../src/components/ui/ExchangeChat";
import { ShippingLabelPanel } from "../../src/components/ui/ShippingLabelPanel";
import {
  acceptExchange,
  cancelExchange,
  confirmExchangeValidation,
  confirmReceipt,
  fetchExchangeById,
  rejectExchange,
  submitShipment,
} from "../../src/services/exchangeService";
import {
  isServiceFeeBypassedForTesting,
  isStripeConfigured,
  savePendingShipment,
  startServiceFeeCheckout,
} from "../../src/services/stripeService";
import { scheduleShipmentDeadlineReminders } from "../../src/services/pushService";
import { usePremiumUpsell } from "../../src/contexts/PremiumUpsellContext";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import {
  FREE_EXCHANGES_PER_MONTH,
  MAX_EXCHANGE_CANCELLATIONS,
  POINTS,
  canDonShipperProceed,
  formatPriceEur,
  getCheckoutShipmentUserId,
  hasUserPaidServiceFee,
  hasUserShipped,
  isPremiumProfile,
  isHandDelivery,
  deliveryMethodLabel,
  deliveryMethodIcon,
  shipmentActionLabel,
  shipmentDeadlineLabel,
  trackingNumberLabel,
  trackingNumberPlaceholder,
  validateTrackingNumber,
  type Exchange,
  type ExchangeShipment,
} from "@loopi/shared";
import { fetchMyExchangeShipment } from "../../src/services/shippingService";
import {
  canCancelExchange,
  canConfirmReceipt,
  canPayServiceFee,
  canSubmitShipmentTracking,
  remainingCancellations,
} from "../../src/utils/exchangeRoles";
import { hapticError, hapticPress, hapticSuccess } from "../../src/lib/haptics";
import { colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

const STATUS_LABELS: Record<string, string> = {
  requested: "Demande envoyée",
  accepted: "Acceptée — validation mutuelle",
  mutually_validated: "Validée",
  awaiting_shipment: "En attente d'envoi (72h)",
  shipped: "Colis expédié",
  received: "Reçu",
  completed: "Terminé ✓",
  cancelled: "Annulé",
  disputed: "Litige",
};

export default function ExchangeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const { tryShow } = usePremiumUpsell();
  const userId = session?.user?.id;
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shipmentSubmitting, setShipmentSubmitting] = useState(false);
  const [myShipment, setMyShipment] = useState<ExchangeShipment | null>(null);

  const load = useCallback(async () => {
    if (!id || !userId) return;
    setLoading(true);
    try {
      const data = await fetchExchangeById(id, userId);
      setExchange(data);
      if (data && userId) {
        const shipmentUserId = getCheckoutShipmentUserId(data, userId);
        const shipment = await fetchMyExchangeShipment(data.id, shipmentUserId);
        setMyShipment(shipment);
        if (shipment?.trackingNumber && !trackingNumber) {
          setTrackingNumber(shipment.trackingNumber);
        }
      }
      setError(data ? null : "Échange introuvable");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    void load();
  }, [load, userId]);

  useEffect(() => {
    if (exchange?.status === "awaiting_shipment" && exchange.shipmentDeadlineAt) {
      void scheduleShipmentDeadlineReminders(
        exchange.id,
        new Date(exchange.shipmentDeadlineAt)
      );
    }
  }, [exchange?.id, exchange?.status, exchange?.shipmentDeadlineAt]);

  async function handleConfirmShipmentWithPayment() {
    if (!exchange || !userId) return;
    const handDelivery = isHandDelivery(exchange.deliveryMethod);
    if (!handDelivery && !trackingNumber.trim()) return;

    void hapticPress();
    setShipmentSubmitting(true);
    setActing(true);
    setFeedback(null);
    setError(null);
    try {
      if (!isStripeConfigured) {
        throw new Error("Stripe non configuré — impossible de régler les frais de service.");
      }
      await savePendingShipment(exchange.id, {
        trackingNumber: trackingNumber.trim() || undefined,
      });
      await startServiceFeeCheckout(exchange.id);
      await hapticSuccess();
      setFeedback("Frais réglés — envoi confirmé !");
      await load();
    } catch (e) {
      await hapticError();
      setError(e instanceof Error ? e.message : "Action impossible");
    } finally {
      setShipmentSubmitting(false);
      setActing(false);
    }
  }

  async function handleConfirmShipmentOnly() {
    if (!exchange || !userId) return;
    const handDelivery = isHandDelivery(exchange.deliveryMethod);
    const tracking = trackingNumber.trim();
    if (!handDelivery && !tracking) return;

    if (!handDelivery) {
      const validation = validateTrackingNumber(exchange.deliveryMethod, tracking);
      if (!validation.valid) {
        setError(validation.error ?? "Numéro de suivi invalide.");
        await hapticError();
        return;
      }
    }

    void hapticPress();
    setShipmentSubmitting(true);
    setActing(true);
    setFeedback(null);
    setError(null);
    try {
      await submitShipment(exchange.id, userId, {
        trackingNumber: trackingNumber.trim() || undefined,
      });
      await hapticSuccess();
      setFeedback(
        handDelivery
          ? "🤝 Remise confirmée — votre correspondant est prévenu !"
          : "📦 Colis expédié — votre correspondant est prévenu !"
      );
      await load();
    } catch (e) {
      await hapticError();
      setError(e instanceof Error ? e.message : "Action impossible");
    } finally {
      setShipmentSubmitting(false);
      setActing(false);
    }
  }

  async function runAction(action: () => Promise<unknown>, successMsg: string) {
    setActing(true);
    setFeedback(null);
    setError(null);
    try {
      await action();
      setFeedback(successMsg);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action impossible");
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

  if (!exchange || !userId) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? "Échange introuvable"}</Text>
      </View>
    );
  }

  const isInitiator = userId === exchange.initiatorId;
  const isRecipient = userId === exchange.recipientId;
  const isDon = exchange.type === "don";
  const handDelivery = isHandDelivery(exchange.deliveryMethod);
  const bundleCount = exchange.bundleItemCount ?? 1;
  const isPremium = isPremiumProfile(profile);
  const mayPayFees = canPayServiceFee(exchange, userId);
  const mayShip = canSubmitShipmentTracking(exchange, userId);
  const myFeesPaid =
    hasUserPaidServiceFee(exchange, userId) || isServiceFeeBypassedForTesting;
  const donShipperCanProceed =
    canDonShipperProceed(exchange) || isServiceFeeBypassedForTesting;
  const myShipped = hasUserShipped(exchange, userId);
  const otherPartyShipped = isInitiator
    ? !!exchange.recipientShippedAt
    : !!exchange.initiatorShippedAt;
  const myTrackingNumber = isInitiator
    ? exchange.initiatorTrackingNumber
    : exchange.recipientTrackingNumber;
  const myConfirmed = isInitiator
    ? !!exchange.initiatorConfirmedAt
    : isRecipient
      ? !!exchange.recipientConfirmedAt
      : false;
  const showCancel = canCancelExchange(exchange, userId);
  const cancellationsLeft = remainingCancellations(profile?.cancellationCount ?? 0);
  const canUseCancellation = cancellationsLeft > 0;
  const shipmentDisabled =
    shipmentSubmitting ||
    acting ||
    (!handDelivery && !trackingNumber.trim() && !myShipment?.trackingNumber) ||
    (isDon ? !donShipperCanProceed : !myFeesPaid);
  const showConfirmReceipt = canConfirmReceipt(exchange, userId);
  const deliveryLabel = deliveryMethodLabel(exchange.deliveryMethod);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>Statut</Text>
        <Text style={styles.statusValue}>{STATUS_LABELS[exchange.status] ?? exchange.status}</Text>
        <Text style={styles.meta}>
          {exchange.type === "don" ? "🎁 Don" : "🔄 Échange"} ·{" "}
          {isDon
            ? (exchange.recipientListingTitle ?? "Objet donné")
            : `${exchange.initiatorListingTitle ?? "Jouet A"} ↔ ${exchange.recipientListingTitle ?? "Jouet B"}`}
          {bundleCount > 1 ? ` · Lot de ${bundleCount} jouets` : ""}
        </Text>
        <Text style={styles.deliveryBadge}>
          {deliveryMethodIcon(exchange.deliveryMethod ?? "colissimo")} {deliveryLabel}
        </Text>
        {exchange.shipmentDeadlineAt && exchange.status === "awaiting_shipment" ? (
          <Text style={styles.deadline}>
            {shipmentDeadlineLabel(exchange.deliveryMethod)}{" "}
            {new Date(exchange.shipmentDeadlineAt).toLocaleString("fr-FR")}
          </Text>
        ) : null}
        {handDelivery && exchange.status === "awaiting_shipment" && mayShip && !myShipped ? (
          <Text style={styles.handHint}>
            Convenez du lieu et de l&apos;horaire via le chat, puis confirmez la remise.
          </Text>
        ) : null}
        {!isDon && exchange.status === "awaiting_shipment" && myShipped && !otherPartyShipped ? (
          <Text style={styles.waitFee}>
            {handDelivery
              ? "✓ Vous avez confirmé la remise — en attente de votre correspondant."
              : "✓ Votre colis est expédié — en attente de l'envoi de votre correspondant."}
          </Text>
        ) : null}
        {!isDon && exchange.status === "awaiting_shipment" && myShipped && myTrackingNumber ? (
          <Text style={styles.meta}>Votre suivi : {myTrackingNumber}</Text>
        ) : null}
      </View>

      <ExchangeChat exchangeId={exchange.id} userId={userId} />

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {exchange.status === "requested" && isRecipient ? (
        <>
          <Text style={styles.recipientDelivery}>
            Mode proposé : {deliveryMethodIcon(exchange.deliveryMethod ?? "colissimo")}{" "}
            {deliveryLabel}
          </Text>
          <Pressable
            style={styles.btn}
            disabled={acting}
            onPress={() =>
              void runAction(() => acceptExchange(exchange.id, userId), "Demande acceptée !")
            }
          >
            <Text style={styles.btnText}>Accepter la demande</Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnOutline]}
            disabled={acting}
            onPress={() =>
              void runAction(() => rejectExchange(exchange.id, userId), "Demande refusée.")
            }
          >
            <Text style={styles.btnOutlineText}>Refuser</Text>
          </Pressable>
        </>
      ) : null}

      {exchange.status === "accepted" && !isDon ? (
        <>
          <Pressable
            style={[styles.btn, styles.btnMint]}
            disabled={acting || myConfirmed}
            onPress={() =>
              void runAction(
                () => confirmExchangeValidation(exchange.id, userId),
                myConfirmed ? "Déjà validé" : "Validation enregistrée"
              )
            }
          >
            <Text style={styles.btnText}>
              {myConfirmed ? "✓ Vous avez validé" : "Valider mutuellement"}
            </Text>
          </Pressable>
        </>
      ) : null}

      {exchange.status === "awaiting_shipment" && mayPayFees && !myFeesPaid ? (
        <>
          <Pressable
            style={[styles.btn, styles.btnEco]}
            disabled={acting}
            onPress={() =>
              router.push({ pathname: "/exchange/payment", params: { id: exchange.id } })
            }
          >
            <Text style={styles.btnTextDark}>
              {isPremium ? "Aller au paiement →" : `Régler les frais →`}
            </Text>
          </Pressable>
        </>
      ) : null}

      {exchange.status === "awaiting_shipment" && isDon && mayShip && !myShipped ? (
        <>
          {isServiceFeeBypassedForTesting ? (
            <Text style={styles.testHint}>
              Mode test — expédition sans paiement Stripe (Stripe non configuré).
            </Text>
          ) : null}
          {!donShipperCanProceed && !isServiceFeeBypassedForTesting ? (
            <Text style={styles.waitFee}>
              En attente du paiement des frais par le receveur du don.
            </Text>
          ) : null}
          {!handDelivery ? (
            <>
              <ShippingLabelPanel
                exchangeId={exchange.id}
                deliveryMethod={exchange.deliveryMethod}
                existingShipment={myShipment}
                disabled={!donShipperCanProceed && !isServiceFeeBypassedForTesting}
                onLabelCreated={(num) => {
                  setTrackingNumber(num);
                  void load();
                }}
              />
              <Text style={styles.label}>{trackingNumberLabel(exchange.deliveryMethod)}</Text>
              <TextInput
                style={styles.input}
                placeholder={trackingNumberPlaceholder(exchange.deliveryMethod)}
                placeholderTextColor={colors.slate}
                value={trackingNumber}
                onChangeText={setTrackingNumber}
                editable={donShipperCanProceed || isServiceFeeBypassedForTesting}
              />
            </>
          ) : null}
          <Pressable
            style={({ pressed }) => [
              styles.btn,
              styles.btnEco,
              pressed && !shipmentDisabled && styles.btnPressed,
              shipmentDisabled && styles.btnDisabled,
              shipmentSubmitting && styles.btnSubmitting,
            ]}
            disabled={shipmentDisabled}
            onPress={() => void handleConfirmShipmentOnly()}
          >
            {shipmentSubmitting ? (
              <View style={styles.btnContent}>
                <ActivityIndicator color={colors.deep} size="small" />
                <Text style={styles.btnTextDark}>Envoi en cours…</Text>
              </View>
            ) : (
              <Text style={styles.btnTextDark}>
                {handDelivery ? "Confirmer la remise du don" : "Confirmer l'expédition du don"}
              </Text>
            )}
          </Pressable>
        </>
      ) : null}

      {exchange.status === "awaiting_shipment" && !isDon && mayShip && myFeesPaid && !myShipped ? (
        <>
          {isServiceFeeBypassedForTesting ? (
            <Text style={styles.testHint}>
              Mode test — expédition sans paiement Stripe (Stripe non configuré).
            </Text>
          ) : null}
          {!handDelivery ? (
            <>
              <ShippingLabelPanel
                exchangeId={exchange.id}
                deliveryMethod={exchange.deliveryMethod}
                existingShipment={myShipment}
                disabled={!myFeesPaid && !isServiceFeeBypassedForTesting}
                onLabelCreated={(num) => {
                  setTrackingNumber(num);
                  void load();
                }}
              />
              <Text style={styles.label}>
                {trackingNumberLabel(exchange.deliveryMethod)} (votre envoi)
              </Text>
              <TextInput
                style={styles.input}
                placeholder={trackingNumberPlaceholder(exchange.deliveryMethod)}
                placeholderTextColor={colors.slate}
                value={trackingNumber}
                onChangeText={setTrackingNumber}
              />
            </>
          ) : null}
          <Pressable
            style={({ pressed }) => [
              styles.btn,
              styles.btnEco,
              pressed && !shipmentDisabled && styles.btnPressed,
              shipmentDisabled && styles.btnDisabled,
              shipmentSubmitting && styles.btnSubmitting,
            ]}
            disabled={shipmentDisabled}
            onPress={() => void handleConfirmShipmentOnly()}
          >
            {shipmentSubmitting ? (
              <View style={styles.btnContent}>
                <ActivityIndicator color={colors.deep} size="small" />
                <Text style={styles.btnTextDark}>Envoi en cours…</Text>
              </View>
            ) : (
              <Text style={styles.btnTextDark}>{shipmentActionLabel(exchange.deliveryMethod)}</Text>
            )}
          </Pressable>
        </>
      ) : null}

      {showConfirmReceipt ? (
        <Pressable
          style={[styles.btn, styles.btnMint]}
          disabled={acting}
          onPress={() =>
            void (async () => {
              await runAction(
                () => confirmReceipt(exchange.id, userId),
                `Réception confirmée — +${POINTS.EXCHANGE_RECEIVED} pts !`
              );
              await refreshProfile();
              const updated = useAuthStore.getState().profile;
              if (
                !isPremiumProfile(updated) &&
                updated?.exchangesThisMonth === FREE_EXCHANGES_PER_MONTH
              ) {
                void tryShow("exchange_limit");
              }
            })()
          }
        >
          <Text style={styles.btnText}>Confirmer la réception (+{POINTS.EXCHANGE_RECEIVED} pts)</Text>
        </Pressable>
      ) : null}

      {showCancel ? (
        <>
          <Pressable
            style={[styles.btn, styles.btnOutline, !canUseCancellation && styles.btnDisabled]}
            disabled={acting || !canUseCancellation}
            onPress={() =>
              void (async () => {
                await runAction(
                  () => cancelExchange(exchange.id, userId),
                  "Échange annulé."
                );
                await refreshProfile();
              })()
            }
          >
            <Text style={styles.btnOutlineText}>Annuler l&apos;échange</Text>
          </Pressable>
          <Text style={styles.cancelHint}>
            {canUseCancellation
              ? `${cancellationsLeft} annulation${cancellationsLeft > 1 ? "s" : ""} restante${cancellationsLeft > 1 ? "s" : ""} sur ${MAX_EXCHANGE_CANCELLATIONS}`
              : `Limite atteinte (${MAX_EXCHANGE_CANCELLATIONS} annulations utilisées)`}
          </Text>
        </>
      ) : null}

      {acting ? <ActivityIndicator color={colors.coral} style={{ marginTop: spacing.md }} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  statusCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  statusLabel: { color: colors.slate, fontSize: 13 },
  statusValue: { fontSize: 20, fontWeight: "800", color: colors.coral },
  meta: { ...text.body, fontSize: 13, marginTop: 6 },
  deliveryBadge: {
    ...text.caption,
    fontSize: 13,
    fontWeight: "700",
    color: colors.deep,
    marginTop: 8,
  },
  handHint: {
    color: colors.slate,
    fontSize: 12,
    marginTop: 6,
    fontStyle: "italic",
    lineHeight: 17,
  },
  recipientDelivery: {
    ...text.body,
    fontSize: 14,
    fontWeight: "600",
    color: colors.deep,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  deadline: { color: colors.error, fontSize: 12, marginTop: 6, fontWeight: "600" },
  waitFee: {
    color: colors.slate,
    fontSize: 13,
    marginBottom: spacing.sm,
    fontStyle: "italic",
  },
  testHint: {
    color: colors.sunshine,
    fontSize: 12,
    marginBottom: spacing.sm,
    fontWeight: "600",
  },
  feedback: { color: colors.success, fontWeight: "600", marginBottom: spacing.sm },
  error: { color: colors.error, marginBottom: spacing.sm },
  label: { ...text.label, marginBottom: spacing.sm },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  btn: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    padding: 14,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  btnOutline: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.error,
  },
  btnMint: { backgroundColor: colors.mint },
  btnEco: { backgroundColor: colors.eco },
  btnPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
  btnSubmitting: {
    opacity: 0.88,
  },
  btnContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  btnText: { color: colors.white, fontWeight: "700" },
  btnOutlineText: { color: colors.error, fontWeight: "700" },
  btnDisabled: { opacity: 0.45 },
  btnTextDark: { color: colors.deep, fontWeight: "700" },
  cancelHint: {
    color: colors.slate,
    fontSize: 12,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
});
