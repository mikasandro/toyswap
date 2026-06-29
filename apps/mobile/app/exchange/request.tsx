import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  fetchListingById,
} from "../../src/services/listingService";
import { usePremiumUpsell } from "../../src/contexts/PremiumUpsellContext";
import { canInitiateExchange, requestExchange } from "../../src/services/exchangeService";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import {
  FREE_DONATIONS_RECEIVED_LIMIT,
  FREE_PLAN_NAME,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  SUBSCRIPTION_PRICE_EUR,
  DAILY_SWIPES_LIMIT,
  formatPriceEur,
  DEFAULT_DELIVERY_METHOD,
  DONATION_DELIVERY_METHODS,
  getDonationItemLabel,
  INDICATIVE_MONDIAL_RELAY_EUR,
  isHandDelivery,
  type DeliveryMethod,
  type Listing,
} from "@loopi/shared";
import { DeliveryMethodPicker } from "../../src/components/ui/DeliveryMethodPicker";
import { DonationValueBannerFromParams } from "../../src/components/ui/DonationValueBanner";
import { CATEGORY_LABELS, colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function ExchangeRequestScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ listingId: string }>();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const { tryShow } = usePremiumUpsell();
  const userId = session?.user?.id;
  const [targetListing, setTargetListing] = useState<Listing | null>(null);
  const [message, setMessage] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(DEFAULT_DELIVERY_METHOD);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId || !params.listingId) {
      router.replace("/(tabs)/search");
      return;
    }

    (async () => {
      setLoading(true);
      try {
        const listing = await fetchListingById(params.listingId);
        if (!listing) {
          setError("Annonce introuvable.");
          return;
        }
        if (listing.ownerId === userId) {
          setError("C'est votre propre annonce.");
          return;
        }
        if (listing.status !== "published") {
          setError("Cette annonce n'est plus disponible.");
          return;
        }

        setTargetListing(listing);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur de chargement");
      } finally {
        setLoading(false);
      }
    })();
  }, [params.listingId, router, userId]);

  useEffect(() => {
    if (!userId) {
      setBlockReason(null);
      return;
    }
    if (!targetListing) {
      setBlockReason(null);
      return;
    }

    void (async () => {
      const check = await canInitiateExchange(userId);
      if (!check.allowed) {
        const reason = check.reason ?? "Action impossible";
        setBlockReason(reason);
        if (reason.includes("Limite de") || reason.includes("limite") || reason.includes("Passez à")) {
          void tryShow("donation_received_limit");
        }
      } else {
        setBlockReason(null);
      }
    })();
  }, [targetListing, tryShow, userId]);

  async function handleSubmit() {
    if (!userId || !targetListing) return;

    setSubmitting(true);
    setError(null);
    try {
      const exchange = await requestExchange({
        initiatorId: userId,
        recipientId: targetListing.ownerId,
        recipientListingId: targetListing.id,
        initialMessage: message,
        deliveryMethod,
      });
      router.replace(`/exchange/${exchange.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'envoyer la demande");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  if (!targetListing) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? "Annonce introuvable"}</Text>
      </View>
    );
  }

  const handDelivery = isHandDelivery(deliveryMethod);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Demander ce don</Text>
        <Text style={styles.listingTitle}>{targetListing.title}</Text>
        <Text style={styles.meta}>
          {CATEGORY_LABELS[targetListing.category]} · {targetListing.owner?.displayName}
        </Text>
      </View>

      {blockReason ? (
        <View style={styles.warn}>
          <Text style={styles.warnText}>{blockReason}</Text>
        </View>
      ) : (
        <View style={styles.info}>
          <Text style={styles.infoText}>
            Demandez ce don gratuitement — vous ne payez que la livraison (ou rien en main propre).
          </Text>
          <Text style={styles.infoSub}>
            {FREE_PLAN_NAME} : {FREE_DONATIONS_RECEIVED_LIMIT} dons reçus gratuits · {SUBSCRIPTION_NAME}{" "}
            ({formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois) : {SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT}{" "}
            demandes/mois · {DAILY_SWIPES_LIMIT} swipes/jour pour tous
          </Text>
        </View>
      )}

      <Text style={styles.label}>Mode de livraison</Text>
      <Text style={styles.hint}>
        Choisissez comment vous souhaitez recevoir le don.
      </Text>
      <DeliveryMethodPicker
        value={deliveryMethod}
        onChange={setDeliveryMethod}
        methods={
          targetListing.allowedDeliveryMethods && targetListing.allowedDeliveryMethods.length > 0
            ? targetListing.allowedDeliveryMethods
            : DONATION_DELIVERY_METHODS
        }
      />

      <DonationValueBannerFromParams
        originalValueEur={targetListing.originalValueEur}
        shippingEur={handDelivery ? 0 : INDICATIVE_MONDIAL_RELAY_EUR}
        handDelivery={handDelivery}
        shippingIsEstimate={!handDelivery}
        itemLabel={getDonationItemLabel(targetListing.category)}
      />

      <Text style={styles.label}>Message (optionnel)</Text>
      <TextInput
        style={styles.input}
        placeholder="Bonjour, ce jouet m'intéresse…"
        placeholderTextColor={colors.slate}
        value={message}
        onChangeText={setMessage}
        multiline
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[
          styles.submit,
          (submitting || !!blockReason) && styles.submitDisabled,
        ]}
        onPress={() => void handleSubmit()}
        disabled={submitting || !!blockReason}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitText}>Envoyer la demande</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardTitle: { ...text.h2, marginBottom: spacing.sm },
  listingTitle: { ...text.h3 },
  meta: { ...text.body, color: colors.slate, marginTop: 4 },
  warn: {
    backgroundColor: colors.sunshineMuted,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  warnText: { ...text.body, fontSize: 13 },
  info: {
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  infoText: { ...text.body, fontSize: 13, color: colors.deep },
  infoSub: { ...text.caption, fontSize: 12, color: colors.slate, marginTop: 4 },
  label: { ...text.label, marginTop: spacing.md, marginBottom: spacing.sm },
  hint: { ...text.body, color: colors.slate },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 90,
    textAlignVertical: "top",
  },
  error: { color: colors.error, marginTop: spacing.sm },
  submit: {
    marginTop: spacing.lg,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    padding: 16,
    alignItems: "center",
  },
  submitDisabled: { opacity: 0.55 },
  submitText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
