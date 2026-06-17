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
  fetchListingsByOwner,
  fetchMyListings,
} from "../../src/services/listingService";
import { usePremiumUpsell } from "../../src/contexts/PremiumUpsellContext";
import { canInitiateExchange, requestExchange } from "../../src/services/exchangeService";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import {
  BUNDLE_MAX_ITEMS,
  FREE_EXCHANGES_PER_MONTH,
  FREE_PLAN_NAME,
  SUBSCRIPTION_NAME,
  DEFAULT_DELIVERY_METHOD,
  type DeliveryMethod,
  type Listing,
} from "@loopi/shared";
import { DeliveryMethodPicker } from "../../src/components/ui/DeliveryMethodPicker";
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
  const [sellerListings, setSellerListings] = useState<Listing[]>([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [myListingId, setMyListingId] = useState<string | null>(null);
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
        const sameSellerListings = await fetchListingsByOwner(listing.ownerId, listing.id);
        const mine = listing.isDonationOnly ? [] : await fetchMyListings(userId);
        if (listing.ownerId === userId) {
          setError("C'est votre propre annonce.");
          return;
        }
        if (listing.status !== "published") {
          setError("Cette annonce n'est plus disponible.");
          return;
        }

        setTargetListing(listing);
        setSellerListings(sameSellerListings);
        setSelectedBundleIds(listing ? [listing.id] : []);
        setMyListings(mine);
        setMyListingId(mine[0]?.id ?? null);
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
    if (!targetListing.isDonationOnly && !myListingId) {
      setBlockReason(null);
      return;
    }

    void (async () => {
      const check = await canInitiateExchange(
        userId,
        targetListing.isDonationOnly ? undefined : myListingId ?? undefined,
        { type: targetListing.isDonationOnly ? "don" : "swap" }
      );
      if (!check.allowed) {
        const reason = check.reason ?? "Action impossible";
        setBlockReason(reason);
        if (reason.includes("Limite de") || reason.includes("limite")) {
          void tryShow("exchange_limit");
        }
      } else {
        setBlockReason(null);
      }
    })();
  }, [myListingId, targetListing, tryShow, userId]);

  async function handleSubmit() {
    if (!userId || !targetListing) return;
    const donation = targetListing.isDonationOnly;
    if (!donation && !myListingId) return;

    setSubmitting(true);
    setError(null);
    try {
      const bundleListingIds = selectedBundleIds.filter((id) => id !== targetListing.id);
      const exchange = await requestExchange({
        initiatorId: userId,
        recipientId: targetListing.ownerId,
        type: donation ? "don" : "swap",
        ...(myListingId ? { initiatorListingId: myListingId } : {}),
        recipientListingId: targetListing.id,
        bundleListingIds,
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

  const isDon = targetListing.isDonationOnly;
  const bundleCount = selectedBundleIds.length;

  function toggleBundleListing(listingId: string) {
    setSelectedBundleIds((prev) => {
      if (prev.includes(listingId)) {
        if (listingId === targetListing?.id) return prev;
        return prev.filter((id) => id !== listingId);
      }
      if (prev.length >= BUNDLE_MAX_ITEMS) return prev;
      return [...prev, listingId];
    });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isDon ? "🎁 Demander ce don" : "🔄 Proposer un échange"}
        </Text>
        <Text style={styles.listingTitle}>{targetListing.title}</Text>
        <Text style={styles.meta}>
          {CATEGORY_LABELS[targetListing.category]} · {targetListing.owner?.displayName}
        </Text>
      </View>

      {blockReason ? (
        <View style={styles.warn}>
          <Text style={styles.warnText}>{blockReason}</Text>
        </View>
      ) : isDon ? (
        <View style={styles.info}>
          <Text style={styles.infoText}>
            Demandez ce don gratuitement — aucun échange requis de votre part.
          </Text>
          <Text style={styles.infoSub}>
            Le donateur pourra accepter ou refuser votre demande.
          </Text>
        </View>
      ) : (
        <View style={styles.info}>
          <Text style={styles.infoText}>
            Vous pouvez proposer le même jouet à plusieurs personnes.
          </Text>
          <Text style={styles.infoSub}>
            Dès qu&apos;une accepte, les autres demandes seront annulées automatiquement.
          </Text>
          <Text style={[styles.infoSub, { marginTop: 8 }]}>
            {FREE_PLAN_NAME} : {FREE_EXCHANGES_PER_MONTH} échanges/mois · {SUBSCRIPTION_NAME} = illimité
          </Text>
        </View>
      )}
      {!isDon ? (
        <>
          <Text style={styles.label}>Votre jouet proposé</Text>
          {myListings.length === 0 ? (
            <Text style={styles.hint}>Publiez d&apos;abord un jouet pour proposer un échange.</Text>
          ) : (
            <View style={styles.chips}>
              {myListings.map((item) => {
                const active = myListingId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setMyListingId(item.id)}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : null}

      {!isDon && sellerListings.length > 0 ? (
        <>
          <Text style={styles.label}>
            Composer un lot (même vendeur) · {bundleCount}/{BUNDLE_MAX_ITEMS}
          </Text>
          <Text style={styles.hint}>
            Ajoutez jusqu&apos;à {BUNDLE_MAX_ITEMS} jouets du même vendeur — compte pour 1 seul
            échange.
          </Text>
          <View style={styles.chips}>
            <Pressable
              style={[styles.chip, styles.chipActive]}
              disabled
            >
              <Text style={[styles.chipText, styles.chipTextActive]} numberOfLines={1}>
                ✓ {targetListing.title}
              </Text>
            </Pressable>
            {sellerListings.map((item) => {
              const selected = selectedBundleIds.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => toggleBundleListing(item.id)}
                >
                  <Text
                    style={[styles.chipText, selected && styles.chipTextActive]}
                    numberOfLines={1}
                  >
                    {selected ? "✓ " : "+ "}
                    {item.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>Mode de livraison</Text>
      <Text style={styles.hint}>
        Choisissez comment vous souhaitez recevoir ou échanger le jouet.
      </Text>
      <DeliveryMethodPicker value={deliveryMethod} onChange={setDeliveryMethod} />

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
          (submitting || !!blockReason || (!isDon && !myListingId)) && styles.submitDisabled,
        ]}
        onPress={() => void handleSubmit()}
        disabled={submitting || !!blockReason || (!isDon && !myListingId)}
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
  label: { ...text.label, marginTop: spacing.md, marginBottom: spacing.sm },  hint: { ...text.body, color: colors.slate },
  chips: { gap: 8 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { borderColor: colors.mint, backgroundColor: colors.mint },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.deep },
  chipTextActive: { color: colors.white, fontWeight: "800" },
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
