import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryCarousel } from "../../src/components/ui/CategoryCarousel";
import { ListingAlertsPanel } from "../../src/components/ui/ListingAlertsPanel";
import { NearbyToyCard } from "../../src/components/ui/NearbyToyCard";
import { SearchBar, type SearchBarHandle } from "../../src/components/ui/SearchBar";
import { SmartSearchPanel } from "../../src/components/ui/SmartSearchPanel";
import { colors, onGradient, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useViewerLocation } from "../../src/hooks/useViewerLocation";
import { fetchListings } from "../../src/services/listingService";
import { fetchSemanticSearchListings } from "../../src/services/semanticSearchService";
import { useAuthStore } from "../../src/stores/authStore";
import {
  normalizeSearchQuery,
  parseRouteFocusParam,
  parseRouteQueryParam,
} from "../../src/utils/listingSearch";
import { analyzeSearchIntent, pickBestSearchTerm, scoreListingRelevance } from "../../src/utils/smartSearch";
import type { Listing, ToyCategory } from "@loopi/shared";

const SORT_OPTIONS = [
  { key: "relevance", label: "Pertinence", requiresQuery: true },
  { key: "nearby", label: "Proximité", requiresQuery: false },
  { key: "recent", label: "Récents", requiresQuery: false },
  { key: "points", label: "Points", requiresQuery: false },
] as const;

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string | string[]; focus?: string | string[] }>();
  const profile = useAuthStore((s) => s.profile);
  const viewerLocation = useViewerLocation(profile);
  const routeQuery = parseRouteQueryParam(params.q);
  const shouldFocusSearch = parseRouteFocusParam(params.focus);
  const searchBarRef = useRef<SearchBarHandle>(null);
  const focusRequestIdRef = useRef(0);
  const [query, setQuery] = useState(routeQuery);
  const appliedRouteQueryRef = useRef(routeQuery);
  const [category, setCategory] = useState<ToyCategory | undefined>();
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number]["key"]>("nearby");
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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
    if (normalizeSearchQuery(query)) {
      setSort("relevance");
    } else {
      setSort((current) => (current === "relevance" ? "nearby" : current));
    }
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLoadError(null);
      const normalizedQuery = normalizeSearchQuery(query);
      const intent = analyzeSearchIntent(query);
      const primaryTerm = pickBestSearchTerm(query);

      if (normalizedQuery && isSupabaseConfigured) {
        try {
          let semanticResults = await fetchSemanticSearchListings(normalizedQuery, {
            category,
            viewerLocation,
          });

          if (semanticResults.length > 0) {
            if (sort === "nearby") {
              semanticResults = [...semanticResults].sort(
                (a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99)
              );
            } else if (sort === "points") {
              semanticResults = [...semanticResults].sort((a, b) => b.ageMax - a.ageMax);
            }

            setListings(semanticResults);
            return;
          }
        } catch (semanticError) {
          console.warn("[search] semantic fallback", semanticError);
        }
      }

      let data = await fetchListings(
        { query: primaryTerm || undefined, category },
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
          const relaxed = await fetchListings({ category }, viewerLocation);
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

      if (sort === "nearby" && !normalizedQuery) {
        data = [...data].sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
      } else if (sort === "nearby" && normalizedQuery) {
        data = [...data].sort((a, b) => {
          const scoreDiff =
            scoreListingRelevance(b, query, intent) - scoreListingRelevance(a, query, intent);
          if (scoreDiff !== 0) return scoreDiff;
          return (a.distanceKm ?? 99) - (b.distanceKm ?? 99);
        });
      } else if (sort === "points") {
        data = [...data].sort((a, b) => b.ageMax - a.ageMax);
      }
      setListings(data);
    } catch (e) {
      setListings([]);
      setLoadError(e instanceof Error ? e.message : "Impossible de charger les résultats.");
    } finally {
      setLoading(false);
    }
  }, [query, category, sort, viewerLocation]);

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
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Recherche</Text>
          <Text style={styles.headerSub}>Trouvez le jouet idéal près de chez vous</Text>
        </View>

        <SearchBar
          ref={searchBarRef}
          value={query}
          onChangeText={handleQueryChange}
          autoFocus={shouldFocusSearch}
          onSubmit={() => void load()}
        />

        <SmartSearchPanel
          query={query}
          onSuggestionPress={(suggestion) => {
            setQuery(suggestion);
            appliedRouteQueryRef.current = "";
          }}
          onCategoryPress={(cat) => setCategory(cat)}
        />

        <ListingAlertsPanel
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

        <View style={styles.sortRow}>
          {SORT_OPTIONS.filter(
            (option) => !option.requiresQuery || normalizeSearchQuery(query).length > 0
          ).map((option) => {
            const active = sort === option.key;
            return (
              <Pressable
                key={option.key}
                style={[styles.sortChip, active && styles.sortChipActive]}
                onPress={() => setSort(option.key)}
              >
                <Text style={[styles.sortText, active && styles.sortTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <CategoryCarousel selected={category} onSelect={setCategory} title="Filtrer par catégorie" />

        <View style={styles.resultsHeader}>
          <Text style={styles.resultsTitle}>Résultats</Text>
          <Text style={styles.count}>
            {loading ? "…" : `${listings.length} jouet${listings.length > 1 ? "s" : ""}`}
          </Text>
        </View>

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
                      semanticScore={
                        "semanticScore" in listing ? listing.semanticScore : undefined
                      }
                      onPress={() => router.push(`/listing/${listing.id}`)}
                    />
                  </View>
                ))}
                {pair.length === 1 ? <View style={styles.gridCell} /> : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: 120 },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    ...text.h1,
    color: onGradient.title,
  },
  headerSub: {
    ...text.body,
    color: onGradient.body,
    marginTop: 4,
  },
  setupBanner: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: pastel.sunshine,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.5)",
  },
  errorBanner: {
    backgroundColor: pastel.blush,
    borderColor: "rgba(255, 71, 87, 0.35)",
  },
  setupText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
    textAlign: "center",
  },
  sortRow: {
    flexDirection: "row",
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sortChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  sortChipActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  sortText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: onGradient.body,
  },
  sortTextActive: {
    color: colors.white,
    fontFamily: text.label.fontFamily,
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  resultsTitle: {
    ...text.h2,
    color: onGradient.title,
  },
  count: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: onGradient.muted,
  },
  grid: { paddingHorizontal: spacing.md },
  gridRow: { flexDirection: "row", gap: spacing.sm },
  gridCell: { flex: 1 },
  loader: { marginVertical: spacing.xl },
  emptyCard: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  emptyEmoji: { fontSize: 36, marginBottom: spacing.sm },
  emptyHint: { textAlign: "center", marginTop: spacing.sm },
});
