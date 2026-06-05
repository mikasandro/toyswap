import type { LeaderboardEntry } from "@loopi/shared";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, pastel, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

const AVATAR_EMOJIS = ["👩", "👨", "🧑", "👧", "👦"];

const CARD_PASTELS: Record<number, string> = {
  1: pastel.sunshine,
  2: pastel.sky,
  3: pastel.blush,
};

interface TopSwappersRowProps {
  entries: LeaderboardEntry[];
  onSwapperPress?: (userId: string) => void;
  /** Gouttière horizontale (0 si le parent fournit déjà le padding). */
  gutter?: number;
  /** Sans marge basse externe (conteneur Accueil). */
  inset?: boolean;
}

function estimateExchanges(points: number) {
  return Math.max(1, Math.round(points / 350));
}

function SwapperCard({
  entry,
  onPress,
}: {
  entry: LeaderboardEntry;
  onPress?: () => void;
}) {
  const isFirst = entry.rank === 1;
  const exchanges = estimateExchanges(entry.points);
  const cardBg = CARD_PASTELS[entry.rank] ?? pastel.lavender;

  const content = (
    <>
      {isFirst ? (
        <Text style={styles.crown}>👑</Text>
      ) : (
        <Text style={styles.medal}>
          {entry.rank === 2 ? "🥈" : entry.rank === 3 ? "🥉" : `#${entry.rank}`}
        </Text>
      )}
      <View style={[styles.avatar, isFirst && styles.avatarFirst]}>
        <Text style={styles.avatarEmoji}>
          {AVATAR_EMOJIS[(entry.rank - 1) % AVATAR_EMOJIS.length]}
        </Text>
      </View>
      <Text style={text.h3} numberOfLines={1}>
        {entry.displayName}
      </Text>
      <Text style={styles.stat}>{exchanges} échanges</Text>
      <View style={[styles.pointsPill, isFirst && styles.pointsPillFirst]}>
        <Text style={styles.pointsText}>
          {entry.points.toLocaleString("fr-FR")} pts
        </Text>
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.card, { backgroundColor: cardBg }, isFirst && styles.cardFirst]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Voir le profil de ${entry.displayName}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: cardBg },
        isFirst && styles.cardFirst,
        pressed && styles.cardPressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

export function TopSwappersRow({
  entries,
  onSwapperPress,
  gutter = spacing.md,
  inset = false,
}: TopSwappersRowProps) {
  const topThree = entries.filter((e) => e.rank <= 3).slice(0, 3);
  if (topThree.length === 0) return null;

  const ordered = [
    topThree.find((e) => e.rank === 2),
    topThree.find((e) => e.rank === 1),
    topThree.find((e) => e.rank === 3),
  ].filter(Boolean) as LeaderboardEntry[];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.row, { paddingHorizontal: gutter }, inset && styles.rowInset]}
    >
      {ordered.map((entry) => (
        <SwapperCard
          key={entry.userId}
          entry={entry}
          onPress={onSwapperPress ? () => onSwapperPress(entry.userId) : undefined}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  rowInset: {
    paddingBottom: 0,
  },
  card: {
    width: 118,
    borderRadius: radius.lg,
    padding: spacing.sm,
    paddingTop: spacing.md,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(45, 52, 54, 0.12)",
    ...shadows.soft,
  },
  cardPressed: { opacity: 0.88 },
  cardFirst: {
    borderColor: colors.gold,
    borderWidth: 2,
    ...shadows.card,
  },
  crown: { fontSize: 18, marginBottom: 4 },
  medal: { fontSize: 16, marginBottom: 6, color: colors.slate },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: 2,
    borderColor: "rgba(45, 52, 54, 0.15)",
  },
  avatarFirst: {
    borderColor: colors.gold,
    borderWidth: 3,
  },
  avatarEmoji: { fontSize: 26 },
  stat: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slateLight,
    marginTop: 2,
    marginBottom: 6,
  },
  pointsPill: {
    backgroundColor: colors.mint,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pointsPillFirst: {
    backgroundColor: colors.gold,
  },
  pointsText: {
    fontFamily: text.label.fontFamily,
    fontSize: 11,
    color: colors.white,
  },
});
