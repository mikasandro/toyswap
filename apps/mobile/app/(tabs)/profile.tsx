import { useCallback, useEffect, useState } from "react";
import { Link, useRouter, useFocusEffect } from "expo-router";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExchangeQuotaCard } from "../../src/components/ui/ExchangeQuotaCard";
import { AvatarSourcePickerModal } from "../../src/components/ui/AvatarSourcePickerModal";
import { DeleteAccountConfirmModal } from "../../src/components/ui/DeleteAccountConfirmModal";
import { ListingAlertsPanel } from "../../src/components/ui/ListingAlertsPanel";
import { LogoutConfirmModal } from "../../src/components/ui/LogoutConfirmModal";
import { ProfileAvatar } from "../../src/components/ui/ProfileAvatar";
import { ProfileRatingBadge } from "../../src/components/ui/ProfileRatingBadge";
import { UserReviewsSection } from "../../src/components/ui/UserReviewsSection";
import { useDefaultAddress } from "../../src/hooks/useDefaultAddress";
import { useProfileAvatarPicker } from "../../src/hooks/useProfileAvatarPicker";
import { getBadgesForPoints, getTopBadgeEmoji } from "../../src/services/badgeService";
import { deleteMyAccount } from "../../src/services/accountService";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import {
  getPushRegistrationStatus,
  registerPushNotifications,
  type PushRegistrationStatus,
} from "../../src/services/pushService";
import { useAuthStore } from "../../src/stores/authStore";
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
  const headerTitle = "Mon profil";

  const topBadgeEmoji = getTopBadgeEmoji(getBadgesForPoints(pointsTotal));

  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
    }, [refreshProfile])
  );

  const isStaff = isStaffProfile(profile);

  const isSubscribed = isPremiumProfile(profile);
  const isSuspended = isAccountSuspended(profile?.suspendedUntil);
  const failedStreak = profile?.failedShipmentsStreak ?? 0;
  const exchangesThisMonth = profile?.exchangesThisMonth ?? 0;

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [deleteAccountModalVisible, setDeleteAccountModalVisible] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushRegistrationStatus>("unavailable");
  const [pushRegistering, setPushRegistering] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    void getPushRegistrationStatus().then(setPushStatus);
  }, [isLoggedIn]);

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) return;
      void getPushRegistrationStatus().then(setPushStatus);
    }, [isLoggedIn])
  );

  async function handleEnablePushNotifications() {
    if (!userId || pushRegistering) return;
    setPushRegistering(true);
    try {
      await registerPushNotifications(userId);
    } finally {
      setPushStatus(await getPushRegistrationStatus());
      setPushRegistering(false);
    }
  }

  const showPushBanner = isLoggedIn && pushStatus !== "granted";

  const {
    avatarUrl,
    uploading: avatarUploading,
    error: avatarError,
    handleAvatarPress,
    sourcePickerVisible,
    closeSourcePicker,
    pickFromLibraryAfterDismiss,
    pickFromCameraAfterDismiss,
    removeAvatarAfterDismiss,
    includeCamera,
    hasAvatar,
  } = useProfileAvatarPicker({
    initialAvatarUrl: profile?.avatarUrl,
  });

  const { defaultAddress } = useDefaultAddress();
  const locationLabel = defaultAddress
    ? `${defaultAddress.postalCode} ${defaultAddress.city}`
    : profile?.city
      ? `${profile.postalCode ? `${profile.postalCode} ` : ""}${profile.city}`
      : null;

  const confirmLogout = () => {
    setLogoutModalVisible(true);
  };

  const handleLogout = () => {
    setLogoutModalVisible(false);
    void logout();
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteMyAccount();
      setDeleteAccountModalVisible(false);
      await logout();
    } catch (error) {
      Alert.alert(
        "Suppression impossible",
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <>
      <LogoutConfirmModal
        visible={logoutModalVisible}
        onCancel={() => setLogoutModalVisible(false)}
        onConfirm={handleLogout}
      />
      <DeleteAccountConfirmModal
        visible={deleteAccountModalVisible}
        deleting={deletingAccount}
        onCancel={() => setDeleteAccountModalVisible(false)}
        onConfirm={() => void handleDeleteAccount()}
      />
      <AvatarSourcePickerModal
        visible={sourcePickerVisible}
        onClose={closeSourcePicker}
        onPickGallery={pickFromLibraryAfterDismiss}
        onPickCamera={pickFromCameraAfterDismiss}
        onRemoveAvatar={removeAvatarAfterDismiss}
        includeCamera={includeCamera}
        hasAvatar={hasAvatar}
      />
      <ScrollView
      style={[styles.screen, { paddingTop: insets.top }]}
      contentContainerStyle={styles.scroll}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{headerTitle}</Text>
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
        <View style={styles.stack}>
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

          {showPushBanner ? (
            <Pressable
              style={styles.pushBanner}
              onPress={() => void handleEnablePushNotifications()}
              disabled={pushRegistering || pushStatus === "unavailable"}
            >
              <Text style={styles.pushBannerTitle}>🔔 Activer les notifications</Text>
              <Text style={styles.pushBannerBody}>
                {pushStatus === "unavailable"
                  ? "Disponible sur un build natif (pas Expo Go Android)."
                  : pushStatus === "denied"
                    ? "Recevez une alerte à chaque demande d'échange ou de don."
                    : "Autorisez Loopi à vous envoyer des alertes d'échange."}
              </Text>
              {pushRegistering ? (
                <ActivityIndicator color={colors.deep} style={styles.pushBannerLoader} />
              ) : pushStatus !== "unavailable" ? (
                <Text style={styles.pushBannerCta}>Activer →</Text>
              ) : null}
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
            <Text style={styles.profileName}>{profile?.displayName ?? "Parent Loopi"}</Text>
            <ProfileRatingBadge
              ratingAverage={profile?.ratingAverage}
              ratingCount={profile?.ratingCount}
            />
            {isStaff ? (
              <View style={styles.adminBadge}>
                <Text style={styles.adminBadgeText}>🛡️ Équipe Loopi · Admin</Text>
              </View>
            ) : null}
            {locationLabel ? <Text style={styles.profileLocation}>{locationLabel}</Text> : null}
            <View style={styles.pointsBadge}>
              <Text style={styles.pointsText}>
                {topBadgeEmoji ? `${topBadgeEmoji} ` : "⭐ "}
                {profile?.pointsTotal ?? 0} pts
              </Text>
            </View>
          </View>

          {userId ? (
            <UserReviewsSection
              userId={userId}
              ratingAverage={profile?.ratingAverage}
              ratingCount={profile?.ratingCount}
              embedded
            />
          ) : null}

          <ListingAlertsPanel userId={userId} inset />

          <ExchangeQuotaCard
            isPremium={isSubscribed}
            exchangesThisMonth={exchangesThisMonth}
            donationsReceivedCount={profile?.donationsReceivedCount ?? 0}
            referralBonusReceivedSlots={profile?.referralBonusReceivedSlots ?? 0}
            failedStreak={failedStreak}
            isSuspended={isSuspended}
          />

          {isStaff ? (
            <Pressable style={styles.menuItem} onPress={() => router.push("/admin/reports")}>
              <Text style={text.label}>🛡️ Signalements (admin)</Text>
            </Pressable>
          ) : null}

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/addresses")}>
            <Text style={text.label}>🏠 Mes adresses</Text>
          </Pressable>

          <Link href="/profile/edit" asChild>
            <Pressable style={styles.menuItem}>
              <Text style={text.label}>✏️ Modifier mon profil</Text>
            </Pressable>
          </Link>

          <Pressable style={styles.menuItem} onPress={() => router.push("/profile/listings")}>
            <Text style={text.label}>📋 Mes annonces</Text>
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

          {!isStaff ? (
            <Pressable
              style={[styles.menuItem, styles.deleteAccountItem]}
              onPress={() => setDeleteAccountModalVisible(true)}
            >
              <Text style={[text.label, styles.deleteAccount]}>🗑️ Supprimer mon compte</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </ScrollView>
    </>
  );
}

const PROFILE_BLOCK_GAP = spacing.md;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: 120 },
  stack: { gap: PROFILE_BLOCK_GAP, width: "100%" },
  header: { alignItems: "center", marginBottom: PROFILE_BLOCK_GAP },
  title: { ...text.h1, color: onGradient.title, textAlign: "center" },
  suspendedBanner: {
    backgroundColor: "#FFF0F0",
    borderRadius: radius.xl,
    padding: spacing.md,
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
    borderRadius: radius.xl,
    padding: spacing.md,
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
  pushBanner: {
    backgroundColor: "#E8F4FD",
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#B8DAF5",
    ...shadows.soft,
  },
  pushBannerTitle: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    fontWeight: "700",
    color: colors.deep,
    marginBottom: 4,
  },
  pushBannerBody: {
    fontFamily: text.body.fontFamily,
    fontSize: 13,
    color: colors.slate,
    lineHeight: 18,
  },
  pushBannerCta: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    color: colors.coral,
    marginTop: spacing.sm,
  },
  pushBannerLoader: { marginTop: spacing.sm },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: "center",
    width: "100%",
    ...shadows.card,
  },
  profileName: { ...text.h2, textAlign: "center" },
  profileLocation: { ...text.body, textAlign: "center" },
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
    borderRadius: radius.xl,
    padding: spacing.md,
    width: "100%",
    ...shadows.soft,
  },
  logoutItem: {
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.18)",
    backgroundColor: "#FFF8F8",
  },
  logout: { color: colors.error },
  deleteAccountItem: {
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.45)",
    backgroundColor: "#FFECEC",
  },
  deleteAccount: { color: colors.error },
});
