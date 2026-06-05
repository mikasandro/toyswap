import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { fetchListingById, deleteMyListing } from "../../src/services/listingService";
import { fetchListingExchangeState } from "../../src/services/exchangeService";
import { ReportListingModal } from "../../src/components/ui/ReportListingModal";
import { reportListing, type ReportReason } from "../../src/services/moderationService";
import {
  fetchSemanticMatches,
  type SemanticMatchItem,
} from "../../src/services/semanticMatchService";
import { SemanticMatchList } from "../../src/components/SemanticMatchList";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import {
  FREE_SEMANTIC_MATCHES_LIMIT,
  SUBSCRIPTION_NAME,
  formatListingAgeAndLocation,
  isPremiumProfile,
} from "@loopi/shared";
import { CATEGORY_LABELS, getConditionOptions, colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { Listing } from "@loopi/shared";
import type { ListingExchangeState } from "../../src/services/exchangeService";

const LISTING_STATUS_LABELS: Record<string, string> = {
  reserved: "Échange en cours",
  exchanged: "Échangé",
};

export default function ListingDetailScreen() {
  const router = useRouter();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);
  const { width, height } = useWindowDimensions();
  const slideWidth = width - spacing.md * 2;
  const photoViewerRef = useRef<ScrollView>(null);
  const [photoViewerIndex, setPhotoViewerIndex] = useState<number | null>(null);
  const [photoHeights, setPhotoHeights] = useState<Record<number, number>>({});
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [reporting, setReporting] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [semanticMatches, setSemanticMatches] = useState<SemanticMatchItem[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);
  const [matchesTruncated, setMatchesTruncated] = useState(false);
  const [hiddenMatchCount, setHiddenMatchCount] = useState(0);
  const [exchangeState, setExchangeState] = useState<ListingExchangeState | null>(null);
  const isPremium = isPremiumProfile(profile);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const data = await fetchListingById(id);
      setListing(data);
      if (data && isSupabaseConfigured) {
        setExchangeState(await fetchListingExchangeState(data.id));
      }
      setLoading(false);
    })();
  }, [id]);

  useEffect(() => {
    if (!id || !listing || !session?.user || session.user.id !== listing.ownerId) return;
    if (listing.isDonationOnly || fresh !== "1" || !isSupabaseConfigured) return;

    (async () => {
      setMatchesLoading(true);
      setMatchesError(null);
      try {
        const result = await fetchSemanticMatches(id);
        setSemanticMatches(result.matches);
        setMatchesTruncated(result.truncated);
        setHiddenMatchCount(result.hiddenCount);
      } catch (error) {
        setMatchesError(
          error instanceof Error ? error.message : "Impossible de charger les matchs."
        );
      } finally {
        setMatchesLoading(false);
      }
    })();
  }, [id, listing, session?.user, fresh]);

  useEffect(() => {
    if (photoViewerIndex === null) return;
    photoViewerRef.current?.scrollTo({ x: photoViewerIndex * width, animated: false });
  }, [photoViewerIndex, width]);

  useEffect(() => {
    if (!listing?.photos.length) {
      setPhotoHeights({});
      return;
    }

    listing.photos.forEach((uri, index) => {
      Image.getSize(
        uri,
        (imageWidth, imageHeight) => {
          const ratio = imageWidth / imageHeight;
          const height = Math.min(slideWidth / ratio, 420);
          setPhotoHeights((prev) => ({ ...prev, [index]: height }));
        },
        () => {
          setPhotoHeights((prev) => ({ ...prev, [index]: 220 }));
        }
      );
    });
  }, [listing?.photos, slideWidth]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFound}>Annonce introuvable</Text>
      </View>
    );
  }

  const conditionDisplay = getConditionOptions(listing.category)[listing.condition];

  const isOwnListing = session?.user?.id === listing.ownerId;
  const hasAcceptedExchange =
    listing.status === "exchanged" || !!exchangeState?.activeExchangeId;
  const isUnavailable = hasAcceptedExchange;
  const pendingCount =
    (exchangeState?.pendingIncomingCount ?? 0) + (exchangeState?.pendingOutgoingCount ?? 0);

  function handleExchangePress() {
    if (!isSupabaseConfigured || isUnavailable) {
      return;
    }
    if (!session?.user) {
      router.push("/(auth)/login");
      return;
    }
    if (isOwnListing) return;
    router.push({ pathname: "/exchange/request", params: { listingId: id! } });
  }

  function handleReportPress() {
    if (!isSupabaseConfigured || isOwnListing || reporting) return;
    if (!session?.user) {
      router.push("/(auth)/login");
      return;
    }

    setReportModalVisible(true);
  }

  async function submitReport(reason: ReportReason, details?: string) {
    if (!listing) return;
    setReporting(true);
    try {
      await reportListing({ listingId: listing.id, reason, details });
      setReportModalVisible(false);
      Alert.alert("Merci", "Votre signalement a été enregistré.");
    } catch (error) {
      Alert.alert(
        "Erreur",
        error instanceof Error ? error.message : "Impossible d'envoyer le signalement."
      );
    } finally {
      setReporting(false);
    }
  }

  function handleDeletePress() {
    if (!listing || !session?.user || deleting) return;

    Alert.alert(
      "Supprimer l'annonce",
      `« ${listing.title} » sera retirée du catalogue.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => void submitDelete(),
        },
      ]
    );
  }

  async function submitDelete() {
    if (!listing || !session?.user) return;

    setDeleting(true);
    try {
      await deleteMyListing(listing.id, session.user.id);
      Alert.alert("Annonce supprimée", "Votre annonce a été retirée.");
      router.back();
    } catch (error) {
      Alert.alert(
        "Erreur",
        error instanceof Error ? error.message : "Impossible de supprimer cette annonce."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.carousel}>
        {(listing.photos.length ? listing.photos : [null]).map((photo, index) => (
          <View key={index} style={[styles.photoSlide, { width: slideWidth }]}>
            {photo ? (
              <Pressable
                onPress={() => setPhotoViewerIndex(index)}
                accessibilityRole="button"
                accessibilityLabel="Voir la photo en grand"
                style={[
                  styles.photoFrame,
                  { width: slideWidth, height: photoHeights[index] ?? 220 },
                ]}
              >
                <Image
                  source={{ uri: photo }}
                  style={styles.photoNatural}
                  resizeMode="contain"
                />
              </Pressable>
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={{ fontSize: 48 }}>🧸</Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      <View style={styles.badgeRow}>
        <Text style={styles.badge}>{CATEGORY_LABELS[listing.category]}</Text>
        <Text
          style={[
            styles.badge,
            {
              backgroundColor: conditionDisplay.bg,
              color: conditionDisplay.color,
            },
          ]}
        >
          {conditionDisplay.emoji} {conditionDisplay.label}
        </Text>
        <Text style={styles.badge}>
          {listing.isDonationOnly ? "🎁 Don" : "🔄 Échange"}
        </Text>
        {hasAcceptedExchange ? (
          <Text style={[styles.badge, styles.badgeReserved]}>
            {LISTING_STATUS_LABELS.reserved}
          </Text>
        ) : pendingCount > 0 ? (
          <Text style={[styles.badge, styles.badgePending]}>
            {pendingCount} demande{pendingCount > 1 ? "s" : ""} en attente
          </Text>
        ) : null}
      </View>

      <Text style={styles.title}>{listing.title}</Text>
      <Text style={styles.meta}>
        {listing.sizeLabel ? `${listing.sizeLabel} · ` : ""}
        {formatListingAgeAndLocation(listing)}
      </Text>

      <View style={styles.ownerCard}>
        <Text style={styles.ownerAvatar}>👤</Text>
        <View>
          <Text style={styles.ownerName}>{listing.owner?.displayName ?? "Parent"}</Text>
          <Text style={styles.ownerCity}>{listing.owner?.city ?? "France"}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Description</Text>
      <Text style={styles.description}>{listing.description}</Text>

      {isOwnListing && pendingCount > 0 && !hasAcceptedExchange ? (
        <View style={styles.pendingBanner}>
          <Text style={styles.pendingBannerText}>
            {(exchangeState?.pendingIncomingCount ?? 0) > 0
              ? `${exchangeState?.pendingIncomingCount} demande${(exchangeState?.pendingIncomingCount ?? 0) > 1 ? "s" : ""} reçue${(exchangeState?.pendingIncomingCount ?? 0) > 1 ? "s" : ""}`
              : null}
            {(exchangeState?.pendingIncomingCount ?? 0) > 0 &&
            (exchangeState?.pendingOutgoingCount ?? 0) > 0
              ? " · "
              : null}
            {(exchangeState?.pendingOutgoingCount ?? 0) > 0
              ? `${exchangeState?.pendingOutgoingCount} envoyée${(exchangeState?.pendingOutgoingCount ?? 0) > 1 ? "s" : ""}`
              : null}
          </Text>
          <Text style={styles.pendingBannerHint}>
            Dès qu&apos;une demande est acceptée, les autres seront annulées automatiquement.
          </Text>
        </View>
      ) : null}

      {isOwnListing ? (
        <>
          {fresh === "1" && !listing.isDonationOnly ? (
            <View style={styles.matchesSection}>
              <Text style={styles.sectionTitle}>Annonces correspondantes ✨</Text>
              <Text style={styles.matchesHint}>
                Sélectionnées par similarité sémantique entre ce que vous proposez et ce que vous
                souhaitez.
                {!isPremium
                  ? ` · ${FREE_SEMANTIC_MATCHES_LIMIT} matchs visibles en gratuit`
                  : " · Matchs illimités"}
              </Text>
              {matchesError ? <Text style={styles.matchesError}>{matchesError}</Text> : null}
              <SemanticMatchList
                matches={semanticMatches}
                loading={matchesLoading}
                onPressMatch={(listingId) => router.push(`/listing/${listingId}`)}
              />
              {matchesTruncated && hiddenMatchCount > 0 ? (
                <Pressable
                  style={styles.upgradeBanner}
                  onPress={() => router.push("/subscription")}
                >
                  <Text style={styles.upgradeTitle}>
                    +{hiddenMatchCount} autre{hiddenMatchCount > 1 ? "s" : ""} match
                    {hiddenMatchCount > 1 ? "s" : ""} disponible{hiddenMatchCount > 1 ? "s" : ""}
                  </Text>
                  <Text style={styles.upgradeText}>
                    Passez à {SUBSCRIPTION_NAME} pour voir tous vos matchs sémantiques →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={[styles.cta, styles.ctaDisabled]}>
            <Text style={styles.ctaText}>C&apos;est votre annonce</Text>
          </View>
          <Pressable
            style={styles.editBtn}
            onPress={() =>
              router.push({ pathname: "/listing/create", params: { editId: listing.id } })
            }
          >
            <Text style={styles.editBtnText}>✏️ Modifier cette annonce</Text>
          </Pressable>
          <Pressable
            style={[styles.deleteBtn, deleting && styles.deleteBtnDisabled]}
            onPress={handleDeletePress}
            disabled={deleting}
          >
            <Text style={styles.deleteBtnText}>
              {deleting ? "Suppression…" : "🗑 Supprimer cette annonce"}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          {isUnavailable ? (
            <View style={[styles.cta, styles.ctaDisabled]}>
              <Text style={styles.ctaText}>
                {listing.status === "exchanged"
                  ? "Annonce échangée"
                  : "Échange accepté — plus disponible"}
              </Text>
            </View>
          ) : (
            <Pressable
              style={[styles.cta, !isSupabaseConfigured && styles.ctaDisabled]}
              onPress={handleExchangePress}
            >
              <Text style={styles.ctaText}>
                {listing.isDonationOnly ? "Demander ce don" : "Proposer un échange"}
              </Text>
            </Pressable>
          )}

          {isSupabaseConfigured ? (
            <Pressable
              style={[styles.reportBtn, reporting && styles.reportBtnDisabled]}
              onPress={handleReportPress}
              disabled={reporting}
            >
              <Text style={styles.reportBtnText}>
                {reporting ? "Envoi…" : "Signaler cette annonce"}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
    </ScrollView>
    <ReportListingModal
      visible={reportModalVisible}
      submitting={reporting}
      onClose={() => !reporting && setReportModalVisible(false)}
      onSubmit={(reason, details) => void submitReport(reason, details)}
    />

    <Modal
      visible={photoViewerIndex !== null}
      transparent
      animationType="fade"
      onRequestClose={() => setPhotoViewerIndex(null)}
    >
      <View style={styles.photoModalBackdrop}>
        <Pressable
          style={styles.photoModalClose}
          onPress={() => setPhotoViewerIndex(null)}
          accessibilityLabel="Fermer"
        >
          <Text style={styles.photoModalCloseText}>✕</Text>
        </Pressable>
        {listing.photos.length > 0 ? (
          <ScrollView
            ref={photoViewerRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.photoModalScroll}
          >
            {listing.photos.map((photo, index) => (
              <View key={index} style={[styles.photoModalSlide, { width, height }]}>
                <Image
                  source={{ uri: photo }}
                  style={[styles.photoModalImage, { width, height }]}
                  resizeMode="contain"
                />
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  notFound: { color: colors.slate, fontSize: 16 },
  carousel: { marginHorizontal: -spacing.md, marginBottom: spacing.md },
  photoSlide: { paddingHorizontal: 0 },
  photoFrame: {
    borderRadius: radius.md,
    backgroundColor: "#F4F6F8",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  photoNatural: { width: "100%", height: "100%" },
  photoModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    justifyContent: "center",
  },
  photoModalClose: {
    position: "absolute",
    top: 48,
    right: 20,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoModalCloseText: { color: colors.white, fontSize: 20, fontWeight: "700" },
  photoModalScroll: { flex: 1 },
  photoModalSlide: { alignItems: "center", justifyContent: "center" },
  photoModalImage: {},
  photoPlaceholder: {
    height: 220,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: spacing.sm },
  badge: {
    backgroundColor: colors.sunshine,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
  },
  badgeReserved: { backgroundColor: colors.blushMuted, color: colors.coral },
  badgePending: { backgroundColor: colors.mintMuted, color: colors.deep },
  pendingBanner: {
    marginTop: spacing.md,
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  pendingBannerText: { fontWeight: "700", fontSize: 14, color: colors.deep },
  pendingBannerHint: { ...text.caption, color: colors.slate, marginTop: 4 },
  title: { fontSize: 24, fontWeight: "800", color: colors.deep },
  meta: { color: colors.slate, marginTop: 6 },
  ownerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  ownerAvatar: { fontSize: 32 },
  ownerName: { fontWeight: "700", fontSize: 16 },
  ownerCity: { color: colors.slate, marginTop: 2 },
  sectionTitle: { fontWeight: "800", fontSize: 16, marginTop: spacing.lg, marginBottom: spacing.sm },
  matchesSection: { marginTop: spacing.md },
  matchesHint: { color: colors.slate, marginBottom: spacing.sm, lineHeight: 20 },
  matchesError: { color: colors.error, marginBottom: spacing.sm },
  upgradeBanner: {
    marginTop: spacing.md,
    backgroundColor: colors.sunshine,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.5)",
  },
  upgradeTitle: { fontWeight: "800", color: colors.deep, fontSize: 15 },
  upgradeText: { color: colors.deep, marginTop: 4, lineHeight: 20, opacity: 0.9 },
  description: { color: colors.deep, lineHeight: 22 },
  cta: {
    marginTop: spacing.lg,
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
  },
  ctaDisabled: { opacity: 0.55 },
  ctaText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  reportBtn: {
    marginTop: spacing.md,
    padding: spacing.md,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  reportBtnDisabled: { opacity: 0.5 },
  reportBtnText: { color: colors.slate, fontWeight: "600", fontSize: 14 },
  editBtn: {
    marginTop: spacing.md,
    padding: spacing.md,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(52, 152, 219, 0.35)",
    backgroundColor: "#F5FAFF",
  },
  editBtnText: { color: "#2980B9", fontWeight: "700", fontSize: 14 },
  deleteBtn: {
    marginTop: spacing.md,
    padding: spacing.md,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.35)",
    backgroundColor: "#FFF8F8",
  },
  deleteBtnDisabled: { opacity: 0.5 },
  deleteBtnText: { color: colors.error, fontWeight: "700", fontSize: 14 },
});
