import { useRouter } from "expo-router";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchMyExchanges } from "../../src/services/exchangeService";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { colors, onGradient, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { Exchange } from "@loopi/shared";

const STATUS_EMOJI: Record<string, string> = {
  requested: "📩",
  accepted: "🤝",
  awaiting_shipment: "📦",
  shipped: "🚚",
  received: "✅",
};

function exchangeSummary(item: Exchange, userId: string): string {
  const otherTitle =
    userId === item.initiatorId
      ? item.recipientListingTitle
      : item.initiatorListingTitle ?? item.recipientListingTitle;
  return otherTitle ?? (item.type === "don" ? "Demande de don" : "Proposition d'échange");
}

export default function ExchangesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user?.id;

  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setExchanges([]);
      return;
    }
    try {
      setExchanges(await fetchMyExchanges(userId));
    } catch {
      setExchanges([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  return (
    <ScrollView
      style={[styles.screen, { paddingTop: insets.top }]}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />
      }
    >
      <Text style={styles.title}>💬 Messages</Text>
      <Text style={styles.subtitle}>Tes échanges et conversations</Text>

      {!isSupabaseConfigured ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>🔌</Text>
          <Text style={text.h2}>Backend non connecté</Text>
          <Text style={[text.body, styles.hint]}>Configurez Supabase pour voir vos échanges.</Text>
        </View>
      ) : !userId ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>👋</Text>
          <Text style={text.h2}>Connectez-vous</Text>
          <Text style={[text.body, styles.hint]}>
            Vos conversations d&apos;échange apparaîtront ici.
          </Text>
          <Pressable style={styles.cta} onPress={() => router.push("/(auth)/login")}>
            <Text style={styles.ctaText}>Se connecter</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <ActivityIndicator color={colors.coral} style={{ marginVertical: spacing.xl }} />
      ) : exchanges.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emoji}>🔄</Text>
          <Text style={text.h2}>Pas encore de messages</Text>
          <Text style={[text.body, styles.hint]}>
            Quand tu lanceras un échange, la conversation apparaîtra ici !
          </Text>
        </View>
      ) : (
        exchanges.map((item) => (
          <Pressable
            key={item.id}
            style={styles.exchangeCard}
            onPress={() => router.push(`/exchange/${item.id}`)}
          >
            <Text style={styles.exchangeEmoji}>{STATUS_EMOJI[item.status] ?? "💬"}</Text>
            <View style={styles.exchangeBody}>
              <Text style={styles.exchangeTitle} numberOfLines={1}>
                {exchangeSummary(item, userId)}
              </Text>
              <Text style={styles.exchangeMeta}>
                {item.type === "don" ? "Don" : "Échange"} · {item.status}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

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
  exchangeEmoji: { fontSize: 28, marginRight: spacing.sm },
  exchangeBody: { flex: 1 },
  exchangeTitle: { ...text.label, fontSize: 15 },
  exchangeMeta: { ...text.caption, color: colors.slate, marginTop: 2, textTransform: "capitalize" },
  chevron: { fontSize: 22, color: colors.slateLight, marginLeft: spacing.sm },
});
