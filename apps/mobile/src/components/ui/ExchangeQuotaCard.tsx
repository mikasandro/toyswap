import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  FREE_EXCHANGES_PER_MONTH,
  FREE_PLAN_NAME,
  SUBSCRIPTION_NAME,
  formatPriceEur,
  SERVICE_FEE_FREE_EUR,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ExchangeQuotaCardProps {
  isPremium: boolean;
  exchangesUsed: number;
  failedStreak: number;
  isSuspended: boolean;
}

export function ExchangeQuotaCard({
  isPremium,
  exchangesUsed,
  failedStreak,
  isSuspended,
}: ExchangeQuotaCardProps) {
  const router = useRouter();
  const freeRemaining = Math.max(0, FREE_EXCHANGES_PER_MONTH - exchangesUsed);
  const progress = Math.min(1, exchangesUsed / FREE_EXCHANGES_PER_MONTH);
  const atLimit = !isPremium && freeRemaining === 0;

  return (
    <View style={[styles.card, atLimit && styles.cardLimit, isSuspended && styles.cardSuspended]}>
      <Text style={styles.title}>Échanges ce mois 🔄</Text>

      {isPremium ? (
        <Text style={styles.premium}>Abonné {SUBSCRIPTION_NAME} — échanges illimités ✓</Text>
      ) : (
        <>
          <View style={styles.row}>
            <Text style={styles.usage}>
              {exchangesUsed}/{FREE_EXCHANGES_PER_MONTH} utilisés
            </Text>
            <Text style={[styles.remaining, atLimit && styles.remainingZero]}>
              {freeRemaining} restant{freeRemaining > 1 ? "s" : ""}
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }, atLimit && styles.fillFull]} />
          </View>
          <Text style={styles.hint}>
            Plan {FREE_PLAN_NAME} · reset automatique le 1er du mois · frais{" "}
            {formatPriceEur(SERVICE_FEE_FREE_EUR)}/envoi
          </Text>
        </>
      )}

      {failedStreak > 0 && !isSuspended ? (
        <Text style={styles.warn}>
          ⚠️ {failedStreak}/3 envois manqués — expédiez sous 72h pour éviter une suspension.
        </Text>
      ) : null}

      {atLimit && !isPremium ? (
        <Pressable style={styles.cta} onPress={() => router.push("/subscription")}>
          <Text style={styles.ctaText}>Passer à {SUBSCRIPTION_NAME} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardLimit: {
    borderColor: "rgba(255, 71, 87, 0.35)",
    backgroundColor: "#FFF8F8",
  },
  cardSuspended: {
    borderColor: "rgba(255, 71, 87, 0.5)",
    opacity: 0.92,
  },
  title: {
    fontFamily: text.h3.fontFamily,
    fontSize: 16,
    color: colors.deep,
    marginBottom: spacing.sm,
  },
  premium: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: colors.mint,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  usage: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.deep,
  },
  remaining: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.mint,
  },
  remainingZero: {
    color: colors.error,
  },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.cloud,
    overflow: "hidden",
    marginBottom: spacing.sm,
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.mint,
  },
  fillFull: {
    backgroundColor: colors.coral,
  },
  hint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    lineHeight: 17,
  },
  warn: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.deep,
    marginTop: spacing.sm,
    lineHeight: 17,
  },
  cta: {
    marginTop: spacing.sm,
    alignSelf: "flex-start",
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  ctaText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.white,
  },
});
