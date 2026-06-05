import { LinearGradient } from "expo-linear-gradient";
import { Link, useFocusEffect, useRouter } from "expo-router";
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
import { usePremiumUpsell } from "../../src/contexts/PremiumUpsellContext";
import {
  canSwipe,
  detectMutualMatch,
  fetchMatchCandidates,
  fetchMatchSavedLists,
  getDailySwipeCount,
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
import {
  FREE_DAILY_MATCH_SWIPES,
  isPremiumProfile,
  SUBSCRIPTION_NAME,
  type Listing,
} from "@loopi/shared";
import { colors, onGradient, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

type MatchView = "discover" | "saved";

export default function MatchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const userId = session?.user?.id;
  const isLoggedIn = !!userId;
  const isPremium = isPremiumProfile(profile);
  const { tryShow } = usePremiumUpsell();
  const viewerLocation = useViewerLocation(profile);

  const [view, setView] = useState<MatchView>("discover");
  const [listings, setListings] = useState<Listing[]>([]);
  const [saved, setSaved] = useState<MatchSavedLists>({ interested: [], passed: [] });
  const [loading, setLoading] = useState(true);
  const [savedLoading, setSavedLoading] = useState(false);
  const [remainingSwipes, setRemainingSwipes] = useState<number | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deckKey, setDeckKey] = useState(0);

  const refreshQuota = useCallback(async () => {
    if (isPremium) {
      setRemainingSwipes(null);
      setLimitReached(false);
      return;
    }
    const remaining = await getRemainingSwipes(false);
    setRemainingSwipes(remaining);
    setLimitReached(remaining === 0);
  }, [isPremium]);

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
    void refreshQuota();
  }, [refreshQuota]);

  useEffect(() => {
    if (isLoggedIn) {
      void loadCandidates();
      void loadSaved();
    } else {
      setLoading(false);
    }
  }, [isLoggedIn, loadCandidates, loadSaved]);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        void loadSaved();
        void refreshQuota();
      }
    }, [isLoggedIn, loadSaved, refreshQuota])
  );

  const handleSwipe = useCallback(
    async (listing: Listing, action: MatchSwipeAction) => {
      if (!userId) return;

      const allowed = await canSwipe(isPremium);
      if (!allowed) {
        setLimitReached(true);
        void tryShow("swipe_limit");
        return;
      }

      await recordMatchSwipe(userId, listing.id, action, isPremium);
      await refreshQuota();

      if (!isPremium) {
        const usedToday = await getDailySwipeCount();
        if (usedToday >= FREE_DAILY_MATCH_SWIPES) {
          setLimitReached(true);
          void tryShow("swipe_limit");
        }
      }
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
    [isPremium, loadSaved, profile?.displayName, refreshQuota, tryShow, userId]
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

  const swipeDisabled = limitReached || !isLoggedIn;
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

        {isLoggedIn && view === "discover" && !isPremium && remainingSwipes != null ? (
          <View style={styles.quotaPill}>
            <Text style={styles.quotaText}>
              {remainingSwipes}/{FREE_DAILY_MATCH_SWIPES} swipes restants aujourd&apos;hui
            </Text>
          </View>
        ) : isLoggedIn && view === "discover" && isPremium ? (
          <View style={[styles.quotaPill, styles.quotaPillPremium]}>
            <Text style={styles.quotaTextPremium}>Swipes illimités 👑</Text>
          </View>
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
      ) : limitReached ? (
        <View style={styles.limitCard}>
          <Text style={styles.limitEmoji}>⏳</Text>
          <Text style={styles.limitTitle}>Limite atteinte</Text>
          <Text style={styles.limitMessage}>
            Vous avez atteint votre limite de {FREE_DAILY_MATCH_SWIPES} swipes aujourd&apos;hui.
            Passez à {SUBSCRIPTION_NAME} pour swiper sans limite.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push("/subscription")}>
            <LinearGradient
              colors={["#FFF9EB", "#E2C56D", "#C9A227"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.premiumBtn}
            >
              <Text style={styles.premiumBtnText}>Découvrir {SUBSCRIPTION_NAME} 👑</Text>
            </LinearGradient>
          </Pressable>
          <Pressable onPress={() => setView("saved")}>
            <Text style={styles.savedLink}>Voir mes sauvegardés →</Text>
          </Pressable>
          <Text style={styles.limitHint}>Revenez demain pour 5 nouveaux swipes gratuits.</Text>
        </View>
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
  quotaPill: {
    alignSelf: "flex-start",
    marginTop: spacing.sm,
    backgroundColor: pastel.sunshine,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quotaPillPremium: {
    backgroundColor: "#FFF4C2",
  },
  quotaText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
  },
  quotaTextPremium: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: "#8B6914",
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
  primaryBtn: {
    borderRadius: radius.lg,
    overflow: "hidden",
    width: "100%",
  },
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
  limitCard: {
    flex: 1,
    marginHorizontal: spacing.md,
    marginBottom: 120,
    backgroundColor: "#FFE8EC",
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.card,
  },
  limitEmoji: { fontSize: 44, marginBottom: spacing.sm },
  limitTitle: { ...text.h2, marginBottom: spacing.sm, textAlign: "center" },
  limitMessage: {
    ...text.body,
    color: colors.deep,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  savedLink: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.coral,
    marginTop: spacing.md,
  },
  limitHint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  premiumBtn: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    alignItems: "center",
    width: "100%",
  },
  premiumBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: "#5C4A12",
    fontWeight: "700",
  },
});
