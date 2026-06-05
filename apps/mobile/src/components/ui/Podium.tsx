import type { LeaderboardEntry } from "@loopi/shared";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { fonts, text } from "../../theme/typography";

interface PodiumProps {
  entries: LeaderboardEntry[];
}

function PodiumSpot({
  entry,
  height,
  gradient,
  crown,
  place,
  onPress,
}: {
  entry: LeaderboardEntry;
  height: number;
  gradient: readonly [string, string];
  crown?: string;
  place: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Voir le profil de ${entry.displayName}`}
      style={({ pressed }) => [styles.spot, pressed && styles.spotPressed]}
    >
      {crown ? <Text style={styles.crown}>{crown}</Text> : <Text style={styles.rankBadge}>#{place}</Text>}
      <LinearGradient colors={gradient} style={styles.avatarRing}>
        <View style={styles.avatar}>
          {entry.avatarUrl ? (
            <Image
              source={{ uri: entry.avatarUrl }}
              style={styles.avatarImage}
              accessibilityLabel={`Photo de ${entry.displayName}`}
            />
          ) : (
            <Text style={styles.avatarEmoji}>👤</Text>
          )}
        </View>
      </LinearGradient>
      <Text style={text.h3} numberOfLines={1}>
        {entry.displayName}
      </Text>
      <Text style={styles.points}>{entry.points.toLocaleString("fr-FR")} pts</Text>
      <LinearGradient colors={gradient} style={[styles.pillar, { height }]}>
        <Text style={styles.pillarRank}>{place}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function Podium({ entries }: PodiumProps) {
  const router = useRouter();
  const openProfile = (userId: string) => router.push(`/profile/${userId}`);
  const sorted = [...entries].sort((a, b) => a.rank - b.rank || b.points - a.points);
  const [first, second, third] = sorted;

  if (!first && !second && !third) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.podiumRow}>
        {second ? (
          <PodiumSpot
            entry={second}
            height={72}
            gradient={["#E8ECF0", "#C0C0C0"]}
            place={2}
            onPress={() => openProfile(second.userId)}
          />
        ) : (
          <View style={styles.spacer} />
        )}
        {first ? (
          <PodiumSpot
            entry={first}
            height={96}
            gradient={["#FFF3A3", "#FFD700"]}
            crown="👑"
            place={1}
            onPress={() => openProfile(first.userId)}
          />
        ) : null}
        {third ? (
          <PodiumSpot
            entry={third}
            height={56}
            gradient={["#FFDAB9", "#CD7F32"]}
            place={3}
            onPress={() => openProfile(third.userId)}
          />
        ) : (
          <View style={styles.spacer} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.md,
    paddingTop: spacing.lg,
    ...shadows.card,
  },
  podiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: spacing.sm,
  },
  spot: { flex: 1, alignItems: "center", maxWidth: 110 },
  spotPressed: { opacity: 0.88 },
  spacer: { flex: 1, maxWidth: 110 },
  crown: { fontSize: 28, marginBottom: 4 },
  rankBadge: { fontSize: 16, marginBottom: 6 },
  avatarRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: { width: 54, height: 54, borderRadius: 27 },
  avatarEmoji: { fontSize: 28 },
  points: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: colors.coral,
    marginBottom: 8,
  },
  pillar: {
    width: "100%",
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  pillarRank: {
    fontFamily: fonts.extraBold,
    fontSize: 22,
    color: colors.white,
  },
});
