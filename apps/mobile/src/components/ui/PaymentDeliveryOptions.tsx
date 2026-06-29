import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  deliveryMethodLabel,
  formatPriceEur,
  type DeliveryMethod,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export interface ShippingOptionQuote {
  carrier: DeliveryMethod;
  costCents: number;
  costEur: number;
  estimatedDays?: number;
}

const OPTION_LABELS: Partial<Record<DeliveryMethod, string>> = {
  mondial_relay: "Point Relais",
  hand_delivery: "Main propre",
};

interface PaymentDeliveryOptionsProps {
  options: ShippingOptionQuote[];
  selectedCarrier: DeliveryMethod | null;
  onSelect: (carrier: DeliveryMethod) => void;
  loading?: boolean;
}

export function PaymentDeliveryOptions({
  options,
  selectedCarrier,
  onSelect,
  loading,
}: PaymentDeliveryOptionsProps) {
  if (options.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Mode d&apos;envoi</Text>
      {options.map((option) => {
        const active = selectedCarrier === option.carrier;
        const label =
          OPTION_LABELS[option.carrier] ?? deliveryMethodLabel(option.carrier);
        return (
          <Pressable
            key={option.carrier}
            style={[styles.option, active && styles.optionActive]}
            onPress={() => onSelect(option.carrier)}
            disabled={loading}
          >
            <View style={styles.radioOuter}>
              {active ? <View style={styles.radioInner} /> : null}
            </View>
            <View style={styles.textCol}>
              <Text style={[styles.optionTitle, active && styles.optionTitleActive]}>
                {label}
              </Text>
              {option.estimatedDays ? (
                <Text style={styles.optionHint}>{option.estimatedDays} j ouvrés env.</Text>
              ) : null}
            </View>
            <Text style={[styles.price, active && styles.priceActive]}>
              {formatPriceEur(option.costEur)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  title: { ...text.h3, marginBottom: spacing.xs },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    padding: spacing.md,
  },
  optionActive: {
    borderColor: colors.mint,
    backgroundColor: colors.mintMuted,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.mint,
  },
  textCol: { flex: 1 },
  optionTitle: { ...text.label, fontSize: 15 },
  optionTitleActive: { color: colors.deep },
  optionHint: { ...text.caption, fontSize: 11, marginTop: 2 },
  price: { ...text.label, fontSize: 15 },
  priceActive: { color: colors.deep },
});
