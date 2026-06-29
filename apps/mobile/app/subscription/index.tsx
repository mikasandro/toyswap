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
  DAILY_SWIPES_LIMIT,
  formatPriceEur,
  FREE_DONATIONS_RECEIVED_LIMIT,
  FREE_LISTING_ALERTS_LIMIT,
  isPremiumProfile,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  SUBSCRIPTION_PRICE_EUR,
} from "@loopi/shared";
import { appGradient, colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

const PREMIUM_GOLD = ["#FFF9EB", "#F5E6B8", "#E2C56D", "#C9A227"] as const;

const PREMIUM_BENEFITS = [
  `${SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT} demandes de don par mois`,
  "Dons reçus illimités",
  "Alertes annonces illimitées",
  `${DAILY_SWIPES_LIMIT} swipes Match par jour`,
];

const FREE_BENEFITS = [
  "Publication de dons illimitée",
  `${FREE_DONATIONS_RECEIVED_LIMIT} dons reçus gratuits (+ bonus parrainage)`,
  `${DAILY_SWIPES_LIMIT} swipes Match par jour`,
  `${FREE_LISTING_ALERTS_LIMIT} alertes annonces à vie`,
];

const WHY_PREMIUM = [
  { icon: "🎁", label: `${SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT} demandes de don par mois` },
  { icon: "🔔", label: "Alertes annonces illimitées" },
  { icon: "💶", label: `${formatPriceEur(SUBSCRIPTION_PRICE_EUR)} / mois, sans engagement` },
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
          <Text style={styles.freeTitle}>Offre gratuite</Text>
          <Text style={styles.freeDesc}>
            Publiez et recevez des dons — {FREE_DONATIONS_RECEIVED_LIMIT} réceptions gratuites à vie
          </Text>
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
  freeBenefits: {
    gap: 2,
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
