import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fetchLeaderboard, type LeaderboardPeriod } from "../../src/services/leaderboardService";
import { colors, radius, spacing } from "../../src/theme/colors";
import type { LeaderboardEntry } from "../../../../packages/shared/src/types";

const PERIODS: { key: LeaderboardPeriod; label: string }[] = [
  { key: "weekly", label: "Semaine" },
  { key: "monthly", label: "Mois" },
  { key: "all_time", label: "Tout temps" },
];

export default function LeaderboardScreen() {
  const [period, setPeriod] = useState<LeaderboardPeriod>("weekly");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await fetchLeaderboard(period));
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>🏆 TOP DES TOYSWAPPEUR</Text>
      <Text style={styles.subtitle}>Classement · points éco-responsables</Text>

      <View style={styles.tabs}>
        {PERIODS.map((p) => (
          <Pressable
            key={p.key}
            style={[styles.tab, period === p.key && styles.tabActive]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[styles.tabText, period === p.key && styles.tabTextActive]}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.legend}>
        <Text style={styles.legendItem}>📦 Dépôt = 300 pts</Text>
        <Text style={styles.legendItem}>✅ Réception = 600 pts</Text>
        <Text style={styles.legendItem}>👥 Parrainage = 1000 pts</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.coral} />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.userId}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.rank}>#{item.rank}</Text>
              <View style={styles.avatar}>
                <Text>{item.rank <= 3 ? ["🥇", "🥈", "🥉"][item.rank - 1] : "🧸"}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{item.displayName}</Text>
                <Text style={styles.points}>{item.points.toLocaleString("fr-FR")} pts</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>Le classement se remplit — publiez votre premier jouet !</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  title: { fontSize: 22, fontWeight: "900", color: colors.deep, textAlign: "center" },
  subtitle: { color: colors.slate, textAlign: "center", marginBottom: spacing.md },
  tabs: { flexDirection: "row", gap: 8, marginBottom: spacing.md },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: "center",
  },
  tabActive: { backgroundColor: colors.sunshine },
  tabText: { fontWeight: "600", color: colors.slate },
  tabTextActive: { color: colors.deep },
  legend: {
    backgroundColor: colors.eco,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
    gap: 4,
  },
  legendItem: { fontSize: 13, fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rank: { width: 36, fontWeight: "800", color: colors.coral },
  avatar: { width: 40, alignItems: "center" },
  info: { flex: 1 },
  name: { fontWeight: "700", color: colors.deep },
  points: { color: colors.slate, fontSize: 13 },
  empty: { textAlign: "center", color: colors.slate, marginTop: spacing.xl },
});
