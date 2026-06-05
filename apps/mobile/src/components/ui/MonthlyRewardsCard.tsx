import { StyleSheet, Text, View } from "react-native";
import { MONTHLY_TOP_LOOPIZ_REWARDS } from "@loopi/shared";
import { colors, pastel, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export function MonthlyRewardsCard() {
  const reward = MONTHLY_TOP_LOOPIZ_REWARDS.find((r) => r.enabled);
  if (!reward) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{reward.title}</Text>
      <Text style={styles.body}>{reward.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: pastel.lavender,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: "rgba(124, 92, 255, 0.35)",
    gap: spacing.xs,
  },
  title: {
    ...text.subtitle,
    color: colors.deep,
    fontWeight: "700",
  },
  body: {
    ...text.body,
    color: colors.deep,
    lineHeight: 20,
  },
});
