import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ListingPhotoImage } from "../../src/components/ui/ListingPhotoImage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchMyExchanges } from "../../src/services/exchangeService";
import { fetchPendingReviews } from "../../src/services/reviewService";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { colors, onGradient, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import { exchangeStatusLabel, type Exchange } from "@loopi/shared";

function exchangeSummary(item: Exchange, userId: string): string {
  const otherTitle =
    userId === item.initiatorId
      ? item.recipientListingTitle
      : item.initiatorListingTitle ?? item.recipientListingTitle;
  return otherTitle ?? "Demande de don";
}

function exchangePreviewPhoto(item: Exchange, userId: string): string | undefined {
  if (item.type === "don") {
    return item.initiatorListingPhotoUrl ?? item.recipientListingPhotoUrl;
  }
  return userId === item.initiatorId
    ? item.recipientListingPhotoUrl ?? item.initiatorListingPhotoUrl
    : item.initiatorListingPhotoUrl ?? item.recipientListingPhotoUrl;
}

export default function ExchangesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user?.id;

  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [pendingReviewIds, setPendingReviewIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setExchanges([]);
      setLoadError(null);
      return;
    }
    try {
      setLoadError(null);
      const [items, pending] = await Promise.all([
        fetchMyExchanges(userId),
        fetchPendingReviews(userId),
      ]);
      setExchanges(items);
      setPendingReviewIds(new Set(pending.map((p) => p.exchangeId)));
    } catch (e) {
      setExchanges([]);
      setLoadError(e instanceof Error ? e.message : "Impossible de charger les messages.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <ScrollView
      style={[styles.screen, { paddingTop: insets.top }]}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />
      }
    >
      <Text style={styles.title}>💬 Mes demandes</Text>
      <Text style={styles.subtitle}>Mes demandes de dons</Text>

      {!isSupabaseConfigured ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>🔌</Text>
          <Text style={text.h2}>Backend non connecté</Text>
          <Text style={[text.body, styles.hint]}>Configurez Supabase pour voir vos demandes.</Text>
        </View>
      ) : !userId ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>👋</Text>
          <Text style={text.h2}>Connectez-vous</Text>
          <Text style={[text.body, styles.hint]}>
            Vos conversations de don apparaîtront ici.
          </Text>
          <Pressable style={styles.cta} onPress={() => router.push("/(auth)/login")}>
            <Text style={styles.ctaText}>Se connecter</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <ActivityIndicator color={colors.coral} style={{ marginVertical: spacing.xl }} />
      ) : loadError ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>⚠️</Text>
          <Text style={text.h2}>Erreur de chargement</Text>
          <Text style={[text.body, styles.hint]}>{loadError}</Text>
        </View>
      ) : exchanges.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>🔄</Text>
          <Text style={text.h2}>Pas encore de messages</Text>
          <Text style={[text.body, styles.hint]}>
            Quand tu lanceras une demande de don, la conversation apparaîtra ici !
          </Text>
        </View>
      ) : (
        exchanges.map((item) => {
          const photoUrl = exchangePreviewPhoto(item, userId);
          const statusLabel = exchangeStatusLabel(item.status);

          return (
            <Pressable
              key={item.id}
              style={styles.exchangeCard}
              onPress={() => router.push(`/exchange/${item.id}`)}
            >
              {photoUrl ? (
                <ListingPhotoImage
                  uri={photoUrl}
                  style={styles.exchangeThumb}
                  backgroundColor="#F0F2F5"
                />
              ) : (
                <View style={styles.exchangeThumbPlaceholder}>
                  <Text style={styles.exchangeThumbPlaceholderText}>🧸</Text>
                </View>
              )}
              <View style={styles.exchangeBody}>
                <Text style={styles.exchangeTitle} numberOfLines={1}>
                  {exchangeSummary(item, userId)}
                </Text>
                <Text style={styles.exchangeMeta}>
                  Don · {statusLabel}
                  {pendingReviewIds.has(item.id) ? " · ⭐ Noter" : ""}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const THUMB_SIZE = 52;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  title: { ...text.h1, marginBottom: 4, color: onGradient.title },
  subtitle: { ...text.body, color: onGradient.body, marginBottom: spacing.md },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    marginVertical: spacing.lg,
    ...shadows.card,
  },
  emoji: { fontSize: 48, marginBottom: spacing.sm },
  hint: { textAlign: "center", marginTop: spacing.sm },
  cta: {
    marginTop: spacing.md,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  ctaText: { color: colors.white, fontFamily: text.label.fontFamily },
  exchangeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.soft,
  },
  exchangeThumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    marginRight: spacing.sm,
  },
  exchangeThumbPlaceholder: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.md,
    marginRight: spacing.sm,
    backgroundColor: "#F0F2F5",
    alignItems: "center",
    justifyContent: "center",
  },
  exchangeThumbPlaceholderText: { fontSize: 24 },
  exchangeBody: { flex: 1 },
  exchangeTitle: { ...text.label, fontSize: 15 },
  exchangeMeta: { ...text.caption, color: colors.slate, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.slateLight, marginLeft: spacing.sm },
});
