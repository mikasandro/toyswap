import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ShippingAddress } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface AddressListCardProps {
  address: ShippingAddress;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault?: () => void;
}

export function AddressListCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
}: AddressListCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.name}>{address.fullName}</Text>
        {address.isDefault ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Par défaut</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.line}>{address.addressLine1}</Text>
      {address.addressLine2 ? <Text style={styles.line}>{address.addressLine2}</Text> : null}
      <Text style={styles.line}>
        {address.postalCode} {address.city}
      </Text>
      <Text style={styles.line}>{address.phone}</Text>

      <View style={styles.actions}>
        <Pressable onPress={onEdit} hitSlop={6}>
          <Text style={styles.actionPrimary}>Modifier</Text>
        </Pressable>
        {!address.isDefault && onSetDefault ? (
          <Pressable onPress={onSetDefault} hitSlop={6}>
            <Text style={styles.actionSecondary}>Définir par défaut</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={onDelete} hitSlop={6}>
          <Text style={styles.actionDanger}>Supprimer</Text>
        </Pressable>
      </View>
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
    gap: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginBottom: 4,
  },
  name: { ...text.label, fontSize: 15, flex: 1 },
  badge: {
    backgroundColor: colors.mintMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    fontWeight: "700",
    color: colors.mint,
  },
  line: { ...text.body, fontSize: 14, color: colors.slate },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  actionPrimary: {
    ...text.label,
    color: colors.coral,
    fontSize: 14,
  },
  actionSecondary: {
    ...text.label,
    color: colors.deep,
    fontSize: 14,
  },
  actionDanger: {
    ...text.label,
    color: colors.error,
    fontSize: 14,
  },
});
