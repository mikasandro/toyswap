import { StyleSheet, Text, View } from "react-native";
import { formatBundleFeeBreakdown, formatPriceEur } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ServiceFeeNoticeProps {
  feeEur: number;
  bundleItemCount?: number;
  subscriptionStatus?: string;
  compact?: boolean;
  donReceiverPays?: boolean;
  handDelivery?: boolean;
}

export function ServiceFeeNotice({
  feeEur,
  bundleItemCount = 1,
  subscriptionStatus,
  compact,
  donReceiverPays,
  handDelivery,
}: ServiceFeeNoticeProps) {
  const breakdown =
    bundleItemCount > 1 && subscriptionStatus
      ? formatBundleFeeBreakdown(bundleItemCount, subscriptionStatus)
      : null;

  return (
    <View style={[styles.box, compact && styles.boxCompact]}>
      <Text style={styles.title}>
        {bundleItemCount > 1 ? "Total lot" : "Frais de service"} : {formatPriceEur(feeEur)}
      </Text>
      {breakdown ? <Text style={styles.breakdown}>{breakdown} · 1 seul échange</Text> : null}
      {!compact ? (
        <Text style={styles.hint}>
          {donReceiverPays
            ? handDelivery
              ? "En mode don, le receveur ne paie rien en remise en main propre."
              : "En mode don, le receveur règle les frais de livraison avant l'expédition."
            : handDelivery
              ? "Chaque participant règle ses frais avant la remise. Convenez du lieu via le chat."
              : "Chaque participant règle la livraison du jouet qu'il reçoit. Loopi Plus : frais de service offerts."}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.sunshineMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.35)",
  },
  boxCompact: {
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    color: colors.deep,
  },
  breakdown: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.coral,
    marginTop: 4,
    fontWeight: "600",
  },
  hint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginTop: 4,
    lineHeight: 17,
  },
});
