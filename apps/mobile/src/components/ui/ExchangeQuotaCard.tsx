import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  DAILY_SWIPES_LIMIT,
  formatPriceEur,
  getEffectiveDonationReceivedLimit,
  getRemainingFreeDonationsReceived,
  SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_PRICE_EUR,
} from "@loopi/shared";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ExchangeQuotaCardProps {
  isPremium: boolean;
  exchangesThisMonth: number;
  donationsReceivedCount: number;
  referralBonusReceivedSlots: number;
  failedStreak: number;
  isSuspended: boolean;
}

export function ExchangeQuotaCard({
  isPremium,
  exchangesThisMonth,
  donationsReceivedCount,
  referralBonusReceivedSlots,
  failedStreak,
  isSuspended,
}: ExchangeQuotaCardProps) {
  const router = useRouter();
  const remaining = Math.max(0, SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT - exchangesThisMonth);
  const progress = Math.min(1, exchangesThisMonth / SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT);
  const atLimit = isPremium && remaining === 0;
  const freeProfile = {
    donationsReceivedCount,
    referralBonusReceivedSlots,
  };
  const freeLimit = getEffectiveDonationReceivedLimit(freeProfile);
  const freeRemaining = getRemainingFreeDonationsReceived(freeProfile);
  const freeProgress = freeLimit > 0 ? Math.min(1, donationsReceivedCount / freeLimit) : 1;
  const freeAtLimit = !isPremium && freeRemaining === 0;

  return (
    <View style={[styles.cardWrap, atLimit && styles.cardWrapLimit, isSuspended && styles.cardWrapSuspended]}>
      <View style={[styles.card, atLimit && styles.cardLimit, isSuspended && styles.cardSuspended]}>
        {isPremium ? (
          <>
            <View style={styles.row}>
              <Text style={text.label}>
                {exchangesThisMonth}/{SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT} échanges ce mois
              </Text>
              <Text style={[styles.remaining, atLimit && styles.remainingZero]}>
                {remaining} restant{remaining > 1 ? "s" : ""}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progress * 100}%` }, atLimit && styles.fillFull]} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.row}>
              <Text style={text.label}>
                {donationsReceivedCount}/{freeLimit} dons reçus (gratuit)
              </Text>
              <Text style={[styles.remaining, freeAtLimit && styles.remainingZero]}>
                {freeRemaining} restant{freeRemaining > 1 ? "s" : ""}
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[styles.fill, { width: `${freeProgress * 100}%` }, freeAtLimit && styles.fillFull]}
              />
            </View>
            <Text style={styles.freeHint}>
              Match : {DAILY_SWIPES_LIMIT} swipes par jour pour tous.
              {referralBonusReceivedSlots > 0
                ? ` · +${referralBonusReceivedSlots} bonus parrainage inclus.`
                : ""}
            </Text>
            {freeAtLimit ? (
              <Pressable style={styles.cta} onPress={() => router.push("/subscription")}>
                <Text style={styles.ctaText}>
                  Passez à {SUBSCRIPTION_NAME} ({formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois) →
                </Text>
              </Pressable>
            ) : null}
          </>
        )}

        {failedStreak > 0 && !isSuspended ? (
          <Text style={styles.warn}>
            ⚠️ {failedStreak}/3 envois manqués — expédiez sous 72h pour éviter une suspension.
          </Text>
        ) : null}

        {atLimit ? (
          <Text style={styles.warn}>
            Quota mensuel atteint — renouvellement le 1er du mois.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    width: "100%",
    ...shadows.card,
  },
  cardWrapLimit: {
    backgroundColor: "#FFF8F8",
  },
  cardWrapSuspended: {
    opacity: 0.92,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    overflow: "hidden",
  },
  cardLimit: {
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.35)",
    backgroundColor: "#FFF8F8",
  },
  cardSuspended: {
    borderWidth: 1,
    borderColor: "rgba(255, 71, 87, 0.5)",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  remaining: {
    ...text.label,
    color: colors.mint,
  },
  remainingZero: {
    color: colors.error,
  },
  freeHint: {
    ...text.body,
    fontSize: 13,
    color: colors.slate,
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.cloud,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.mint,
  },
  fillFull: {
    backgroundColor: colors.coral,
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
