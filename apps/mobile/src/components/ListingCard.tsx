import { formatListingRecommendedAge, formatPriceEur, type Listing } from "@loopi/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ListingPhotoImage } from "./ui/ListingPhotoImage";
import { ProfileAvatar } from "./ui/ProfileAvatar";
import { ProfileRatingBadge } from "./ui/ProfileRatingBadge";
import { getListingVisualStyle, colors, radius, shadows, spacing } from "../theme/colors";
import { text } from "../theme/typography";

interface ListingCardProps {
  listing: Listing;
  onPress: () => void;
}

export function ListingCard({ listing, onPress }: ListingCardProps) {
  const photoUri = listing.photos[0];
  const catStyle = getListingVisualStyle(listing);
  const ownerName = listing.owner?.displayName ?? "Parent Loopi";
  const recommendedAge = formatListingRecommendedAge(listing);

  return (
    <Pressable style={[styles.card, { backgroundColor: catStyle.cardBg }]} onPress={onPress}>
      <ListingPhotoImage
        uri={photoUri}
        style={styles.thumb}
        placeholder={
          <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
            <Text style={styles.thumbEmoji}>{catStyle.emoji}</Text>
          </View>
        }
      />
      <View style={styles.content}>
        <Text style={text.h3} numberOfLines={2}>
          {listing.title}
        </Text>
        {listing.originalValueEur != null ? (
          <Text style={styles.valueBadge} numberOfLines={1}>
            Valeur ~{formatPriceEur(listing.originalValueEur)}
          </Text>
        ) : null}
        <View style={styles.ownerRow}>
          <ProfileAvatar avatarUrl={listing.owner?.avatarUrl} size={26} compact />
          <View style={styles.ownerMeta}>
            <Text style={styles.ownerName} numberOfLines={1}>
              {ownerName}
            </Text>
            <ProfileRatingBadge
              ratingAverage={listing.owner?.ratingAverage}
              ratingCount={listing.owner?.ratingCount}
              compact
            />
          </View>
        </View>
        {recommendedAge ? (
          <Text style={styles.age} numberOfLines={1}>
            {recommendedAge}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "column",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  thumb: {
    aspectRatio: 4 / 5,
    width: "100%",
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  placeholder: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  thumbEmoji: { fontSize: 42 },
  content: { minWidth: 0 },
  valueBadge: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: colors.deep,
    backgroundColor: colors.sunshineMuted,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    marginTop: 4,
    overflow: "hidden",
  },
  ownerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  ownerMeta: {
    flex: 1,
    minWidth: 0,
  },
  ownerName: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: colors.deep,
  },
  age: {
    fontFamily: text.caption.fontFamily,
    color: colors.slateLight,
    marginTop: 4,
    fontSize: 12,
  },
});
