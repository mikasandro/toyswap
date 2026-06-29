import { formatListingRecommendedAge, formatPriceEur, type Listing } from "@loopi/shared";
import { Dimensions, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { CATEGORY_LABELS, CATEGORY_STYLES, colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export const MATCH_CARD_HEIGHT = Math.min(Dimensions.get("window").height * 0.58, 520);

interface MatchSwipeCardProps {
  listing: Listing;
  compact?: boolean;
}

export function MatchSwipeCard({ listing, compact = false }: MatchSwipeCardProps) {
  const catStyle = CATEGORY_STYLES[listing.category] ?? CATEGORY_STYLES.autre;
  const photoUri = listing.photos[0];
  const city = listing.owner?.city ?? "France";
  const locationLine =
    listing.distanceKm != null ? `${city} · ${listing.distanceKm.toFixed(1)} km` : city;
  const cardHeight = compact ? 120 : MATCH_CARD_HEIGHT;

  return (
    <View style={[styles.card, { height: cardHeight }]}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.image} resizeMode="cover" />
      ) : (
        <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
          <Text style={styles.placeholderEmoji}>{catStyle.emoji}</Text>
        </View>
      )}

      <LinearGradient
        colors={["transparent", "rgba(45, 52, 54, 0.75)"]}
        style={styles.gradient}
      />

      {listing.originalValueEur != null ? (
        <View style={styles.valueBadge}>
          <Text style={styles.valueBadgeText}>~{formatPriceEur(listing.originalValueEur)}</Text>
        </View>
      ) : null}

      <View style={[styles.infoOverlay, compact && styles.infoOverlayCompact]}>
        {!compact ? (
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>
              {catStyle.emoji} {CATEGORY_LABELS[listing.category] ?? listing.category}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.title, compact && styles.titleCompact]} numberOfLines={compact ? 1 : 2}>
          {listing.title}
        </Text>
        {!compact ? (
          <>
            <Text style={styles.description} numberOfLines={2}>
              {listing.description}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{locationLine}</Text>
              {formatListingRecommendedAge(listing) ? (
                <Text style={styles.meta}>{formatListingRecommendedAge(listing)}</Text>
              ) : null}
            </View>
            {listing.owner?.displayName ? (
              <Text style={styles.owner}>Par {listing.owner.displayName}</Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.meta}>{locationLine}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: colors.deep,
    ...shadows.card,
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    borderRadius: radius.xl,
  },
  placeholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderEmoji: { fontSize: 80 },
  gradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "55%",
  },
  valueBadge: {
    position: "absolute",
    top: 14,
    left: 14,
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    zIndex: 2,
  },
  valueBadgeText: {
    fontFamily: text.label.fontFamily,
    fontSize: 11,
    color: colors.deep,
  },
  infoOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    paddingBottom: 88,
  },
  infoOverlayCompact: {
    padding: spacing.sm,
    paddingBottom: spacing.sm,
  },
  categoryPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: spacing.sm,
  },
  categoryText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
  },
  title: {
    ...text.h2,
    color: colors.white,
    marginBottom: 4,
  },
  titleCompact: {
    fontSize: 15,
    marginBottom: 2,
  },
  description: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  meta: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.85)",
  },
  owner: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.75)",
    marginTop: 6,
  },
});
