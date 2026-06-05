import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  applyRetentionOffer,
  cancelSubscription,
} from "../../src/services/stripeService";
import { useAuthStore } from "../../src/stores/authStore";
import {
  formatPriceEur,
  isPremiumProfile,
  SUBSCRIPTION_CANCELLATION_REASONS,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_RETENTION_PRICE_EUR,
  type SubscriptionCancellationReasonId,
} from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function SubscriptionRetentionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [reason, setReason] = useState<SubscriptionCancellationReasonId | null>(null);
  const [loading, setLoading] = useState<"retain" | "cancel" | null>(null);

  const isSubscribed = isPremiumProfile(profile);
  const retentionUsed = profile?.retentionOfferUsed ?? false;

  async function handleRetain() {
    if (!reason) {
      Alert.alert("Enquête", "Sélectionnez un motif avant de continuer.");
      return;
    }
    setLoading("retain");
    try {
      await applyRetentionOffer(reason);
      await refreshProfile();
      Alert.alert(
        "Offre activée",
        `Votre prochain mois ${SUBSCRIPTION_NAME} sera à ${formatPriceEur(SUBSCRIPTION_RETENTION_PRICE_EUR)}.`,
        [{ text: "OK", onPress: () => router.replace("/(tabs)/profile") }]
      );
    } catch (e) {
      Alert.alert("Erreur", e instanceof Error ? e.message : "Impossible d'activer l'offre.");
    } finally {
      setLoading(null);
    }
  }

  async function handleCancel() {
    if (!reason) {
      Alert.alert("Enquête", "Sélectionnez un motif avant de continuer.");
      return;
    }
    setLoading("cancel");
    try {
      await cancelSubscription(reason);
      await refreshProfile();
      router.replace("/subscription/cancel");
    } catch (e) {
      Alert.alert("Erreur", e instanceof Error ? e.message : "Résiliation impossible.");
    } finally {
      setLoading(null);
    }
  }

  if (!isSubscribed) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={text.h3}>Aucun abonnement actif</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { paddingTop: insets.top }]}
      contentContainerStyle={styles.scroll}
    >
      <Pressable style={styles.back} onPress={() => router.back()}>
        <Text style={styles.backText}>← Retour</Text>
      </Pressable>

      <Text style={styles.title}>Pourquoi veux-tu résilier ?</Text>
      <Text style={styles.subtitle}>Votre avis nous aide à améliorer Loopi.</Text>

      <View style={styles.reasons}>
        {SUBSCRIPTION_CANCELLATION_REASONS.map((item) => {
          const selected = reason === item.id;
          return (
            <Pressable
              key={item.id}
              style={[styles.reasonChip, selected && styles.reasonChipSelected]}
              onPress={() => setReason(item.id)}
            >
              <Text style={[styles.reasonText, selected && styles.reasonTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!retentionUsed ? (
        <LinearGradient
          colors={["#FFF9EB", "#F5E6B8", "#E2C56D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.offerCard}
        >
          <Text style={styles.offerEmoji}>🎁</Text>
          <Text style={styles.offerTitle}>Offre exclusive avant de partir</Text>
          <Text style={styles.offerPrice}>
            1 mois à {formatPriceEur(SUBSCRIPTION_RETENTION_PRICE_EUR)}
          </Text>
          <Text style={styles.offerCompare}>
            au lieu de {formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois
          </Text>
          <Pressable
            style={[styles.retainBtn, loading === "retain" && styles.btnDisabled]}
            onPress={() => void handleRetain()}
            disabled={loading !== null}
          >
            {loading === "retain" ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.retainBtnText}>Profiter de l&apos;offre</Text>
            )}
          </Pressable>
        </LinearGradient>
      ) : null}

      <Pressable
        style={[styles.cancelBtn, loading === "cancel" && styles.btnDisabled]}
        onPress={() => void handleCancel()}
        disabled={loading !== null}
      >
        {loading === "cancel" ? (
          <ActivityIndicator color={colors.error} />
        ) : (
          <Text style={styles.cancelBtnText}>Résilier quand même</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  back: { marginBottom: spacing.md },
  backText: { fontFamily: text.label.fontFamily, color: colors.deep, fontSize: 15 },
  title: { ...text.h2, marginBottom: spacing.xs },
  subtitle: { ...text.body, color: colors.slate, marginBottom: spacing.lg },
  reasons: { gap: spacing.sm, marginBottom: spacing.lg },
  reasonChip: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: "transparent",
    ...shadows.soft,
  },
  reasonChipSelected: {
    borderColor: colors.coral,
    backgroundColor: "#FFF5F5",
  },
  reasonText: { ...text.label, color: colors.deep },
  reasonTextSelected: { color: colors.coral },
  offerCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    marginBottom: spacing.lg,
    ...shadows.premiumGold,
  },
  offerEmoji: { fontSize: 36, marginBottom: spacing.sm },
  offerTitle: {
    fontFamily: text.h3.fontFamily,
    fontSize: 17,
    fontWeight: "800",
    color: "#5C4A12",
    textAlign: "center",
  },
  offerPrice: {
    fontFamily: text.h1.fontFamily,
    fontSize: 28,
    fontWeight: "800",
    color: "#8B6914",
    marginTop: spacing.sm,
  },
  offerCompare: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: "#7A6528",
    marginTop: 4,
    marginBottom: spacing.md,
  },
  retainBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    minWidth: 220,
    alignItems: "center",
  },
  retainBtnText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  cancelBtnText: {
    fontFamily: text.label.fontFamily,
    color: colors.error,
    fontWeight: "700",
    fontSize: 15,
  },
  backBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backBtnText: { color: colors.white, fontWeight: "700" },
  btnDisabled: { opacity: 0.65 },
});
