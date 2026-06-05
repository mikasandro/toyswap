import type { Listing } from "@loopi/shared";
import { useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { CATEGORY_STYLES, colors, pastel, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import type { MatchSavedLists } from "../../services/matchService";

interface MatchSavedPanelProps {
  saved: MatchSavedLists;
  onRestore: (listingId: string) => void;
}

function SavedRow({
  listing,
  badge,
  onOpen,
  onRestore,
}: {
  listing: Listing;
  badge: string;
  onOpen: () => void;
  onRestore: () => void;
}) {
  const catStyle = CATEGORY_STYLES[listing.category] ?? CATEGORY_STYLES.autre;
  const photoUri = listing.photos[0];

  return (
    <View style={styles.row}>
      <Pressable style={styles.rowMain} onPress={onOpen}>
        <View style={styles.thumbWrap}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <View style={[styles.thumbPlaceholder, { backgroundColor: catStyle.bg }]}>
              <Text style={styles.thumbEmoji}>{catStyle.emoji}</Text>
            </View>
          )}
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.badge}>{badge}</Text>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {listing.title}
          </Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {listing.owner?.city ?? "France"}
            {listing.distanceKm != null ? ` · ${listing.distanceKm.toFixed(1)} km` : ""}
          </Text>
        </View>
      </Pressable>
      <Pressable style={styles.restoreBtn} onPress={onRestore} hitSlop={8}>
        <Text style={styles.restoreBtnText}>↩</Text>
      </Pressable>
    </View>
  );
}

export function MatchSavedPanel({ saved, onRestore }: MatchSavedPanelProps) {
  const router = useRouter();
  const isEmpty = saved.interested.length === 0;

  if (isEmpty) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>📂</Text>
        <Text style={styles.emptyTitle}>Aucun jouet sauvegardé</Text>
        <Text style={styles.emptyHint}>
          Les jouets que vous aimez apparaîtront ici pour les revoir plus tard.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {saved.interested.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>❤️ Intéressés</Text>
          <Text style={styles.sectionSub}>Jouets que vous avez aimés</Text>
          {saved.interested.map((listing) => (
            <SavedRow
              key={listing.id}
              listing={listing}
              badge="Intéressé"
              onOpen={() => router.push(`/listing/${listing.id}`)}
              onRestore={() => onRestore(listing.id)}
            />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.md, paddingBottom: 120 },
  section: { marginBottom: spacing.lg },
  sectionTitle: { ...text.h3, marginBottom: 2 },
  sectionSub: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
    overflow: "hidden",
  },
  rowMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.sm,
    gap: spacing.sm,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  thumb: { width: "100%", height: "100%" },
  thumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbEmoji: { fontSize: 28 },
  rowBody: { flex: 1, minWidth: 0 },
  badge: {
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    color: colors.coral,
    marginBottom: 2,
  },
  rowTitle: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.deep,
  },
  rowMeta: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slate,
    marginTop: 2,
  },
  restoreBtn: {
    width: 44,
    height: "100%",
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: pastel.sky,
    paddingHorizontal: spacing.sm,
  },
  restoreBtnText: {
    fontSize: 18,
    color: colors.deep,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginBottom: 80,
  },
  emptyEmoji: { fontSize: 44, marginBottom: spacing.sm },
  emptyTitle: { ...text.h2, textAlign: "center", marginBottom: spacing.sm },
  emptyHint: { ...text.body, color: colors.slate, textAlign: "center" },
});
