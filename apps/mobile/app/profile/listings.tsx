import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { deleteMyListing, fetchMyListings } from "../../src/services/listingService";
import { useAuthStore } from "../../src/stores/authStore";
import {
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  colors,
  radius,
  shadows,
  spacing,
} from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import { formatListingAgeAndLocation, type Listing } from "@loopi/shared";

function MyListingCard({
  listing,
  deleting,
  onPress,
  onEdit,
  onDelete,
}: {
  listing: Listing;
  deleting: boolean;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const photoUri = listing.photos[0];
  const catStyle = CATEGORY_STYLES[listing.category] ?? CATEGORY_STYLES.autre;

  return (
    <View style={styles.card}>
      <Pressable style={styles.cardBody} onPress={onPress}>
        <View style={styles.thumb}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.thumbImage} />
          ) : (
            <View style={[styles.placeholder, { backgroundColor: catStyle.bg }]}>
              <Text style={styles.thumbEmoji}>{catStyle.emoji}</Text>
            </View>
          )}
        </View>
        <View style={styles.cardText}>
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

      <View style={styles.cardActions}>
        <Pressable
          style={styles.editCircle}
          onPress={onEdit}
          accessibilityLabel="Modifier l'annonce"
          hitSlop={6}
        >
          <Text style={styles.editIcon}>✏️</Text>
        </Pressable>
        <Pressable
          style={[styles.deleteCircle, deleting && styles.deleteCircleDisabled]}
          onPress={onDelete}
          disabled={deleting}
          accessibilityLabel="Supprimer l'annonce"
          hitSlop={6}
        >
          <Text style={styles.deleteIcon}>{deleting ? "…" : "🗑"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function MyListingsScreen() {
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const userId = session?.user?.id;

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadListings = useCallback(async () => {
    if (!userId) {
      setListings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyListings(userId);
      setListings(
        data.map((listing) => ({
          ...listing,
          owner: {
            displayName: profile?.displayName ?? "Moi",
            city: profile?.city ?? undefined,
          },
        }))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger vos annonces.");
    } finally {
      setLoading(false);
    }
  }, [profile?.city, profile?.displayName, userId]);

  useFocusEffect(
    useCallback(() => {
      void loadListings();
    }, [loadListings])
  );

  function confirmDelete(listing: Listing) {
    if (!userId || deletingId) return;

    Alert.alert(
      "Supprimer l'annonce",
      `« ${listing.title} » sera retirée du catalogue.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => void handleDelete(listing.id),
        },
      ]
    );
  }

  async function handleDelete(listingId: string) {
    if (!userId) return;

    setDeletingId(listingId);
    try {
      await deleteMyListing(listingId, userId);
      setListings((current) => current.filter((item) => item.id !== listingId));
    } catch (e) {
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Impossible de supprimer cette annonce."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable style={styles.publishBtn} onPress={() => router.push("/listing/create")}>
        <Text style={styles.publishBtnText}>+ Publier un jouet</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator color={colors.coral} size="large" style={styles.loader} />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={text.body}>{error}</Text>
          <Pressable onPress={() => void loadListings()}>
            <Text style={styles.retry}>Réessayer</Text>
          </Pressable>
        </View>
      ) : listings.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🧸</Text>
          <Text style={text.h3}>Aucune annonce publiée</Text>
          <Text style={[text.body, styles.emptyHint]}>
            Publiez un jouet pour le proposer à d&apos;autres parents.
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.count}>
            {listings.length} annonce{listings.length > 1 ? "s publiées" : " publiée"}
          </Text>
          {listings.map((listing) => (
            <MyListingCard
              key={listing.id}
              listing={listing}
              deleting={deletingId === listing.id}
              onPress={() => router.push(`/listing/${listing.id}`)}
              onEdit={() =>
                router.push({ pathname: "/listing/create", params: { editId: listing.id } })
              }
              onDelete={() => confirmDelete(listing)}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

const DELETE_CIRCLE = 44;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  publishBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  publishBtnText: {
    fontFamily: text.label.fontFamily,
    color: colors.white,
    fontWeight: "800",
    fontSize: 16,
  },
  loader: { marginTop: spacing.xl },
  count: {
    fontFamily: text.caption.fontFamily,
    color: colors.slate,
    marginBottom: spacing.sm,
  },
  empty: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    marginTop: spacing.md,
  },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.sm },
  emptyHint: { textAlign: "center", marginTop: spacing.sm, color: colors.slate },
  retry: {
    fontFamily: text.label.fontFamily,
    color: colors.coral,
    fontWeight: "700",
    marginTop: spacing.sm,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  cardBody: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.md,
    minWidth: 0,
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
  cardText: { flex: 1, minWidth: 0 },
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
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  editCircle: {
    width: DELETE_CIRCLE,
    height: DELETE_CIRCLE,
    borderRadius: DELETE_CIRCLE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F0F7FF",
    borderWidth: 1.5,
    borderColor: "rgba(52, 152, 219, 0.45)",
  },
  editIcon: { fontSize: 18, lineHeight: 20 },
  deleteCircle: {
    width: DELETE_CIRCLE,
    height: DELETE_CIRCLE,
    borderRadius: DELETE_CIRCLE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0F0",
    borderWidth: 1.5,
    borderColor: "rgba(255, 71, 87, 0.45)",
  },
  deleteCircleDisabled: { opacity: 0.45 },
  deleteIcon: {
    fontSize: 20,
    lineHeight: 22,
  },
});
