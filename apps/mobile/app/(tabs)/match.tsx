import { Link, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MatchDeck } from "../../src/components/ui/MatchDeck";
import { MatchSavedPanel } from "../../src/components/ui/MatchSavedPanel";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useViewerLocation } from "../../src/hooks/useViewerLocation";
import {
  detectMutualMatch,
  fetchMatchCandidates,
  fetchMatchSavedLists,
  getRemainingSwipes,
  notifyMatchFound,
  recordMatchSwipe,
  restoreMatchListing,
  type MatchSavedLists,
  type MatchSwipeAction,
} from "../../src/services/matchService";
import { buildMatchAlert } from "../../src/services/inAppAlertService";
import { useInAppAlertStore } from "../../src/stores/inAppAlertStore";
import { useAuthStore } from "../../src/stores/authStore";
import { usePremiumUpsell } from "../../src/contexts/PremiumUpsellContext";
import { DAILY_SWIPES_LIMIT, type Listing } from "@loopi/shared";
import { colors, onGradient, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

type MatchView = "discover" | "saved";

export default function MatchScreen() {
  const insets = useSafeAreaInsets();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const userId = session?.user?.id;
  const isLoggedIn = !!userId;
  const viewerLocation = useViewerLocation(profile);

  const [view, setView] = useState<MatchView>("discover");
  const [listings, setListings] = useState<Listing[]>([]);
  const [saved, setSaved] = useState<MatchSavedLists>({ interested: [], passed: [] });
  const [loading, setLoading] = useState(true);
  const [savedLoading, setSavedLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deckKey, setDeckKey] = useState(0);
  const [remainingSwipes, setRemainingSwipes] = useState(DAILY_SWIPES_LIMIT);
  const { tryShow } = usePremiumUpsell();

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMatchCandidates(userId, viewerLocation);
      setListings(data);
      setDeckKey((value) => value + 1);
    } finally {
      setLoading(false);
    }
  }, [userId, viewerLocation]);

  const loadSaved = useCallback(async () => {
    setSavedLoading(true);
    try {
      setSaved(await fetchMatchSavedLists(viewerLocation));
    } finally {
      setSavedLoading(false);
    }
  }, [viewerLocation]);

  useEffect(() => {
    if (isLoggedIn) {
      void loadCandidates();
      void loadSaved();
      void getRemainingSwipes().then(setRemainingSwipes);
    } else {
      setLoading(false);
    }
  }, [isLoggedIn, loadCandidates, loadSaved]);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        void loadSaved();
      }
    }, [isLoggedIn, loadSaved])
  );

  const handleSwipe = useCallback(
    async (listing: Listing, action: MatchSwipeAction) => {
      if (!userId) return;

      try {
        await recordMatchSwipe(userId, listing.id, action);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Swipe impossible";
        if (msg.includes("Limite de swipes")) {
          void tryShow("swipe_limit");
        }
        setFeedback(msg);
        setTimeout(() => setFeedback(null), 2600);
        return;
      }

      setRemainingSwipes(await getRemainingSwipes());
      void loadSaved();

      if (action === "like") {
        const mutual = await detectMutualMatch(userId, listing);
        if (mutual) {
          const payload = await buildMatchAlert({
            listingId: listing.id,
            listingTitle: listing.title,
            imageUrl: listing.photos[0],
            otherName: mutual.otherDisplayName,
          });
          useInAppAlertStore.getState().show(payload);
          void notifyMatchFound({
            targetUserId: mutual.otherUserId,
            swiperName: profile?.displayName ?? "Un Loopieur",
            listingId: listing.id,
          });
        } else {
          setFeedback(`❤️ ${listing.title} — ajouté aux intéressés !`);
          setTimeout(() => setFeedback(null), 2600);
        }
      }
    },
    [loadSaved, profile?.displayName, tryShow, userId]
  );

  const handleRestore = useCallback(
    async (listingId: string) => {
      await restoreMatchListing(listingId);
      await loadCandidates();
      await loadSaved();
      setView("discover");
      setFeedback("↩ Jouet remis dans la pile Match");
      setTimeout(() => setFeedback(null), 2200);
    },
    [loadCandidates, loadSaved]
  );

  const swipeDisabled = !isLoggedIn || remainingSwipes <= 0;
  const savedCount = saved.interested.length;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Match ❤️</Text>

        {isLoggedIn ? (
          <View style={styles.viewTabs}>
            <Pressable
              style={[styles.viewTab, view === "discover" && styles.viewTabActive]}
              onPress={() => setView("discover")}
            >
              <Text style={[styles.viewTabText, view === "discover" && styles.viewTabTextActive]}>
                Découvrir
              </Text>
            </Pressable>
            <Pressable
              style={[styles.viewTab, view === "saved" && styles.viewTabActive]}
              onPress={() => setView("saved")}
            >
              <Text style={[styles.viewTabText, view === "saved" && styles.viewTabTextActive]}>
                Sauvegardés{savedCount > 0 ? ` (${savedCount})` : ""}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {isLoggedIn ? (
          <Text style={styles.swipeQuota}>
            {remainingSwipes}/{DAILY_SWIPES_LIMIT} swipes restants aujourd&apos;hui
          </Text>
        ) : null}

      </View>

      {feedback ? (
        <View style={styles.feedback}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      {!isSupabaseConfigured ? (
        <View style={styles.centerCard}>
          <Text style={styles.centerEmoji}>🔌</Text>
          <Text style={text.h2}>Backend non connecté</Text>
          <Text style={[text.body, styles.centerHint]}>
            Connectez Supabase pour découvrir les jouets des autres Loopieurs.
          </Text>
        </View>
      ) : !isLoggedIn ? (
        <View style={styles.centerCard}>
          <Text style={styles.centerEmoji}>❤️</Text>
          <Text style={text.h2}>Connectez-vous pour matcher</Text>
          <Text style={[text.body, styles.centerHint]}>
            Swipez les jouets près de chez vous et trouvez votre prochain échange.
          </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable style={styles.loginBtn}>
              <Text style={styles.loginBtnText}>Se connecter</Text>
            </Pressable>
          </Link>
        </View>
      ) : view === "saved" ? (
        savedLoading ? (
          <ActivityIndicator color={colors.coral} style={styles.loader} />
        ) : (
          <MatchSavedPanel saved={saved} onRestore={(id) => void handleRestore(id)} />
        )
      ) : loading ? (
        <ActivityIndicator color={colors.coral} style={styles.loader} />
      ) : (
        <MatchDeck
          key={deckKey}
          listings={listings}
          disabled={swipeDisabled}
          onSwipe={handleSwipe}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { ...text.h1, color: onGradient.title },
  viewTabs: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  viewTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  viewTabActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  viewTabText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.slate,
  },
  viewTabTextActive: {
    color: colors.white,
  },
  swipeQuota: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: onGradient.muted,
    marginTop: spacing.xs,
  },
  feedback: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: pastel.mint,
    borderRadius: radius.lg,
    padding: spacing.sm,
  },
  feedbackText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.deep,
    textAlign: "center",
  },
  loader: { marginTop: spacing.xxl },
  centerCard: {
    flex: 1,
    marginHorizontal: spacing.md,
    marginBottom: 120,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  centerEmoji: { fontSize: 48, marginBottom: spacing.sm },
  centerHint: { textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.lg },
  loginBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    width: "100%",
    alignItems: "center",
  },
  loginBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    color: colors.white,
  },
});
