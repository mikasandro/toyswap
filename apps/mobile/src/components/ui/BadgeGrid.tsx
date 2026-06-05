import { StyleSheet, Text, View } from "react-native";
import type { LoopiBadge } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface BadgeGridProps {
  badges: LoopiBadge[];
  pointsTotal: number;
}

export function BadgeGrid({ badges, pointsTotal }: BadgeGridProps) {
  const unlockedCount = badges.filter((badge) => badge.unlocked).length;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes badges 🏅</Text>
        <Text style={styles.subtitle}>
          {unlockedCount}/{badges.length} débloqués · {pointsTotal} pts
        </Text>
      </View>

      <View style={styles.grid}>
        {badges.map((badge) => (
          <View
            key={badge.id}
            style={[styles.badgeCard, badge.unlocked ? styles.badgeUnlocked : styles.badgeLocked]}
          >
            <Text style={[styles.emoji, !badge.unlocked && styles.emojiLocked]}>{badge.emoji}</Text>
            <Text style={[styles.name, !badge.unlocked && styles.nameLocked]} numberOfLines={2}>
              {badge.name}
            </Text>
            <Text style={styles.threshold}>
              {badge.unlocked
                ? "Débloqué ✓"
                : badge.thresholdPoints
                  ? `${badge.thresholdPoints} pts`
                  : "—"}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  header: {
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: text.h2.fontFamily,
    fontSize: text.h2.fontSize,
    lineHeight: text.h2.lineHeight,
    color: colors.deep,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  badgeCard: {
    width: "31%",
    alignItems: "center",
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  badgeUnlocked: {
    backgroundColor: colors.sunshineMuted,
    borderColor: "rgba(255, 230, 109, 0.8)",
  },
  badgeLocked: {
    backgroundColor: "#F8F9FA",
    borderColor: "rgba(45, 52, 54, 0.08)",
    opacity: 0.72,
  },
  emoji: { fontSize: 28, marginBottom: 6 },
  emojiLocked: { opacity: 0.35 },
  name: {
    fontFamily: text.label.fontFamily,
    fontSize: 11,
    textAlign: "center",
    color: colors.deep,
    marginBottom: 4,
  },
  nameLocked: { color: colors.slate },
  threshold: {
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    color: colors.slate,
    textAlign: "center",
  },
});
