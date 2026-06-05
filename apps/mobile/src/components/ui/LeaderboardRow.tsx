import type { LeaderboardEntry } from "@loopi/shared";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { fonts, text } from "../../theme/typography";
import { ProfileAvatar } from "./ProfileAvatar";

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
}

export function LeaderboardRow({ entry }: LeaderboardRowProps) {
  const router = useRouter();
  const isTop = entry.rank <= 3;

  return (
    <Pressable
      onPress={() => router.push(`/profile/${entry.userId}`)}
      accessibilityRole="button"
      accessibilityLabel={`Voir le profil de ${entry.displayName}`}
      style={({ pressed }) => [
        styles.row,
        isTop && styles.rowHighlight,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.rankWrap}>
        <Text style={[styles.rank, entry.rank <= 3 && styles.rankTop]}>#{entry.rank}</Text>
      </View>
      <View style={styles.avatarWrap}>
        <ProfileAvatar avatarUrl={entry.avatarUrl} size={40} compact />
      </View>
      <View style={styles.info}>
        <Text style={text.h3}>{entry.displayName}</Text>
        <Text style={styles.sub}>
          {entry.rank === 1 ? "Champion du mois 🏆" : "Loopieur actif ⭐"}
        </Text>
      </View>
      <View style={styles.pointsPill}>
        <Text style={styles.points}>{entry.points.toLocaleString("fr-FR")}</Text>
        <Text style={styles.ptsLabel}>pts</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
    ...shadows.soft,
  },
  rowPressed: { opacity: 0.9 },
  rowHighlight: {
    borderWidth: 1,
    borderColor: colors.mintMuted,
  },
  rankWrap: { width: 36 },
  rank: {
    fontFamily: fonts.extraBold,
    fontSize: 16,
    color: colors.slate,
  },
  rankTop: { color: colors.coral },
  avatarWrap: {
    marginRight: spacing.sm,
  },
  info: { flex: 1 },
  sub: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slateLight,
    marginTop: 2,
  },
  pointsPill: {
    alignItems: "center",
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 64,
  },
  points: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.deep,
  },
  ptsLabel: {
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    color: colors.slate,
  },
});
