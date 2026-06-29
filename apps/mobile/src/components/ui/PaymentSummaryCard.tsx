import { StyleSheet, Text, View } from "react-native";
import { formatPriceEur, type PaymentBreakdown } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface PaymentSummaryCardProps {
  breakdown: PaymentBreakdown;
  itemLabel?: string;
}

function SummaryRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowLabelBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowValueBold]}>{value}</Text>
    </View>
  );
}

export function PaymentSummaryCard({
  breakdown,
  itemLabel = "Valeur estimée du jouet",
}: PaymentSummaryCardProps) {
  const combinedDeliveryEur =
    breakdown.shippingFeeEur + breakdown.serviceFeeEur;
  const savingsEur =
    breakdown.itemValueEur > 0
      ? Math.max(0, Math.round((breakdown.itemValueEur - breakdown.totalEur) * 100) / 100)
      : 0;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Récapitulatif</Text>
      {breakdown.itemValueEur > 0 ? (
        <SummaryRow label={itemLabel} value={formatPriceEur(breakdown.itemValueEur)} />
      ) : null}
      {breakdown.isDon ? (
        !breakdown.handDelivery ? (
          <SummaryRow
            label="Frais de livraison"
            value={formatPriceEur(combinedDeliveryEur)}
          />
        ) : null
      ) : (
        <>
          <SummaryRow
            label="Frais de service Loopi"
            value={formatPriceEur(breakdown.serviceFeeEur)}
          />
          {!breakdown.handDelivery ? (
            <SummaryRow
              label="Frais de livraison"
              value={formatPriceEur(breakdown.shippingFeeEur)}
            />
          ) : null}
        </>
      )}
      <View style={styles.divider} />
      <SummaryRow
        label="Total à payer"
        value={formatPriceEur(breakdown.totalEur)}
        bold
      />
      {savingsEur > 0 ? (
        <Text style={styles.savings}>
          Vous économisez {formatPriceEur(savingsEur)} par rapport à la valeur estimée
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  title: {
    ...text.h2,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  rowLabel: {
    ...text.body,
    flex: 1,
  },
  rowLabelBold: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
  },
  rowValue: {
    ...text.body,
    color: colors.deep,
  },
  rowValueBold: {
    fontFamily: text.h1.fontFamily,
    fontSize: 18,
    color: colors.deep,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  savings: {
    ...text.label,
    fontSize: 13,
    color: colors.mint,
    textAlign: "center",
    marginTop: spacing.xs,
  },
});
