import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LEADERBOARD_REWARD_TOP_COUNT } from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface TopLoopizCardProps {
  marginHorizontal?: number;
  marginBottom?: number;
  inset?: boolean;
  variant?: "default" | "carousel";
}

export function TopLoopizCard({
  marginHorizontal = 0,
  marginBottom = spacing.md,
  inset = false,
  variant = "default",
}: TopLoopizCardProps) {
  const router = useRouter();
  const isCarousel = variant === "carousel";

  return (
    <Pressable
      style={[
        styles.cardWrap,
        inset && styles.cardWrapInset,
        isCarousel && styles.cardWrapCarousel,
        { marginHorizontal: isCarousel ? 0 : marginHorizontal, marginBottom: isCarousel ? 0 : marginBottom },
      ]}
      onPress={() => router.push("/leaderboard")}
      accessibilityRole="button"
      accessibilityLabel="Voir le classement Top Loopiz"
    >
      <LinearGradient
        colors={["#F8F4FF", "#E8DEFF", "#D4C4FF", "#C9A227"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, isCarousel && styles.cardCarousel]}
      >
        <View style={styles.header}>
          <View style={styles.iconBadge}>
            <Text style={styles.icon}>🏆</Text>
          </View>
          <View style={styles.textBlock}>
            <Text style={styles.title}>Top Loopiz</Text>
            <Text style={styles.subtitle} numberOfLines={isCarousel ? 2 : undefined}>
              Les {LEADERBOARD_REWARD_TOP_COUNT} premiers gagnent Loopi Premium le mois suivant
            </Text>
          </View>
        </View>
        <View style={styles.ctaPill}>
          <Text style={styles.cta}>Voir le classement →</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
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
    borderColor: "rgba(124, 92, 255, 0.35)",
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
    borderColor: "rgba(124, 92, 255, 0.3)",
  },
  cta: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
    fontWeight: "700",
    fontSize: 14,
  },
});
