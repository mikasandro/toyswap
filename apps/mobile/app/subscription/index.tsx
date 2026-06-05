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
import { isStripeConfigured, startSubscriptionCheckout } from "../../src/services/stripeService";
import { useAuthStore } from "../../src/stores/authStore";
import {
  formatPriceEur,
  isPremiumProfile,
  SERVICE_FEE_FREE_EUR,
  SERVICE_FEE_PREMIUM_EUR,
  SUBSCRIPTION_INTRO_PRICE_EUR,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_TRIAL_DAYS,
} from "@loopi/shared";
import { appGradient, colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

const PREMIUM_GOLD = ["#FFF9EB", "#F5E6B8", "#E2C56D", "#C9A227"] as const;

const PREMIUM_BENEFITS = [
  "Échanges illimités",
  "Swipes illimités",
  "Mots-clés illimités (Alertes IA)",
  `Frais de service à ${formatPriceEur(SERVICE_FEE_PREMIUM_EUR)}`,
  "Priorité dans les recherches",
  "Mise en avant de tes annonces",
  "Badge Premium visible",
  "Support prioritaire",
  "Accès aux lots à prix réduit",
  `${SUBSCRIPTION_TRIAL_DAYS} jours d'essai gratuit`,
  `Premier mois à ${formatPriceEur(SUBSCRIPTION_INTRO_PRICE_EUR)}`,
];

const FREE_BENEFITS = [
  "3 échanges par mois",
  "3 swipes par jour",
  "3 alertes IA pour tout le temps",
  "Accès complet aux annonces",
  "Messagerie illimitée",
  `Frais de service à ${formatPriceEur(SERVICE_FEE_FREE_EUR)}`,
  "Accès aux lots",
  "Profil de base",
];

const WHY_PREMIUM = [
  { icon: "♾️", label: "Échanges et swipes sans limite" },
  { icon: "🔍", label: "Tes annonces remontent en priorité" },
  { icon: "💰", label: `Frais réduits (${formatPriceEur(SERVICE_FEE_PREMIUM_EUR)} vs ${formatPriceEur(SERVICE_FEE_FREE_EUR)})` },
  { icon: "🎁", label: `${SUBSCRIPTION_TRIAL_DAYS} jours d'essai · 1er mois à ${formatPriceEur(SUBSCRIPTION_INTRO_PRICE_EUR)}` },
];

function BenefitRow({ item, dark }: { item: string; dark?: boolean }) {
  return (
    <View style={styles.benefitRow}>
      <Text style={[styles.benefitCheck, dark && styles.benefitCheckDark]}>✓</Text>
      <Text style={[styles.benefitText, dark && styles.benefitTextDark]}>{item}</Text>
    </View>
  );
}

export default function SubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [subscribing, setSubscribing] = useState(false);
  const isSubscribed = isPremiumProfile(profile);

  async function handleSubscribe() {
    if (isSubscribed) return;
    if (!isStripeConfigured) {
      Alert.alert(
        "Stripe non configuré",
        "Lancez: npm run expo:env puis redémarrez Expo avec --clear"
      );
      return;
    }
    setSubscribing(true);
    try {
      await startSubscriptionCheckout();
      await refreshProfile();
      router.replace("/(tabs)/profile");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Paiement impossible";
      if (msg !== "Paiement annulé.") Alert.alert("Abonnement", msg);
    } finally {
      setSubscribing(false);
    }
  }

  return (
    <LinearGradient
      colors={[...appGradient.colors]}
      locations={[...appGradient.locations]}
      start={appGradient.start}
      end={appGradient.end}
      style={[styles.screen, { paddingTop: insets.top }]}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Pressable style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>← Retour</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.headerBear}>🧸</Text>
          <Text style={styles.headerTitle}>Nos abonnements</Text>
          <Text style={styles.headerSub}>Choisis l&apos;offre qui te convient sur Loopi</Text>
        </View>

        <View style={styles.premiumWrap}>
          <LinearGradient
            colors={[...PREMIUM_GOLD]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.premiumCard}
          >
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumBadgeText}>👑 Premium</Text>
            </View>
            <Text style={styles.premiumTitle}>Offre Premium</Text>
            <Text style={styles.premiumPrice}>{formatPriceEur(SUBSCRIPTION_PRICE_EUR)} / mois</Text>
            <View style={styles.premiumBenefits}>
              {PREMIUM_BENEFITS.map((item) => (
                <BenefitRow key={item} item={item} dark />
              ))}
            </View>
            <Pressable
              style={[styles.premiumCta, (isSubscribed || subscribing) && styles.premiumCtaDisabled]}
              onPress={() => void handleSubscribe()}
              disabled={isSubscribed || subscribing}
            >
              {subscribing ? (
                <ActivityIndicator color="#5C4A12" />
              ) : (
                <Text style={styles.premiumCtaText}>
                  {isSubscribed ? "Premium actif ✓" : "Passer Premium"}
                </Text>
              )}
            </Pressable>
          </LinearGradient>
        </View>

        <View style={styles.freeCard}>
          <Text style={styles.freeEmoji}>🐻</Text>
          <Text style={styles.freeTitle}>Offre gratuite</Text>
          <Text style={styles.freeDesc}>Parfaite pour commencer</Text>
          <View style={styles.freeBenefits}>
            {FREE_BENEFITS.map((item) => (
              <BenefitRow key={item} item={item} />
            ))}
          </View>
        </View>

        <View style={styles.whyCard}>
          <Text style={styles.whyTitle}>Pourquoi choisir Premium ?</Text>
          {WHY_PREMIUM.map((item) => (
            <View key={item.label} style={styles.whyRow}>
              <View style={styles.whyIconWrap}>
                <Text style={styles.whyIcon}>{item.icon}</Text>
              </View>
              <Text style={styles.whyLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        {isSubscribed ? (
          <Pressable style={styles.cancelLink} onPress={() => router.push("/subscription/retention")}>
            <Text style={styles.cancelLinkText}>Résilier mon abonnement</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  back: { marginBottom: spacing.sm },
  backText: { fontFamily: text.label.fontFamily, color: colors.deep, fontSize: 15 },
  header: { alignItems: "center", marginBottom: spacing.lg },
  headerBear: { fontSize: 44, marginBottom: spacing.xs },
  headerTitle: { ...text.h2, textAlign: "center", color: colors.deep },
  headerSub: {
    ...text.body,
    fontSize: 14,
    color: colors.slate,
    textAlign: "center",
    marginTop: 6,
  },
  premiumWrap: { marginBottom: spacing.md, borderRadius: radius.xl, ...shadows.premiumGold },
  premiumCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.5)",
    overflow: "hidden",
  },
  premiumBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.65)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.sm,
  },
  premiumBadgeText: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    fontWeight: "700",
    color: "#8B6914",
  },
  premiumTitle: {
    fontFamily: text.h1.fontFamily,
    fontSize: 26,
    fontWeight: "800",
    color: "#5C4A12",
  },
  premiumPrice: {
    fontFamily: text.h2.fontFamily,
    fontSize: 22,
    fontWeight: "800",
    color: "#8B6914",
    marginTop: 4,
    marginBottom: spacing.md,
  },
  premiumBenefits: { marginBottom: spacing.lg },
  premiumCta: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 16,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#C9A227",
    ...shadows.soft,
  },
  premiumCtaDisabled: { opacity: 0.7 },
  premiumCtaText: {
    fontFamily: text.label.fontFamily,
    fontSize: 17,
    fontWeight: "800",
    color: "#5C4A12",
  },
  freeCard: {
    backgroundColor: "#E8ECF0",
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  freeEmoji: { fontSize: 32, marginBottom: spacing.xs },
  freeTitle: {
    fontFamily: text.h3.fontFamily,
    fontSize: 20,
    fontWeight: "800",
    color: colors.slate,
  },
  freeDesc: {
    ...text.body,
    fontSize: 14,
    color: colors.slateLight,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  benefitRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 6 },
  benefitCheck: {
    width: 18,
    fontSize: 14,
    fontWeight: "800",
    color: colors.mint,
    lineHeight: 20,
  },
  benefitCheckDark: { color: "#6B5A1A" },
  benefitText: {
    flex: 1,
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: colors.deep,
    lineHeight: 20,
  },
  benefitTextDark: { color: "#4A3D10" },
  whyCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.soft,
  },
  whyTitle: { ...text.h3, marginBottom: spacing.md, textAlign: "center" },
  whyRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  whyIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: pastel.sunshine,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  whyIcon: { fontSize: 22 },
  whyLabel: {
    flex: 1,
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: colors.deep,
    lineHeight: 20,
  },
  cancelLink: { marginTop: spacing.lg, alignItems: "center", paddingVertical: spacing.sm },
  cancelLinkText: {
    fontFamily: text.label.fontFamily,
    color: colors.slate,
    fontSize: 14,
    textDecorationLine: "underline",
  },
});
