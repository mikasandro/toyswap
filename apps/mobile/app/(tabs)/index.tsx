import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HomeCategoryPicker } from "../../src/components/ui/HomeCategoryPicker";
import { HeroBanner } from "../../src/components/ui/HeroBanner";
import { NearbyToyCard } from "../../src/components/ui/NearbyToyCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { SubscriptionPromoCard } from "../../src/components/ui/SubscriptionPromoCard";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useViewerLocation } from "../../src/hooks/useViewerLocation";
import { fetchListings } from "../../src/services/listingService";
import { useAuthStore } from "../../src/stores/authStore";
import { useNotificationStore } from "../../src/stores/notificationStore";
import { HOME_BLOCK_GAP, HOME_GUTTER } from "../../src/constants/homeLayout";
import { colors, onGradient, pastel, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { Listing, ToyCategory } from "@loopi/shared";

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const profile = useAuthStore((s) => s.profile);
  const viewerLocation = useViewerLocation(profile);
  const [listings, setListings] = useState<Listing[]>([]);
  const [category, setCategory] = useState<ToyCategory | undefined>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoadError(null);
      const listingsData = await fetchListings({ category }, viewerLocation);
      const sortedListings = viewerLocation
        ? [...listingsData].sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99))
        : listingsData;
      setListings(sortedListings);
    } catch (e) {
      setListings([]);
      setLoadError(e instanceof Error ? e.message : "Impossible de charger les données.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, viewerLocation]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [category, viewerLocation]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const rows: Listing[][] = [];
  for (let i = 0; i < listings.length; i += 2) {
    rows.push(listings.slice(i, i + 2));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} />
        }
      >
        <ScreenHeader
          unreadCount={unreadCount}
          onNotificationPress={() => router.push("/notifications")}
        />

        <View style={styles.homeStack}>
          <HeroBanner inset />

          {!isSupabaseConfigured ? (
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>
                Backend non connecté · Ajoutez vos clés Supabase dans apps/mobile/.env
              </Text>
            </View>
          ) : loadError ? (
            <View style={[styles.statusPill, styles.statusPillError]}>
              <Text style={styles.statusText}>{loadError}</Text>
            </View>
          ) : Platform.OS === "web" ? (
            <View style={[styles.statusPill, styles.statusPillMint]}>
              <Text style={styles.statusText}>PWA · Installez depuis le navigateur</Text>
            </View>
          ) : null}

          <HomeCategoryPicker selected={category} onSelect={setCategory} />

          <SectionHeader
            gutter={0}
            title="Jouets près de chez vous"
            subtitle={`${listings.length} annonce${listings.length > 1 ? "s" : ""} disponible${listings.length > 1 ? "s" : ""}`}
          />

          {loading ? (
            <ActivityIndicator color={colors.sunshine} style={styles.loader} />
          ) : rows.length === 0 ? (
            <Text style={[text.body, styles.empty]}>
              {isSupabaseConfigured
                ? "Aucune annonce pour l'instant. Soyez le premier à publier !"
                : "Connectez Supabase pour afficher les annonces réelles."}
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

          <SubscriptionPromoCard marginHorizontal={0} inset />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: 120 },
  homeStack: {
    paddingHorizontal: HOME_GUTTER,
    gap: HOME_BLOCK_GAP,
  },
  statusPill: {
    alignSelf: "stretch",
    backgroundColor: pastel.sunshine,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1.5,
    borderColor: "rgba(255, 184, 0, 0.5)",
  },
  statusPillMint: {
    backgroundColor: pastel.mint,
    borderColor: "rgba(0, 201, 167, 0.45)",
  },
  statusPillError: {
    backgroundColor: pastel.blush,
    borderColor: "rgba(255, 71, 87, 0.35)",
  },
  statusText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
  },
  grid: { gap: spacing.sm },
  gridRow: { flexDirection: "row", gap: spacing.sm },
  gridCell: { flex: 1 },
  loader: { marginVertical: spacing.xl },
  empty: {
    textAlign: "center",
    marginVertical: spacing.md,
    color: onGradient.body,
  },
});
