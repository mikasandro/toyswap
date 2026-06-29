import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  applyReferralCode,
  fetchReferralStatus,
  formatReferrerRewardLabel,
  getReferralShareMessage,
  hasActiveReferralPremium,
  type ReferralStatus,
} from "../../src/services/referralService";
import {
  REFERRAL_FIRST_DONATION_BONUS_SLOTS,
  REFERRAL_REFERRER_FREE_DAYS,
  REFERRAL_SIGNUP_BONUS_SLOTS,
} from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function ReferralScreen() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<ReferralStatus | null>(null);
  const [friendCode, setFriendCode] = useState("");
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStatus(await fetchReferralStatus());
    } catch (error) {
      Alert.alert(
        "Erreur",
        error instanceof Error ? error.message : "Chargement impossible."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function handleCopy() {
    if (!status) return;
    await Clipboard.setStringAsync(status.referralCode);
    Alert.alert("Copié", "Code parrainage copié dans le presse-papiers.");
  }

  async function handleShare() {
    if (!status) return;
    await Share.share({ message: getReferralShareMessage(status.referralCode) });
  }

  async function handleApplyCode() {
    if (!friendCode.trim()) return;
    setApplying(true);
    try {
      await applyReferralCode(friendCode);
      await load();
      setFriendCode("");
      Alert.alert(
        "Code enregistré",
        `+${REFERRAL_SIGNUP_BONUS_SLOTS} don reçu offert sur votre limite gratuite.`
      );
    } catch (error) {
      Alert.alert(
        "Erreur",
        error instanceof Error ? error.message : "Code invalide."
      );
    } finally {
      setApplying(false);
    }
  }

  if (loading || !status) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  const premiumRewardActive = hasActiveReferralPremium(status.referralPremiumUntil);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.emoji}>🎁</Text>
      <Text style={text.h2}>Parrainer un ami</Text>
      <Text style={[text.body, styles.intro]}>
        Partage ton code : ton ami reçoit des dons bonus, et vous êtes tous les deux récompensés.
      </Text>

      <LinearGradient
        colors={["#FFF9EB", "#F5E6B8", "#E2C56D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.rewardCard}
      >
        <Text style={styles.rewardTitle}>Tes avantages parrain</Text>
        <Text style={styles.rewardLine}>
          🧸{" "}
          <Text style={styles.rewardBold}>+{REFERRAL_FIRST_DONATION_BONUS_SLOTS} dons reçus</Text>{" "}
          quand ton filleul reçoit son 1er don
        </Text>
        <Text style={styles.rewardLine}>
          👑 <Text style={styles.rewardBold}>1 mois Loopi Plus gratuit</Text> ({REFERRAL_REFERRER_FREE_DAYS}{" "}
          jours) si ton filleul s&apos;abonne
        </Text>
        {premiumRewardActive ? (
          <View style={styles.activeReward}>
            <Text style={styles.activeRewardText}>
              ✓ {formatReferrerRewardLabel()} — actif jusqu&apos;au{" "}
              {new Date(status.referralPremiumUntil!).toLocaleDateString("fr-FR")}
            </Text>
          </View>
        ) : null}
        {status.successfulReferrals > 0 ? (
          <Text style={styles.stats}>
            {status.successfulReferrals} filleul{status.successfulReferrals > 1 ? "s" : ""} ayant
            reçu leur 1er don
          </Text>
        ) : null}
      </LinearGradient>

      <View style={styles.card}>
        <Text style={styles.label}>Ton code à partager</Text>
        <Text style={styles.code}>{status.referralCode.toUpperCase()}</Text>
        <Text style={styles.friendBenefit}>
          Ton ami : +{REFERRAL_SIGNUP_BONUS_SLOTS} don à l&apos;inscription, +{REFERRAL_FIRST_DONATION_BONUS_SLOTS}{" "}
          au 1er don reçu
        </Text>
        <View style={styles.actions}>
          <Pressable style={styles.btnSecondary} onPress={() => void handleCopy()}>
            <Text style={styles.btnSecondaryText}>Copier</Text>
          </Pressable>
          <Pressable style={styles.btnPrimary} onPress={() => void handleShare()}>
            <Text style={styles.btnPrimaryText}>Partager</Text>
          </Pressable>
        </View>
      </View>

      {!status.hasReferrer ? (
        <View style={styles.card}>
          <Text style={styles.label}>Tu as reçu un code ?</Text>
          <Text style={styles.hint}>
            Saisis-le pour obtenir +{REFERRAL_SIGNUP_BONUS_SLOTS} don reçu sur ta limite gratuite.
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Code reçu d'un ami"
            placeholderTextColor={colors.slate}
            autoCapitalize="characters"
            value={friendCode}
            onChangeText={setFriendCode}
          />
          <Pressable
            style={[styles.btnPrimary, styles.btnFull, applying && styles.disabled]}
            onPress={() => void handleApplyCode()}
            disabled={applying}
          >
            <Text style={styles.btnPrimaryText}>
              {applying ? "Enregistrement…" : "Valider le code"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.doneBox}>
          <Text style={styles.doneText}>✓ Code parrain enregistré</Text>
          <Text style={styles.doneSub}>
            Limite gratuite : {status.donationsReceivedCount}/{status.effectiveDonationLimit} dons reçus
            {status.referralBonusReceivedSlots > 0
              ? ` (+${status.referralBonusReceivedSlots} bonus parrainage)`
              : ""}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl, alignItems: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 48, marginBottom: spacing.sm },
  intro: { textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.lg, color: colors.slate },
  rewardCard: {
    width: "100%",
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.4)",
    ...shadows.premiumGold,
  },
  rewardTitle: {
    fontFamily: text.h3.fontFamily,
    fontSize: 16,
    fontWeight: "800",
    color: "#5C4A12",
    marginBottom: spacing.sm,
  },
  rewardLine: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: "#7A6528",
    lineHeight: 21,
    marginBottom: 6,
  },
  rewardBold: { fontWeight: "800", color: "#5C4A12" },
  activeReward: {
    marginTop: spacing.sm,
    backgroundColor: "rgba(255, 255, 255, 0.75)",
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  activeRewardText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.mint,
    fontWeight: "700",
  },
  stats: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: "#7A6528",
    marginTop: spacing.sm,
  },
  card: {
    width: "100%",
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  label: {
    fontFamily: text.caption.fontFamily,
    color: colors.slate,
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontSize: 11,
  },
  hint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
    marginBottom: spacing.sm,
  },
  friendBenefit: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.mint,
    textAlign: "center",
    marginBottom: spacing.md,
    fontWeight: "600",
  },
  code: {
    fontFamily: text.h1.fontFamily,
    fontSize: 28,
    letterSpacing: 4,
    color: colors.deep,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  actions: { flexDirection: "row", gap: spacing.sm },
  btnPrimary: {
    flex: 1,
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  btnPrimaryText: {
    fontFamily: text.label.fontFamily,
    color: colors.white,
    fontWeight: "800",
  },
  btnSecondary: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnSecondaryText: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
    fontWeight: "700",
  },
  btnFull: { marginTop: spacing.sm },
  input: {
    backgroundColor: colors.cloud,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontFamily: text.body.fontFamily,
    marginBottom: spacing.sm,
    letterSpacing: 2,
  },
  doneBox: {
    width: "100%",
    backgroundColor: colors.mintMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
  },
  doneText: {
    fontFamily: text.label.fontFamily,
    color: colors.mint,
    fontWeight: "700",
  },
  doneSub: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginTop: 4,
    textAlign: "center",
  },
  disabled: { opacity: 0.6 },
});
