import { useCallback, useEffect, useState } from "react";
import { Link, useRouter, useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BadgeGrid } from "../../src/components/ui/BadgeGrid";
import { ExchangeQuotaCard } from "../../src/components/ui/ExchangeQuotaCard";
import { LogoutConfirmModal } from "../../src/components/ui/LogoutConfirmModal";
import { ProfileAvatar } from "../../src/components/ui/ProfileAvatar";
import { SubscriptionPromoCard } from "../../src/components/ui/SubscriptionPromoCard";
import { useProfileAvatarPicker } from "../../src/hooks/useProfileAvatarPicker";
import {
  fetchUserBadges,
  getBadgesForPoints,
  getTopBadgeEmoji,
  syncMyBadges,
} from "../../src/services/badgeService";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { syncProfileQuota } from "../../src/services/profileService";
import { useAuthStore } from "../../src/stores/authStore";
import type { LoopiBadge } from "@loopi/shared";
import {
  isAccountSuspended,
  isPremiumProfile,
  isStaffProfile,
  MAX_FAILED_SHIPMENTS,
  SUSPENSION_DAYS,
} from "@loopi/shared";
import { colors, onGradient, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const logout = useAuthStore((s) => s.logout);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const isLoggedIn = !!session?.user;
  const userId = session?.user?.id;
  const pointsTotal = profile?.pointsTotal ?? 0;
  const headerTitle = isLoggedIn
    ? (profile?.displayName ?? "Parent Loopi")
    : "Mon profil";

  const [badges, setBadges] = useState<LoopiBadge[]>(() => getBadgesForPoints(pointsTotal));
  const [badgesLoading, setBadgesLoading] = useState(false);
  const [badgesError, setBadgesError] = useState<string | null>(null);

  const topBadgeEmoji = getTopBadgeEmoji(badges);

  const refreshBadges = useCallback(async () => {
    if (!userId) {
      setBadges([]);
      setBadgesError(null);
      return;
    }

    setBadgesLoading(true);
    try {
      setBadgesError(null);
      await syncProfileQuota();
      await refreshProfile().catch(() => {});
      await syncMyBadges();
      const latestPoints = useAuthStore.getState().profile?.pointsTotal ?? pointsTotal;
      const nextBadges = await fetchUserBadges(userId, latestPoints);
      setBadges(nextBadges);
    } catch (error) {
      setBadges(getBadgesForPoints(useAuthStore.getState().profile?.pointsTotal ?? pointsTotal));
      setBadgesError(error instanceof Error ? error.message : "Impossible de charger les badges.");
    } finally {
      setBadgesLoading(false);
    }
  }, [pointsTotal, refreshProfile, userId]);

  useEffect(() => {
    void refreshBadges();
  }, [refreshBadges]);

  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
      void refreshBadges();
    }, [refreshProfile, refreshBadges])
  );

  const isStaff = isStaffProfile(profile);

  const isSubscribed = isPremiumProfile(profile);
  const isSuspended = isAccountSuspended(profile?.suspendedUntil);
  const failedStreak = profile?.failedShipmentsStreak ?? 0;
  const exchangesUsed = profile?.exchangesThisMonth ?? 0;

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  const {
    avatarUrl,
    uploading: avatarUploading,
    error: avatarError,
    handleAvatarPress,
  } = useProfileAvatarPicker({
    initialAvatarUrl: profile?.avatarUrl,
  });

  const confirmLogout = () => {
    setLogoutModalVisible(true);
  };

  const handleLogout = () => {
    setLogoutModalVisible(false);
    void logout();
  };

  return (
    <>
      <LogoutConfirmModal
        visible={logoutModalVisible}
        onCancel={() => setLogoutModalVisible(false)}
        onConfirm={handleLogout}
      />
      <ScrollView
      style={[styles.screen, { paddingTop: insets.top }]}
      contentContainerStyle={styles.scroll}
    >
      <View style={styles.header}>
        {isLoggedIn ? (
          <View style={styles.titleRow}>
            <ProfileAvatar avatarUrl={avatarUrl} size={44} fallbackEmoji="👤" compact />
            <Text style={styles.titleText}>{headerTitle}</Text>
          </View>
        ) : (
          <Text style={styles.title}>{headerTitle}</Text>
        )}
      </View>

      {!isSupabaseConfigured ? (
        <View style={styles.card}>
          <Text style={styles.avatar}>🧸</Text>
          <Text style={text.h2}>Backend non connecté</Text>
          <Text style={[text.body, styles.hint]}>
            Lancez npm run expo:env à la racine, puis redémarrez Expo (--clear).
          </Text>
          <Pressable style={styles.menuItem} onPress={() => router.push("/subscription")}>
            <Text style={text.label}>💎 Nos abonnements</Text>
          </Pressable>
        </View>
      ) : !isLoggedIn ? (
        <View style={styles.card}>
          <Text style={styles.avatar}>🌈</Text>
          <Text style={text.h2}>Bienvenue sur Loopi !</Text>
          <Text style={[text.body, styles.hint]}>
            Inscris-toi gratuitement pour publier et échanger des jouets.
          </Text>
          <Pressable style={styles.menuItem} onPress={() => router.push("/subscription")}>
            <Text style={text.label}>💎 Nos abonnements</Text>
          </Pressable>
          <Link href="/(auth)/register" asChild>
            <Pressable style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Créer un compte ✨</Text>
            </Pressable>
          </Link>
          <Link href="/(auth)/login" asChild>
            <Pressable style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Se connecter</Text>
            </Pressable>
          </Link>
        </View>
      ) : (
        <>
          {isSuspended ? (
            <View style={styles.suspendedBanner}>
              <Text style={styles.suspendedTitle}>⛔ Compte suspendu</Text>
              <Text style={styles.suspendedBody}>
                Échanges bloqués jusqu&apos;au{" "}
                {new Date(profile!.suspendedUntil!).toLocaleDateString("fr-FR")} ({SUSPENSION_DAYS}{" "}
                jours après 3 envois manqués).
              </Text>
            </View>
          ) : failedStreak > 0 ? (
            <View style={styles.warningBanner}>
              <Text style={styles.warningTitle}>
                ⚠️ Avertissement envoi {failedStreak}/{MAX_FAILED_SHIPMENTS}
              </Text>
              <Text style={styles.warningBody}>
                Expédiez sous 72h après validation mutuelle pour éviter une suspension.
              </Text>
            </View>
          ) : null}

          {!profile?.geolocationEnabled ? (
            <Pressable style={styles.locationBanner} onPress={() => router.push("/profile/edit")}>
              <Text style={styles.locationBannerTitle}>📍 Choisissez votre ville</Text>
              <Text style={styles.locationBannerBody}>
                Sélectionnez-la dans la liste pour voir les distances sur les annonces.
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.card}>
            <Pressable
              style={styles.profileAvatarWrap}
              onPress={handleAvatarPress}
              disabled={avatarUploading}
              accessibilityRole="button"
              accessibilityLabel="Changer la photo de profil"
            >
              <ProfileAvatar avatarUrl={avatarUrl} size={96} fallbackEmoji="👤" />
              {avatarUploading ? (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator color={colors.white} />
                </View>
              ) : (
                <View style={styles.avatarBadge}>
                  <Text style={styles.avatarBadgeText}>📷</Text>
                </View>
              )}
            </Pressable>
            <Text style={styles.avatarHint}>Appuyez sur la photo pour la changer</Text>
            {avatarError ? <Text style={styles.avatarError}>{avatarError}</Text> : null}
            <Text style={text.h2}>{profile?.displayName ?? "Parent Loopi"}</Text>
            {isStaff ? (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>🛡️ Équipe Loopi · Admin</Text>
              </View>
            ) : null}
            {profile?.city ? <Text style={text.body}>{profile.city} 📍</Text> : null}
            <View style={styles.pointsBadge}>
              <Text style={styles.pointsText}>
                {topBadgeEmoji ? `${topBadgeEmoji} ` : "⭐ "}
                {profile?.pointsTotal ?? 0} pts
              </Text>
            </View>
          </View>

          <ExchangeQuotaCard
            isPremium={isSubscribed}
            exchangesUsed={exchangesUsed}
            failedStreak={failedStreak}
            isSuspended={isSuspended}
          />

          {badgesLoading ? (
            <ActivityIndicator color={colors.coral} style={styles.badgesLoader} />
          ) : badgesError ? (
            <View style={styles.badgesError}>
              <Text style={text.body}>{badgesError}</Text>
              <Pressable onPress={() => void refreshBadges()}>
                <Text style={styles.retry}>Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <BadgeGrid badges={badges} pointsTotal={pointsTotal} />
          )}

          <SubscriptionPromoCard />

          <Pressable style={styles.menuItem} onPress={() => router.push("/subscription")}>
            <Text style={text.label}>💎 Nos abonnements</Text>
          </Pressable>

          <Link href="/notifications" asChild>
            <Pressable style={styles.menuItem}>
              <Text style={text.label}>🔔 Notifications</Text>
            </Pressable>
          </Link>

          {isStaff ? (
            <Pressable style={styles.menuItem} onPress={() => router.push("/admin/reports")}>
              <Text style={text.label}>🛡️ Signalements (admin)</Text>
            </Pressable>
          ) : null}

          <Link href="/profile/edit" asChild>
            <Pressable style={styles.menuItem}>
              <Text style={text.label}>✏️ Modifier mon profil</Text>
            </Pressable>
          </Link>

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/listings")}>
            <Text style={text.label}>📋 Mes annonces</Text>
          </Pressable>

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/referral")}>
            <Text style={text.label}>🎁 Parrainer un ami</Text>
          </Pressable>

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/history")}>
            <Text style={text.label}>📦 Historique</Text>
          </Pressable>

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/gdpr")}>
            <Text style={text.label}>🔒 RGPD</Text>
          </Pressable>

          <Pressable onPress={confirmLogout} style={[styles.menuItem, styles.logoutItem]}>
            <Text style={[text.label, styles.logout]}>🚪 Se déconnecter</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: spacing.md, paddingBottom: 120 },
  header: { marginBottom: spacing.lg },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: { ...text.h1, color: onGradient.title },
  titleText: { ...text.h1, color: onGradient.title, flexShrink: 1 },
  suspendedBanner: {
    backgroundColor: "#FFF0F0",
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.35)",
  },
  suspendedTitle: {
    fontFamily: text.label.fontFamily,
    fontWeight: "800",
    color: colors.error,
    marginBottom: 4,
  },
  suspendedBody: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.deep,
  },
  warningBanner: {
    backgroundColor: colors.sunshineMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255, 200, 0, 0.45)",
  },
  warningTitle: {
    fontFamily: text.label.fontFamily,
    fontWeight: "700",
    color: colors.deep,
    marginBottom: 4,
  },
  warningBody: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
  },
  locationBanner: {
    backgroundColor: colors.skyMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(59, 157, 255, 0.35)",
  },
  locationBannerTitle: {
    fontFamily: text.label.fontFamily,
    fontWeight: "700",
    color: colors.deep,
    marginBottom: 4,
  },
  locationBannerBody: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    marginBottom: spacing.md,
    ...shadows.card,
  },
  avatar: { fontSize: 56, marginBottom: spacing.sm },
  profileAvatarWrap: {
    position: "relative",
    marginBottom: spacing.xs,
  },
  avatarOverlay: {
    position: "absolute",
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(45, 52, 54, 0.35)",
    borderRadius: 999,
  },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.white,
  },
  avatarBadgeText: { fontSize: 14 },
  avatarHint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  avatarError: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.error,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  hint: { textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.md },
  adminBadge: {
    marginTop: spacing.sm,
    backgroundColor: colors.coralMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.35)",
  },
  adminBadgeText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    fontWeight: "700",
    color: colors.coral,
  },
  pointsBadge: {
    marginTop: spacing.sm,
    backgroundColor: colors.mintMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pointsText: { fontFamily: text.label.fontFamily, color: colors.mint, fontSize: 16 },
  badgesLoader: { marginBottom: spacing.md },
  badgesWarn: {
    textAlign: "center",
    color: colors.slate,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  badgesError: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    alignItems: "center",
    gap: spacing.sm,
  },
  retry: {
    fontFamily: text.label.fontFamily,
    color: colors.coral,
    fontWeight: "700",
  },
  planBadge: {
    marginTop: spacing.sm,
    backgroundColor: colors.blushMuted,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  planBadgeTitle: { fontFamily: text.label.fontFamily, color: colors.deep, fontWeight: "700" },
  planBadgeSub: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginTop: 4,
    textAlign: "center",
  },
  primaryBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
    width: "100%",
    marginBottom: spacing.sm,
  },
  primaryBtnText: { fontFamily: text.label.fontFamily, color: colors.white, fontSize: 16 },
  secondaryBtn: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
    width: "100%",
    borderWidth: 2,
    borderColor: colors.blush,
  },
  secondaryBtnText: { fontFamily: text.label.fontFamily, color: colors.deep },
  menuItem: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.soft,
  },
  logoutItem: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.18)",
    backgroundColor: "#FFF8F8",
  },
  logout: { color: colors.error },
});
