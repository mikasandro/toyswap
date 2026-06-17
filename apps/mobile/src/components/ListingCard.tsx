import { formatListingAgeAndLocation, type Listing } from "@loopi/shared";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { CATEGORY_LABELS, getListingVisualStyle, colors, radius, shadows, spacing } from "../theme/colors";
import { text } from "../theme/typography";

interface ListingCardProps {
  listing: Listing;
  onPress: () => void;
}

export function ListingCard({ listing, onPress }: ListingCardProps) {
  const photoUri = listing.photos[0];
  const catStyle = getListingVisualStyle(listing);

  return (
    <Pressable style={[styles.card, { backgroundColor: catStyle.cardBg }]} onPress={onPress}>
      <View style={styles.thumb}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.thumbImage} />
        ) : (
          <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
            <Text style={styles.thumbEmoji}>{catStyle.emoji}</Text>
          </View>
        )}
      </View>
      <View style={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {CATEGORY_LABELS[listing.category] ?? listing.category}
          </Text>
        </View>
        <Text style={text.h3} numberOfLines={2}>
          {listing.title}
        </Text>
        <Text style={styles.cardMeta}>
          {formatListingAgeAndLocation(listing)}
          {listing.isDonationOnly ? " · Don" : " · Échange"}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  thumb: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  thumbImage: { width: "100%", height: "100%" },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbEmoji: { fontSize: 28 },
  content: { flex: 1, minWidth: 0 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.mint,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  badgeText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    color: colors.white,
  },
  cardMeta: {
    fontFamily: text.caption.fontFamily,
    color: colors.slateLight,
    marginTop: 4,
    fontSize: 12,
  },
});
