import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { formatListingAgeAndLocation } from "@loopi/shared";
import { CATEGORY_LABELS, colors, radius, spacing } from "../theme/colors";
import type { SemanticMatchItem } from "../services/semanticMatchService";

interface SemanticMatchListProps {
  matches: SemanticMatchItem[];
  loading?: boolean;
  onPressMatch: (listingId: string) => void;
}

function formatScore(score: number): string {
  return `${Math.round(score * 100)} %`;
}

export function SemanticMatchList({ matches, loading, onPressMatch }: SemanticMatchListProps) {
  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.coral} />
        <Text style={styles.loadingText}>Recherche des meilleures correspondances…</Text>
      </View>
    );
  }

  if (matches.length === 0) {
    return (
      <Text style={styles.empty}>
        Aucune annonce correspondante pour le moment. Revenez plus tard ou précisez ce que vous
        souhaitez en échange.
      </Text>
    );
  }

  return (
    <View style={styles.list}>
      {matches.map((match) => {
        const photoUri = match.photos[0];
        return (
          <Pressable
            key={match.listingId}
            style={styles.card}
            onPress={() => onPressMatch(match.listingId)}
          >
            <View style={styles.thumb}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.thumbImage} />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Text style={styles.thumbEmoji}>🧸</Text>
                </View>
              )}
            </View>
            <View style={styles.content}>
              <View style={styles.scorePill}>
                <Text style={styles.scoreText}>✨ {formatScore(match.score)} compatible</Text>
              </View>
              <Text style={styles.title} numberOfLines={2}>
                {match.title}
              </Text>
              <Text style={styles.meta}>
                {CATEGORY_LABELS[match.category as keyof typeof CATEGORY_LABELS] ??
                  match.category}{" "}
                · {formatListingAgeAndLocation(match)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  loadingWrap: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  loadingText: { color: colors.slate, textAlign: "center" },
  empty: {
    color: colors.slate,
    lineHeight: 20,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  card: {
    flexDirection: "row",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  thumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.lavender,
  },
  thumbEmoji: { fontSize: 28 },
  content: { flex: 1 },
  scorePill: {
    alignSelf: "flex-start",
    backgroundColor: colors.eco,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  scoreText: { fontSize: 11, fontWeight: "700", color: colors.deep },
  title: { fontWeight: "700", fontSize: 15, color: colors.deep },
  meta: { color: colors.slate, fontSize: 12, marginTop: 4 },
});
