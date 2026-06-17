import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ShippingAddress, ShippingAddressInput } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import { ShippingAddressForm } from "./ShippingAddressForm";

interface PaymentAddressSectionProps {
  address: ShippingAddress | null;
  editing: boolean;
  onToggleEdit: () => void;
  addressDraft: ShippingAddressInput;
  onAddressChange: (next: ShippingAddressInput) => void;
}

export function PaymentAddressSection({
  address,
  editing,
  onToggleEdit,
  addressDraft,
  onAddressChange,
}: PaymentAddressSectionProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>Adresse de livraison</Text>
        <Pressable onPress={onToggleEdit} hitSlop={8}>
          <Text style={styles.editLink}>{editing ? "Annuler" : "Modifier"}</Text>
        </Pressable>
      </View>

      {editing || !address ? (
        <ShippingAddressForm value={addressDraft} onChange={onAddressChange} />
      ) : (
        <View style={styles.addressCard}>
          <Text style={styles.name}>{address.fullName}</Text>
          <Text style={styles.line}>{address.addressLine1}</Text>
          {address.addressLine2 ? (
            <Text style={styles.line}>{address.addressLine2}</Text>
          ) : null}
          <Text style={styles.line}>
            {address.postalCode} {address.city}
          </Text>
          <Text style={styles.line}>{address.phone}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { ...text.h3 },
  editLink: {
    ...text.label,
    color: colors.coral,
    fontSize: 14,
  },
  addressCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  name: { ...text.label, fontSize: 15 },
  line: { ...text.body, fontSize: 14 },
});
