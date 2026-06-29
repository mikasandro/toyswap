import { StyleSheet, Text, View } from "react-native";
import {
  computeDonationSavings,
  formatPriceEur,
  type DonationSavingsResult,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface DonationValueBannerProps {
  savings: DonationSavingsResult;
}

export function DonationValueBanner({ savings }: DonationValueBannerProps) {
  const positiveSavings = savings.savingsEur > 0;

  return (
    <View style={[styles.box, positiveSavings && styles.boxPositive]}>
      <Text style={styles.emoji}>{positiveSavings ? "🎉" : "💡"}</Text>
      <Text style={styles.headline}>{savings.headline}</Text>
      <Text style={styles.message}>{savings.message}</Text>
      {!savings.shippingIsEstimate && savings.shippingEur > 0 ? (
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Frais de livraison</Text>
          <Text style={styles.rowValue}>{formatPriceEur(savings.shippingEur)}</Text>
        </View>
      ) : null}
      {savings.shippingIsEstimate ? (
        <Text style={styles.estimateHint}>
          Livraison estimée · montant exact au paiement
        </Text>
      ) : null}
    </View>
  );
}

interface DonationValueBannerFromParamsProps {
  originalValueEur?: number | null;
  shippingEur: number;
  handDelivery: boolean;
  shippingIsEstimate?: boolean;
  itemLabel?: string;
}

export function DonationValueBannerFromParams(props: DonationValueBannerFromParamsProps) {
  const savings = computeDonationSavings(props);
  if (!savings) return null;
  return <DonationValueBanner savings={savings} />;
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.mintMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(46, 196, 182, 0.35)",
    gap: spacing.xs,
  },
  boxPositive: {
    backgroundColor: colors.sunshineMuted,
    borderColor: "rgba(255, 184, 0, 0.45)",
  },
  emoji: {
    fontSize: 22,
  },
  headline: {
    ...text.h3,
    color: colors.deep,
  },
  message: {
    ...text.body,
    fontSize: 14,
    color: colors.deep,
    lineHeight: 20,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
  },
  rowLabel: {
    ...text.caption,
    color: colors.slate,
  },
  rowValue: {
    ...text.label,
    color: colors.deep,
  },
  estimateHint: {
    ...text.caption,
    fontSize: 11,
    color: colors.slate,
    marginTop: 2,
  },
});
