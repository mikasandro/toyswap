import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  formatPriceEur,
  isPremiumProfile,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  SUBSCRIPTION_PRICE_EUR,
  DAILY_SWIPES_LIMIT,
} from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text, fonts } from "../../theme/typography";
import { useAuthStore } from "../../stores/authStore";
import { LoopiLogo } from "./LoopiLogo";

interface SubscriptionPromoCardProps {
  /** Marge horizontale (défaut : spacing.md comme sur le profil). */
  marginHorizontal?: number;
  /** Sans marge basse (conteneur Accueil gère l'espacement). */
  inset?: boolean;
  /** Variante compacte pour le carousel accueil. */
  variant?: "default" | "carousel";
}

export function SubscriptionPromoCard({
  marginHorizontal = spacing.md,
  inset = false,
  variant = "default",
}: SubscriptionPromoCardProps) {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const isSubscribed = isPremiumProfile(profile);
  const isCarousel = variant === "carousel";

  return (
    <Pressable
      style={[
        styles.subCardWrap,
        inset && styles.subCardWrapInset,
        isCarousel && styles.subCardWrapCarousel,
        { marginHorizontal: isCarousel ? 0 : marginHorizontal },
      ]}
      onPress={() => router.push("/subscription")}
    >
      <LinearGradient
        colors={["#FFF9EB", "#F5E6B8", "#E2C56D", "#C9A227"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.subCard, isCarousel && styles.subCardCarousel]}
      >
        <View style={styles.subCardHeader}>
          <View style={styles.subIconBadge}>
            <LinearGradient colors={["#FFFDF5", "#F0D78C"]} style={[styles.subIconGradient, isCarousel && styles.subIconGradientCarousel]}>
              <Text style={styles.subIcon}>👑</Text>
            </LinearGradient>
          </View>
          <View style={styles.subCardText}>
            <View style={styles.brandRow}>
              <LoopiLogo size={isCarousel ? 22 : 26} />
              <Text style={styles.premiumLabel}>Premium</Text>
            </View>
            <View style={styles.subLines}>
              <Text style={styles.subSubtitle}>
                {SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT} dons/mois · {formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois
              </Text>
              <Text style={styles.subSubtitle}>
                {DAILY_SWIPES_LIMIT} swipes Match par jour
              </Text>
            </View>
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
  subCardWrapCarousel: {
    flex: 1,
    marginBottom: 0,
  },
  subCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.45)",
    overflow: "hidden",
  },
  subCardCarousel: {
    flex: 1,
    padding: spacing.md,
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
  subIconGradientCarousel: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  subIcon: { fontSize: 26 },
  subCardText: { flex: 1 },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  premiumLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: colors.deep,
  },
  subLines: {
    marginTop: 4,
    gap: 2,
  },
  subSubtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: "#7A6528",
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
