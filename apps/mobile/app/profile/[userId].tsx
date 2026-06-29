import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NearbyToyCard } from "../../src/components/ui/NearbyToyCard";
import { ProfileAvatar } from "../../src/components/ui/ProfileAvatar";
import { ProfileRatingBadge } from "../../src/components/ui/ProfileRatingBadge";
import { UserReviewsSection } from "../../src/components/ui/UserReviewsSection";
import { fetchUserPublishedListings } from "../../src/services/listingService";
import { fetchPublicProfile } from "../../src/services/profileService";
import { useAuthStore } from "../../src/stores/authStore";
import { colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { Listing, Profile } from "@loopi/shared";

export default function PublicProfileScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const myUserId = useAuthStore((s) => s.session?.user?.id);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [publicProfile, publishedListings] = await Promise.all([
        fetchPublicProfile(userId),
        fetchUserPublishedListings(userId),
      ]);
      setProfile(publicProfile);
      setListings(publishedListings);
      setError(publicProfile ? null : "Profil introuvable");
    } catch (e) {
      setProfile(null);
      setListings([]);
      setError(e instanceof Error ? e.message : "Impossible de charger le profil.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (userId && myUserId && userId === myUserId) {
      router.replace("/(tabs)/profile");
    }
  }, [myUserId, router, userId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? "Profil introuvable"}</Text>
      </View>
    );
  }

  const rows: Listing[][] = [];
  for (let i = 0; i < listings.length; i += 2) {
    rows.push(listings.slice(i, i + 2));
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerCard}>
        <ProfileAvatar avatarUrl={profile.avatarUrl} size={72} fallbackEmoji="🧑" />
        <Text style={styles.name}>{profile.displayName}</Text>
        <ProfileRatingBadge
          ratingAverage={profile.ratingAverage}
          ratingCount={profile.ratingCount}
        />
        {profile.city ? <Text style={styles.city}>📍 {profile.city}</Text> : null}
        <Text style={styles.points}>
          {profile.pointsTotal.toLocaleString("fr-FR")} points éco-responsables
        </Text>
      </View>

      <Text style={styles.sectionTitle}>
        Annonces ({listings.length})
      </Text>

      {rows.length === 0 ? (
        <Text style={[text.body, styles.empty]}>
          Ce Loopieur n&apos;a pas d&apos;annonce publiée pour le moment.
        </Text>
      ) : (
        <View style={styles.grid}>
          {rows.map((pair, rowIndex) => (
            <View key={rowIndex} style={styles.gridRow}>
              {pair.map((listing) => (
                <View key={listing.id} style={styles.gridCell}>
                  <NearbyToyCard
                    listing={listing}
                    onPress={() => router.push(`/listing/${listing.id}`)}
                  />
                </View>
              ))}
              {pair.length === 1 ? <View style={styles.gridCell} /> : null}
            </View>
          ))}
        </View>
      )}

      <UserReviewsSection
        userId={userId!}
        ratingAverage={profile.ratingAverage}
        ratingCount={profile.ratingCount}
        canReport={!!myUserId && userId !== myUserId}
      />

      {myUserId && userId !== myUserId ? (
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Retour</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  headerCard: {
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  name: { ...text.h1, marginTop: spacing.md, textAlign: "center" },
  city: { ...text.body, color: colors.slate, marginTop: 4 },
  points: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.mint,
    marginTop: spacing.sm,
  },
  sectionTitle: { ...text.h2, marginBottom: spacing.md },
  grid: { gap: spacing.sm },
  gridRow: { flexDirection: "row", gap: spacing.sm },
  gridCell: { flex: 1 },
  empty: { textAlign: "center", color: colors.slate, marginVertical: spacing.lg },
  error: { color: colors.error, textAlign: "center" },
  backBtn: {
    marginTop: spacing.lg,
    alignItems: "center",
    padding: spacing.md,
  },
  backBtnText: { color: colors.coral, fontWeight: "700" },
});
