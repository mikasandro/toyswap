import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchPendingReports } from "../../src/services/moderationService";
import { useAuthStore } from "../../src/stores/authStore";
import { colors, onGradient, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import { isStaffProfile, type ListingReport } from "@loopi/shared";

export default function AdminReportsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useAuthStore((s) => s.profile);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try {
      setReports(await fetchPendingReports());
    } catch (e) {
      setReports([]);
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Impossible de charger les signalements."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isStaffProfile(profile)) return;
    void load();
  }, [load, profile]);

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  if (!isStaffProfile(profile)) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={text.body}>Accès réservé à l&apos;équipe Loopi.</Text>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.sm }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} />
      }
    >
      <Text style={styles.title}>Signalements</Text>
      <Text style={styles.subtitle}>
        {reports.length} en attente · vous et les autres admins/modérateurs sont notifiés
      </Text>

      {loading ? (
        <ActivityIndicator color={colors.coral} style={styles.loader} />
      ) : reports.length === 0 ? (
        <Text style={styles.empty}>Aucun signalement en attente.</Text>
      ) : (
        reports.map((report) => (
          <Pressable
            key={report.id}
            style={styles.card}
            onPress={() => router.push(`/admin/reports/${report.id}`)}
          >
            <Text style={styles.cardReason}>{report.reason}</Text>
            {report.listingTitle ? (
              <Text style={styles.cardTitle} numberOfLines={2}>
                {report.listingTitle}
              </Text>
            ) : null}
            {report.details ? (
              <Text style={styles.cardDetails} numberOfLines={4}>
                {report.details}
              </Text>
            ) : null}
            <Text style={styles.cardMeta}>
              {new Date(report.createdAt).toLocaleString("fr-FR")}
            </Text>
            <Text style={styles.openHint}>Ouvrir pour traiter →</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  title: { ...text.h1, color: onGradient.title, marginBottom: spacing.xs },
  subtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: onGradient.body,
    marginBottom: spacing.lg,
  },
  loader: { marginVertical: spacing.xl },
  empty: {
    textAlign: "center",
    color: onGradient.body,
    marginVertical: spacing.xl,
    fontFamily: text.body.fontFamily,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardReason: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    fontWeight: "700",
    color: colors.coral,
    marginBottom: spacing.xs,
  },
  cardTitle: {
    ...text.h3,
    color: colors.deep,
    marginBottom: spacing.xs,
  },
  cardDetails: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: onGradient.body,
    marginBottom: spacing.sm,
  },
  cardMeta: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: onGradient.muted,
    marginBottom: spacing.md,
  },
  openHint: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.coral,
    fontWeight: "700",
    marginTop: spacing.sm,
  },
  backLink: { marginTop: spacing.md },
  backLinkText: { color: colors.coral, fontWeight: "600" },
});
