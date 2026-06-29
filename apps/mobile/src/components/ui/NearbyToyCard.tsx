import { formatListingRecommendedAge, formatPriceEur, type Listing } from "@loopi/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ListingPhotoImage } from "./ListingPhotoImage";
import { ProfileAvatar } from "./ProfileAvatar";
import { ProfileRatingBadge } from "./ProfileRatingBadge";
import { getListingVisualStyle, colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface NearbyToyCardProps {
  listing: Listing;
  onPress: () => void;
}

export function NearbyToyCard({ listing, onPress }: NearbyToyCardProps) {
  const catStyle = getListingVisualStyle(listing);
  const photoUri = listing.photos[0];
  const ownerName = listing.owner?.displayName ?? "Parent Loopi";
  const recommendedAge = formatListingRecommendedAge(listing);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: catStyle.cardBg },
        pressed && styles.cardPressed,
      ]}
      onPress={onPress}
    >
      <View style={styles.imageWrap}>
        <ListingPhotoImage
          uri={photoUri}
          style={styles.imagePhoto}
          placeholder={
            <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
              <Text style={styles.placeholderEmoji}>{catStyle.emoji}</Text>
            </View>
          }
        />
      </View>
      <Text style={styles.title} numberOfLines={2} ellipsizeMode="tail">
        {listing.title}
      </Text>
      {listing.originalValueEur != null ? (
        <Text style={styles.valueBadge} numberOfLines={1}>
          ~{formatPriceEur(listing.originalValueEur)}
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.xs,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(45, 52, 54, 0.12)",
    ...shadows.soft,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  imageWrap: {
    marginBottom: spacing.xs,
  },
  imagePhoto: {
    aspectRatio: 4 / 5,
    width: "100%",
    borderRadius: radius.md,
  },
  placeholder: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  placeholderEmoji: { fontSize: 42 },
  title: {
    ...text.h3,
    fontSize: 14,
    lineHeight: 18,
  },
  valueBadge: {
    fontFamily: text.label.fontFamily,
    fontSize: 11,
    color: colors.deep,
    backgroundColor: colors.sunshineMuted,
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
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
    fontSize: 11,
    color: colors.slate,
    marginTop: 4,
  },
});
