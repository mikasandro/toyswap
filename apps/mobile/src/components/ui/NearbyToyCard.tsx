import { formatListingRecommendedAge, LISTING_DISPLAY_POINTS, type Listing } from "@loopi/shared";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { getListingVisualStyle, colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface NearbyToyCardProps {
  listing: Listing;
  onPress: () => void;
}

export function NearbyToyCard({ listing, onPress }: NearbyToyCardProps) {
  const catStyle = getListingVisualStyle(listing);
  const photoUri = listing.photos[0];
  const city = listing.owner?.city ?? "France";
  const locationLine =
    listing.distanceKm != null ? `${city} · ${listing.distanceKm.toFixed(1)} km` : city;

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
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.image} />
        ) : (
          <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
            <Text style={styles.placeholderEmoji}>{catStyle.emoji}</Text>
          </View>
        )}
        {listing.isDonationOnly ? (
          <View style={styles.donationBadge}>
            <Text style={styles.donationText}>Don</Text>
          </View>
        ) : null}
      </View>
      <Text style={text.h3} numberOfLines={2} ellipsizeMode="tail">
        {listing.title}
      </Text>
      <Text style={styles.location} numberOfLines={1}>
        {locationLine}
      </Text>
      <View style={styles.footer}>
        {formatListingRecommendedAge(listing) ? (
          <Text style={styles.age}>{formatListingRecommendedAge(listing)}</Text>
        ) : (
          <View />
        )}
        <View style={styles.pointsPill}>
          <Text style={styles.points}>{LISTING_DISPLAY_POINTS} pts</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    padding: spacing.sm,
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
    aspectRatio: 1,
    borderRadius: radius.md,
    overflow: "hidden",
    marginBottom: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  image: { width: "100%", height: "100%" },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderEmoji: { fontSize: 42 },
  donationBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.sunshine,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: "rgba(45, 52, 54, 0.12)",
  },
  donationText: {
    fontFamily: text.label.fontFamily,
    fontSize: 10,
    color: colors.deep,
  },
  location: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slateLight,
    marginTop: 4,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  age: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slate,
  },
  pointsPill: {
    backgroundColor: colors.mint,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  points: {
    fontFamily: text.label.fontFamily,
    fontSize: 11,
    color: colors.white,
  },
});
