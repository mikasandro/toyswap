import { StyleSheet, Text, View } from "react-native";
import type { PaymentBreakdown } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface PaymentPayerNoticeProps {
  breakdown: PaymentBreakdown;
  exchangeTypeLabel: string;
}

export function PaymentPayerNotice({
  breakdown,
  exchangeTypeLabel,
}: PaymentPayerNoticeProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.badge}>{exchangeTypeLabel}</Text>
      <Text style={styles.role}>{breakdown.payerRoleLabel}</Text>
      {breakdown.explanationLines.map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
      {breakdown.counterpartyExplanation ? (
        <Text style={styles.counterparty}>{breakdown.counterpartyExplanation}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.sunshineMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(255, 184, 0, 0.35)",
    gap: spacing.xs,
  },
  badge: {
    ...text.caption,
    color: colors.deep,
    fontWeight: "700",
  },
  role: {
    ...text.label,
    fontSize: 15,
  },
  line: {
    ...text.caption,
    color: colors.slate,
    lineHeight: 18,
  },
  counterparty: {
    ...text.caption,
    color: colors.deep,
    fontWeight: "600",
    marginTop: spacing.xs,
  },
});
