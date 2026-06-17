import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  DELIVERY_METHODS,
  type DeliveryMethod,
  deliveryMethodDescription,
  deliveryMethodIcon,
  deliveryMethodLabel,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface DeliveryMethodPickerProps {
  value: DeliveryMethod;
  onChange: (method: DeliveryMethod) => void;
  disabled?: boolean;
}

export function DeliveryMethodPicker({
  value,
  onChange,
  disabled,
}: DeliveryMethodPickerProps) {
  return (
    <View style={styles.wrap}>
      {DELIVERY_METHODS.map((method) => {
        const active = value === method;
        return (
          <Pressable
            key={method}
            style={[styles.option, active && styles.optionActive, disabled && styles.optionDisabled]}
            onPress={() => onChange(method)}
            disabled={disabled}
          >
            <Text style={styles.icon}>{deliveryMethodIcon(method)}</Text>
            <View style={styles.textCol}>
              <Text style={[styles.title, active && styles.titleActive]}>
                {deliveryMethodLabel(method)}
              </Text>
              <Text style={[styles.desc, active && styles.descActive]}>
                {deliveryMethodDescription(method)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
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
  optionDisabled: { opacity: 0.55 },
  icon: { fontSize: 22, marginTop: 2 },
  textCol: { flex: 1 },
  title: { ...text.label, fontSize: 15 },
  titleActive: { color: colors.deep },
  desc: { ...text.caption, fontSize: 12, color: colors.slate, marginTop: 4, lineHeight: 17 },
  descActive: { color: colors.deep },
});
