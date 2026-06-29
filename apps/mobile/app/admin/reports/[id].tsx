import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdminUserMessageModal } from "../../../src/components/ui/AdminUserMessageModal";
import { ListingPhotoImage } from "../../../src/components/ui/ListingPhotoImage";
import {
  adminDeleteListing,
  adminDeleteUserAccount,
  adminSendUserMessage,
  fetchReportById,
} from "../../../src/services/moderationService";
import { useAuthStore } from "../../../src/stores/authStore";
import { colors, onGradient, pastel, radius, shadows, spacing } from "../../../src/theme/colors";
import { text } from "../../../src/theme/typography";
import { isStaffProfile, type ListingReportDetail } from "@loopi/shared";

type MessageTarget = "owner" | "reporter" | null;

export default function AdminReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useAuthStore((s) => s.profile);
  const [report, setReport] = useState<ListingReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [messageTarget, setMessageTarget] = useState<MessageTarget>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      setReport(await fetchReportById(id));
    } catch (e) {
      setReport(null);
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Impossible de charger le signalement."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!isStaffProfile(profile)) return;
    void load();
  }, [load, profile]);

  const messageRecipient =
    messageTarget === "owner"
      ? report?.listingOwnerName ?? "l'auteur"
      : messageTarget === "reporter"
        ? report?.reporterName ?? "le signaleur"
        : "";

  const messageUserId =
    messageTarget === "owner"
      ? report?.listingOwnerId
      : messageTarget === "reporter"
        ? report?.reporterId
        : undefined;

  function confirmDeleteListing() {
    if (!report) return;
    Alert.alert(
      "Supprimer l'annonce",
      "Cette action est irréversible si l'annonce n'a pas d'historique d'échange.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => void runDeleteListing(),
        },
      ]
    );
  }

  async function runDeleteListing() {
    if (!report) return;
    setActing(true);
    try {
      const outcome = await adminDeleteListing({
        listingId: report.listingId,
        reportId: report.id,
      });
      Alert.alert(
        "Annonce retirée",
        outcome === "archived"
          ? "L'annonce a été archivée (échanges passés existants)."
          : "L'annonce a été supprimée.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (e) {
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Suppression impossible."
      );
    } finally {
      setActing(false);
    }
  }

  function confirmDeleteAccount() {
    if (!report?.listingOwnerId) return;
    const name = report.listingOwnerName ?? "cet utilisateur";
    Alert.alert(
      "⚠️ Supprimer le compte",
      `Confirmez la suppression définitive du compte « ${name} ». Toutes ses données seront effacées.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer le compte",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Dernière confirmation",
              "Cette action est irréversible. Continuer ?",
              [
                { text: "Non", style: "cancel" },
                {
                  text: "Oui, supprimer",
                  style: "destructive",
                  onPress: () => void runDeleteAccount(),
                },
              ]
            );
          },
        },
      ]
    );
  }

  async function runDeleteAccount() {
    if (!report?.listingOwnerId) return;
    setActing(true);
    try {
      await adminDeleteUserAccount({
        userId: report.listingOwnerId,
        reportId: report.id,
      });
      Alert.alert("Compte supprimé", "Le compte a été supprimé.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e) {
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Suppression du compte impossible."
      );
    } finally {
      setActing(false);
    }
  }

  async function handleSendMessage(title: string, body: string) {
    if (!report || !messageUserId) return;
    setActing(true);
    try {
      await adminSendUserMessage({
        targetUserId: messageUserId,
        title,
        body,
        reportId: report.id,
      });
      setMessageTarget(null);
      Alert.alert("Message envoyé", "La notification a été délivrée.");
    } catch (e) {
      Alert.alert(
        "Erreur",
        e instanceof Error ? e.message : "Envoi impossible."
      );
    } finally {
      setActing(false);
    }
  }

  if (!isStaffProfile(profile)) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={text.body}>Accès réservé à l&apos;équipe Loopi.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.coral} />
      </View>
    );
  }

  if (!report) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={text.body}>Signalement introuvable.</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      >
        <Text style={styles.pageTitle}>Signaler cette annonce</Text>
        <Text style={styles.pageMeta}>
          {new Date(report.createdAt).toLocaleString("fr-FR")} · {report.status}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Motif</Text>
          <Text style={styles.reason}>{report.reason}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Commentaire du signaleur</Text>
          <Text style={styles.comment}>
            {report.details?.trim() ? report.details : "Aucun commentaire."}
          </Text>
          {report.reporterName ? (
            <Text style={styles.metaLine}>Signalé par : {report.reporterName}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Annonce concernée</Text>
          <Text style={styles.listingTitle}>{report.listingTitle ?? "Sans titre"}</Text>
          {report.listingOwnerName ? (
            <Text style={styles.metaLine}>Auteur : {report.listingOwnerName}</Text>
          ) : null}
          {report.listingPhotos && report.listingPhotos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.photoRow}
              contentContainerStyle={styles.photoRowContent}
            >
              {report.listingPhotos.map((uri) => (
                <ListingPhotoImage
                  key={uri}
                  uri={uri}
                  style={styles.photoThumb}
                  borderRadius={radius.sm}
                  backgroundColor={pastel.lavender}
                />
              ))}
            </ScrollView>
          ) : null}
          <Pressable
            style={styles.linkBtn}
            onPress={() => router.push(`/listing/${report.listingId}`)}
          >
            <Text style={styles.linkBtnText}>Voir l&apos;annonce →</Text>
          </Pressable>
        </View>

        <View style={styles.actionsBlock}>
          <Text style={styles.actionsTitle}>Actions</Text>

          <Pressable
            style={[styles.primaryActionWrap, acting && styles.btnDisabled]}
            onPress={confirmDeleteListing}
            disabled={acting}
          >
            <LinearGradient colors={[colors.coral, colors.coralSoft]} style={styles.primaryAction}>
              <Text style={styles.primaryActionText}>Supprimer l&apos;annonce</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            style={[styles.secondaryAction, acting && styles.btnDisabled]}
            onPress={() => setMessageTarget("owner")}
            disabled={acting || !report.listingOwnerId}
          >
            <Text style={styles.secondaryActionText}>
              Envoyer un message à l&apos;auteur de l&apos;annonce
            </Text>
          </Pressable>

          <Pressable
            style={[styles.secondaryAction, acting && styles.btnDisabled]}
            onPress={() => setMessageTarget("reporter")}
            disabled={acting}
          >
            <Text style={styles.secondaryActionText}>
              Envoyer un message à la personne qui a signalé
            </Text>
          </Pressable>
        </View>

        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Zone dangereuse</Text>
          <Text style={styles.dangerHint}>
            Supprime définitivement le compte de l&apos;auteur de l&apos;annonce.
          </Text>
          <Pressable
            style={[styles.dangerBtn, acting && styles.btnDisabled]}
            onPress={confirmDeleteAccount}
            disabled={acting || !report.listingOwnerId}
          >
            <Text style={styles.dangerIcon}>⚠️</Text>
            <Text style={styles.dangerBtnText}>Supprimer le compte</Text>
          </Pressable>
        </View>
      </ScrollView>

      <AdminUserMessageModal
        visible={messageTarget !== null}
        recipientLabel={messageRecipient}
        submitting={acting}
        onClose={() => setMessageTarget(null)}
        onSubmit={handleSendMessage}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingTop: spacing.sm },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  pageTitle: { ...text.h1, color: onGradient.title, marginBottom: spacing.xs },
  pageMeta: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: onGradient.muted,
    marginBottom: spacing.lg,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  sectionLabel: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    fontWeight: "700",
    color: onGradient.muted,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
  },
  reason: {
    fontFamily: text.h3.fontFamily,
    fontSize: 18,
    fontWeight: "800",
    color: colors.coral,
  },
  comment: {
    fontFamily: text.body.fontFamily,
    fontSize: 15,
    color: onGradient.body,
    lineHeight: 22,
  },
  metaLine: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: onGradient.muted,
    marginTop: spacing.sm,
  },
  listingTitle: {
    ...text.h3,
    color: colors.deep,
    marginBottom: spacing.xs,
  },
  photoRow: { marginTop: spacing.sm },
  photoRowContent: { gap: spacing.sm },
  photoThumb: {
    width: 96,
    height: 96,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  linkBtn: { marginTop: spacing.sm },
  linkBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.coral,
    fontWeight: "600",
  },
  actionsBlock: { marginTop: spacing.sm, marginBottom: spacing.lg, gap: spacing.sm },
  actionsTitle: {
    ...text.h3,
    color: onGradient.title,
    marginBottom: spacing.xs,
  },
  primaryActionWrap: { borderRadius: radius.lg, overflow: "hidden", ...shadows.soft },
  primaryAction: {
    paddingVertical: 16,
    alignItems: "center",
    borderRadius: radius.lg,
  },
  primaryActionText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    fontWeight: "800",
    color: colors.white,
  },
  secondaryAction: {
    backgroundColor: pastel.sky,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(59, 157, 255, 0.25)",
  },
  secondaryActionText: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    fontWeight: "600",
    color: colors.deep,
    textAlign: "center",
  },
  dangerZone: {
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 2,
    borderTopColor: "rgba(255, 71, 87, 0.25)",
    gap: spacing.sm,
  },
  dangerTitle: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    fontWeight: "800",
    color: colors.error,
  },
  dangerHint: {
    fontFamily: text.body.fontFamily,
    fontSize: 13,
    color: onGradient.body,
    marginBottom: spacing.sm,
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: spacing.md,
    borderWidth: 2,
    borderColor: "#B91C1C",
  },
  dangerIcon: { fontSize: 20 },
  dangerBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    fontWeight: "800",
    color: colors.white,
  },
  btnDisabled: { opacity: 0.55 },
  link: { color: colors.coral, marginTop: spacing.md, fontWeight: "600" },
});
