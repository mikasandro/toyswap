import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  DONATION_DELIVERY_METHODS,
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
  methods?: DeliveryMethod[];
  disabled?: boolean;
}

export function DeliveryMethodPicker({
  value,
  onChange,
  methods = DONATION_DELIVERY_METHODS,
  disabled,
}: DeliveryMethodPickerProps) {
  return (
    <View style={styles.wrap}>
      {methods.map((method) => {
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
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.cloud,
  },
  optionActive: {
    borderColor: colors.coral,
    backgroundColor: "#FFF8F8",
  },
  optionDisabled: { opacity: 0.6 },
  icon: { fontSize: 22, marginTop: 2 },
  textCol: { flex: 1, gap: 2 },
  title: { ...text.label, color: colors.deep },
  titleActive: { color: colors.coral },
  desc: { ...text.caption, color: colors.slate },
  descActive: { color: colors.deep },
});
