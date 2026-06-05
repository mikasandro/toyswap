import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  formatPriceEur,
  isPremiumProfile,
  SUBSCRIPTION_INTRO_PRICE_EUR,
  SUBSCRIPTION_PRICE_EUR,
  SUBSCRIPTION_TRIAL_DAYS,
} from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import { useAuthStore } from "../../stores/authStore";

interface SubscriptionPromoCardProps {
  /** Marge horizontale (défaut : spacing.md comme sur le profil). */
  marginHorizontal?: number;
  /** Sans marge basse (conteneur Accueil gère l'espacement). */
  inset?: boolean;
}

export function SubscriptionPromoCard({
  marginHorizontal = spacing.md,
  inset = false,
}: SubscriptionPromoCardProps) {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const isSubscribed = isPremiumProfile(profile);

  return (
    <Pressable
      style={[styles.subCardWrap, inset && styles.subCardWrapInset, { marginHorizontal }]}
      onPress={() => router.push("/subscription")}
    >
      <LinearGradient
        colors={["#FFF9EB", "#F5E6B8", "#E2C56D", "#C9A227"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.subCard}
      >
        <View style={styles.subCardHeader}>
          <View style={styles.subIconBadge}>
            <LinearGradient colors={["#FFFDF5", "#F0D78C"]} style={styles.subIconGradient}>
              <Text style={styles.subIcon}>👑</Text>
            </LinearGradient>
          </View>
          <View style={styles.subCardText}>
            <Text style={styles.subTitle}>Loopi Premium</Text>
            <Text style={styles.subSubtitle}>
              {SUBSCRIPTION_TRIAL_DAYS} j gratuits · {formatPriceEur(SUBSCRIPTION_INTRO_PRICE_EUR)} puis{" "}
              {formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois
            </Text>
          </View>
        </View>
        <View style={[styles.subCtaPill, isSubscribed && styles.subCtaPillActive]}>
          <Text style={[styles.subCta, isSubscribed && styles.subCtaActive]}>
            {isSubscribed ? "Abonné ✓ · Voir l'offre" : "Découvrir l'abonnement →"}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  subCardWrap: {
    marginBottom: spacing.lg,
    borderRadius: radius.xl,
    ...shadows.premiumGold,
  },
  subCardWrapInset: {
    marginBottom: 0,
  },
  subCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.45)",
    overflow: "hidden",
  },
  subCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  subIconBadge: {
    borderRadius: radius.pill,
    padding: 2,
    backgroundColor: "rgba(255, 255, 255, 0.55)",
    ...shadows.soft,
  },
  subIconGradient: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  subIcon: { fontSize: 26 },
  subCardText: { flex: 1 },
  subTitle: {
    fontFamily: text.h3.fontFamily,
    fontSize: 17,
    fontWeight: "800",
    color: "#5C4A12",
    letterSpacing: 0.2,
  },
  subSubtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: "#7A6528",
    marginTop: 4,
    opacity: 0.92,
  },
  subCtaPill: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.35)",
  },
  subCtaPillActive: {
    backgroundColor: "rgba(255, 255, 255, 0.88)",
  },
  subCta: {
    fontFamily: text.label.fontFamily,
    color: "#8B6914",
    fontWeight: "700",
    fontSize: 14,
  },
  subCtaActive: {
    color: "#5C7A2E",
  },
});
