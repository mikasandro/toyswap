import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  HomeCategoryPicker,
  type ExchangeFilter,
  type ExpandedGroupKey,
} from "../../src/components/ui/HomeCategoryPicker";
import { HomePromoCarousel } from "../../src/components/ui/HomePromoCarousel";
import { NearbyToyCard } from "../../src/components/ui/NearbyToyCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { SearchBar, type SearchBarHandle } from "../../src/components/ui/SearchBar";
import { SectionHeader } from "../../src/components/ui/SectionHeader";
import { HOME_BLOCK_GAP, HOME_GUTTER } from "../../src/constants/homeLayout";
import { colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useViewerLocation } from "../../src/hooks/useViewerLocation";
import { fetchListings } from "../../src/services/listingService";
import { useAuthStore } from "../../src/stores/authStore";
import { useNotificationStore } from "../../src/stores/notificationStore";import {
  normalizeSearchQuery,
  parseRouteFocusParam,
  parseRouteQueryParam,
} from "../../src/utils/listingSearch";
import { analyzeSearchIntent, pickBestSearchTerm, scoreListingRelevance } from "../../src/utils/smartSearch";
import type { Listing, ListingGender, ToyCategory } from "@loopi/shared";
import { isModeCategory } from "@loopi/shared";

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string | string[]; focus?: string | string[] }>();
  const profile = useAuthStore((s) => s.profile);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const viewerLocation = useViewerLocation(profile);
  const routeQuery = parseRouteQueryParam(params.q);
  const shouldFocusSearch = parseRouteFocusParam(params.focus);
  const searchBarRef = useRef<SearchBarHandle>(null);
  const focusRequestIdRef = useRef(0);
  const [query, setQuery] = useState(routeQuery);
  const appliedRouteQueryRef = useRef(routeQuery);
  const [category, setCategory] = useState<ToyCategory | undefined>();
  const [genderFilters, setGenderFilters] = useState<ListingGender[]>([]);
  const [expandedGroup, setExpandedGroup] = useState<ExpandedGroupKey | null>(null);
  const [exchangeFilter, setExchangeFilter] = useState<ExchangeFilter>("all");
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const next = parseRouteQueryParam(params.q);
    if (next === appliedRouteQueryRef.current) return;
    appliedRouteQueryRef.current = next;
    setQuery(next);
  }, [params.q]);

  const focusSearchInput = useCallback(() => {
    const requestId = focusRequestIdRef.current + 1;
    focusRequestIdRef.current = requestId;

    const tryFocus = (attempt: number) => {
      if (focusRequestIdRef.current !== requestId) return;
      searchBarRef.current?.focus();
      if (attempt < 4) {
        setTimeout(() => tryFocus(attempt + 1), 80 + attempt * 60);
      }
    };

    tryFocus(0);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!shouldFocusSearch) return;
      const timer = setTimeout(() => focusSearchInput(), 50);
      return () => {
        clearTimeout(timer);
        focusRequestIdRef.current += 1;
      };
    }, [shouldFocusSearch, focusSearchInput])
  );

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text);
    if (normalizeSearchQuery(text) === "") {
      appliedRouteQueryRef.current = "";
    }
  }, []);

  useEffect(() => {
    if (category && !isModeCategory(category)) {
      setGenderFilters([]);
    }
  }, [category]);

  const listingSearchOptions = useCallback(() => {
    const isDonationOnly =
      exchangeFilter === "don" ? true : exchangeFilter === "swap" ? false : undefined;
    const isModeContext =
      expandedGroup === "mode" || (category !== undefined && isModeCategory(category));
    return {
      category,
      genders: isModeContext && genderFilters.length > 0 ? genderFilters : undefined,
      isDonationOnly,
    };
  }, [category, genderFilters, exchangeFilter, expandedGroup]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLoadError(null);
      const normalizedQuery = normalizeSearchQuery(query);
      const intent = analyzeSearchIntent(query);
      const primaryTerm = pickBestSearchTerm(query);

      const searchFilters = listingSearchOptions();

      let data = await fetchListings(
        { query: primaryTerm || undefined, ...searchFilters },
        viewerLocation
      );

      if (normalizedQuery && intent.searchTerms.length > 0) {
        data = data
          .map((listing) => ({
            listing,
            score: scoreListingRelevance(listing, query, intent),
          }))
          .filter(({ score }) => score > 0)
          .sort((a, b) => b.score - a.score)
          .map(({ listing }) => listing);

        if (data.length < 4) {
          const relaxed = await fetchListings(searchFilters, viewerLocation);
          const seen = new Set(data.map((l) => l.id));
          for (const listing of relaxed) {
            if (seen.has(listing.id)) continue;
            const score = scoreListingRelevance(listing, query, intent);
            if (score > 0) {
              data.push(listing);
              seen.add(listing.id);
            }
          }
          data.sort(
            (a, b) => scoreListingRelevance(b, query, intent) - scoreListingRelevance(a, query, intent)
          );
        }
      }

      if (!normalizedQuery) {
        data = [...data].sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
      }
      setListings(data);
    } catch (e) {
      setListings([]);
      setLoadError(e instanceof Error ? e.message : "Impossible de charger les résultats.");
    } finally {
      setLoading(false);
    }
  }, [query, category, genderFilters, exchangeFilter, viewerLocation, listingSearchOptions]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void load().finally(() => setRefreshing(false));
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(load, 280);
    return () => clearTimeout(timer);
  }, [load]);

  const rows: Listing[][] = [];
  for (let i = 0; i < listings.length; i += 2) {
    rows.push(listings.slice(i, i + 2));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} />
        }
      >
        <ScreenHeader
          unreadCount={unreadCount}
          onNotificationPress={() => router.push("/notifications")}
        />

        <View style={styles.searchWrap}>
          <SearchBar
            ref={searchBarRef}
            value={query}
            onChangeText={handleQueryChange}
            placeholder="Rechercher un jouet, une tenue…"
            variant="large"
            inset
            autoFocus={shouldFocusSearch}
            onSubmit={() => void load()}
          />
        </View>

        <View style={styles.homeStack}>
          <HomePromoCarousel
            userId={profile?.id}
            suggestedQuery={normalizeSearchQuery(query) || undefined}
          />

          {!isSupabaseConfigured ? (
            <View style={styles.setupBanner}>
              <Text style={styles.setupText}>
                Backend non connecté · Ajoutez vos clés Supabase dans apps/mobile/.env
              </Text>
            </View>
          ) : loadError ? (
            <View style={[styles.setupBanner, styles.errorBanner]}>
              <Text style={styles.setupText}>{loadError}</Text>
            </View>
          ) : null}

          <HomeCategoryPicker
            selected={category}
            onSelect={setCategory}
            exchangeFilter={exchangeFilter}
            onExchangeFilterChange={setExchangeFilter}
            genderFilters={genderFilters}
            onGenderFiltersChange={setGenderFilters}
            onExpandedGroupChange={setExpandedGroup}
          />

          <SectionHeader
            gutter={0}
            title={normalizeSearchQuery(query) ? "Résultats" : "Jouets près de chez vous"}
            subtitle={`${loading ? "…" : listings.length} annonce${listings.length > 1 ? "s" : ""} disponible${listings.length > 1 ? "s" : ""}`}
          />

          {loading ? (
            <ActivityIndicator color={colors.sunshine} style={styles.loader} />
          ) : rows.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🔍</Text>
              <Text style={text.h2}>Aucun résultat</Text>
              <Text style={[text.body, styles.emptyHint]}>
                {isSupabaseConfigured
                  ? normalizeSearchQuery(query)
                    ? "Essayez un autre mot-clé ou changez de catégorie."
                    : "Aucune annonce disponible pour l'instant."
                  : "Connectez Supabase pour rechercher des annonces réelles."}
              </Text>
            </View>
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
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: 120 },
  searchWrap: {
    paddingHorizontal: HOME_GUTTER,
    marginBottom: HOME_BLOCK_GAP,
  },
  homeStack: {
    paddingHorizontal: HOME_GUTTER,
    gap: HOME_BLOCK_GAP,
  },
  setupBanner: {
    alignSelf: "stretch",
    backgroundColor: pastel.sunshine,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.5)",
  },  errorBanner: {
    backgroundColor: pastel.blush,
    borderColor: "rgba(255, 71, 87, 0.35)",
  },
  setupText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
    textAlign: "center",
  },
  grid: {},
  gridRow: { flexDirection: "row", gap: spacing.sm },
  gridCell: { flex: 1 },
  loader: { marginVertical: spacing.md },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },  emptyEmoji: { fontSize: 36, marginBottom: spacing.sm },
  emptyHint: { textAlign: "center", marginTop: spacing.sm },
});
