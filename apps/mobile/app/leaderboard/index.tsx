import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { DecorativeConfetti } from "../../src/components/ui/DecorativeConfetti";
import { LeaderboardRow } from "../../src/components/ui/LeaderboardRow";
import { MonthlyRewardsCard } from "../../src/components/ui/MonthlyRewardsCard";
import { PointsLegendCard } from "../../src/components/ui/PointsLegendCard";
import { Podium } from "../../src/components/ui/Podium";
import { UserBadgesSection } from "../../src/components/ui/UserBadgesSection";
import {
  fetchLeaderboard,
  fetchLeaderboardForDisplay,
  subscribeToLeaderboardUpdates,
  type LeaderboardPeriod,
} from "../../src/services/leaderboardService";
import { colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { LeaderboardEntry } from "@loopi/shared";

const PERIODS: { key: LeaderboardPeriod; label: string; emoji: string }[] = [
  { key: "weekly", label: "Semaine", emoji: "📅" },
  { key: "monthly", label: "Mois", emoji: "🌙" },
  { key: "all_time", label: "Tout temps", emoji: "🏆" },
];

function parsePeriod(value: string | string[] | undefined): LeaderboardPeriod {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "weekly" || raw === "monthly" || raw === "all_time") return raw;
  return "all_time";
}

export default function LeaderboardScreen() {
  const params = useLocalSearchParams<{ period?: string }>();
  const initialPeriod = useMemo(() => parsePeriod(params.period), [params.period]);
  const [period, setPeriod] = useState<LeaderboardPeriod>(initialPeriod);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [displayPeriod, setDisplayPeriod] = useState<LeaderboardPeriod>(initialPeriod);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPeriod(initialPeriod);
  }, [initialPeriod]);

  const load = useCallback(async () => {
    try {
      if (period === "all_time") {
        setEntries(await fetchLeaderboard("all_time"));
        setDisplayPeriod("all_time");
      } else {
        const result = await fetchLeaderboardForDisplay(period);
        setEntries(result.entries);
        setDisplayPeriod(result.effectivePeriod);
      }
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    return subscribeToLeaderboardUpdates(period, () => {
      void load();
    });
  }, [period, load]);

  const rest = entries.filter((e) => e.rank > 3);
  const showingFallback = period !== displayPeriod && displayPeriod === "all_time";

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <DecorativeConfetti />
          <Text style={styles.title}>Top Loopiz 🏆</Text>
        </View>

        <View style={styles.tabs}>
          {PERIODS.map((p) => (
            <Pressable
              key={p.key}
              style={[styles.tab, period === p.key && styles.tabActive]}
              onPress={() => setPeriod(p.key)}
            >
              <Text style={styles.tabEmoji}>{p.emoji}</Text>
              <Text style={[styles.tabText, period === p.key && styles.tabTextActive]}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {showingFallback ? (
          <View style={styles.fallbackBanner}>
            <Text style={styles.fallbackText}>
              Aucun point enregistré sur cette période — affichage du classement global.
            </Text>
          </View>
        ) : null}

        <View style={styles.rewardsWrap}>
          <MonthlyRewardsCard />
        </View>

        {loading ? (
          <ActivityIndicator color={colors.coral} style={styles.loader} />
        ) : (
          <>
            {entries.length === 0 ? (
              <Text style={[text.body, styles.empty]}>
                Le podium se remplit — publie ton premier jouet pour gagner 300 pts ! 🧸
              </Text>
            ) : (
              <Podium entries={entries} />
            )}
            <UserBadgesSection />
            {entries.length > 0 ? (
              <>
                <Text style={[text.h2, styles.listTitle]}>Classement complet 🌟</Text>
                {rest.length === 0 ? (
                  <Text style={[text.body, styles.emptySmall]}>
                    Seuls les 3 premiers sont classés pour l&apos;instant.
                  </Text>
                ) : (
                  rest.map((entry) => <LeaderboardRow key={entry.userId} entry={entry} />)
                )}
              </>
            ) : null}
          </>
        )}

        <PointsLegendCard />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: 120 },
  header: {
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    overflow: "hidden",
    ...shadows.soft,
  },
  title: {
    ...text.h1,
    textAlign: "center",
    marginBottom: 4,
  },
  tabs: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
  },
  tabActive: {
    backgroundColor: colors.mint,
  },
  tabEmoji: { fontSize: 18, marginBottom: 4 },
  tabText: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: colors.deep,
    textAlign: "center",
  },
  tabTextActive: {
    color: colors.white,
    fontFamily: text.label.fontFamily,
    fontSize: 12,
  },
  fallbackBanner: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: pastel.sunshine,
    borderRadius: radius.lg,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.45)",
  },
  fallbackText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
    textAlign: "center",
  },
  rewardsWrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  listTitle: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  loader: { marginVertical: spacing.xl },
  empty: { textAlign: "center", marginVertical: spacing.xl, paddingHorizontal: spacing.lg },
  emptySmall: {
    textAlign: "center",
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    color: colors.slate,
  },
});
