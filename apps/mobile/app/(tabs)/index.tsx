import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fetchListings } from "../../src/services/listingService";
import { CATEGORY_LABELS, colors, radius, spacing } from "../../src/theme/colors";
import type { Listing } from "../../../../packages/shared/src/types";

export default function CatalogueScreen() {
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchListings({ query: query || undefined });
      setListings(data);
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.logo}>TOYSWAP</Text>
        <Text style={styles.tagline}>Échange & don de jouets entre parents 🌱</Text>
        <Text style={styles.demoBadge}>Mode démo — 3 annonces exemples</Text>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Rechercher un jouet…"
        placeholderTextColor={colors.slate}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={load}
      />

      <Pressable style={styles.fab} onPress={() => router.push("/listing/create")}>
        <Text style={styles.fabText}>+ Publier gratuitement</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator color={colors.coral} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/listing/${item.id}`)}
            >
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {CATEGORY_LABELS[item.category] ?? item.category}
                </Text>
              </View>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardMeta}>
                {item.ageMin}–{item.ageMax} ans · {item.owner?.city ?? "France"}
                {item.isDonationOnly ? " · 🎁 Don" : " · 🔄 Échange"}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Aucune annonce pour l'instant. Soyez le premier à publier !
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  hero: { marginBottom: spacing.md },
  logo: { fontSize: 28, fontWeight: "900", color: colors.coral },
  tagline: { color: colors.slate, marginTop: 4 },
  demoBadge: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: colors.sunshine,
    color: colors.deep,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  search: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  fab: {
    backgroundColor: colors.mint,
    borderRadius: radius.pill,
    padding: 12,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  fabText: { fontWeight: "700", color: colors.deep },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.sunshine,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 6,
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.deep },
  cardMeta: { color: colors.slate, marginTop: 4, fontSize: 13 },
  empty: { textAlign: "center", color: colors.slate, marginTop: spacing.xl },
});
