import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  REFERRAL_FIRST_DONATION_BONUS_SLOTS,
  REFERRAL_REFERRER_FREE_DAYS,
} from "@loopi/shared";
import { formatReferrerRewardLabel } from "../../services/referralService";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ReferralPromoCardProps {
  marginHorizontal?: number;
  inset?: boolean;
  variant?: "default" | "carousel";
}

export function ReferralPromoCard({
  marginHorizontal = spacing.md,
  inset = false,
  variant = "default",
}: ReferralPromoCardProps) {
  const router = useRouter();
  const isCarousel = variant === "carousel";

  return (
    <Pressable
      style={[
        styles.cardWrap,
        inset && styles.cardWrapInset,
        isCarousel && styles.cardWrapCarousel,
        { marginHorizontal: isCarousel ? 0 : marginHorizontal },
      ]}
      onPress={() => router.push("/profile/referral")}
    >
      <LinearGradient
        colors={["#F0FFF8", "#D4F5E4", "#A8E6C8", "#7DD3A8"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, isCarousel && styles.cardCarousel]}
      >
        <View style={styles.header}>
          <View style={styles.iconBadge}>
            <Text style={styles.icon}>🎁</Text>
          </View>
          <View style={styles.textBlock}>
            <Text style={styles.title}>Parrainer mon ami</Text>
            <Text style={styles.subtitle} numberOfLines={isCarousel ? 2 : undefined}>
              +{REFERRAL_FIRST_DONATION_BONUS_SLOTS} dons · {formatReferrerRewardLabel()}
            </Text>
          </View>
        </View>
        <View style={styles.ctaPill}>
          <Text style={styles.cta}>Inviter un ami →</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    marginBottom: spacing.lg,
    borderRadius: radius.xl,
    ...shadows.soft,
  },
  cardWrapInset: {
    marginBottom: 0,
  },
  cardWrapCarousel: {
    flex: 1,
    marginBottom: 0,
  },
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(125, 211, 168, 0.5)",
    overflow: "hidden",
  },
  cardCarousel: {
    flex: 1,
    padding: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255, 255, 255, 0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 26 },
  textBlock: { flex: 1 },
  title: {
    fontFamily: text.h3.fontFamily,
    fontSize: 17,
    fontWeight: "800",
    color: colors.deep,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: colors.slate,
    marginTop: 4,
  },
  ctaPill: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(125, 211, 168, 0.4)",
  },
  cta: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
    fontWeight: "700",
    fontSize: 14,
  },
});
