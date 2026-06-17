import type { ShippingAddressInput } from "@loopi/shared";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from "react-native";
import { fetchMyDefaultShippingAddress } from "../../services/shippingService";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ShippingAddressFormProps {
  value: ShippingAddressInput;
  onChange: (next: ShippingAddressInput) => void;
  disabled?: boolean;
  autoLoad?: boolean;
  initialAddress?: ShippingAddressInput;
  sectionTitle?: string;
}

export const EMPTY_SHIPPING_ADDRESS: ShippingAddressInput = {
  fullName: "",
  phone: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "FR",
};

export function shippingAddressToInput(
  address: {
    fullName: string;
    phone: string;
    email?: string;
    addressLine1: string;
    addressLine2?: string;
    postalCode: string;
    city: string;
    countryCode: string;
  }
): ShippingAddressInput {
  return {
    fullName: address.fullName,
    phone: address.phone,
    email: address.email,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    postalCode: address.postalCode,
    city: address.city,
    countryCode: address.countryCode,
  };
}

export function ShippingAddressForm({
  value,
  onChange,
  disabled,
  autoLoad = true,
  initialAddress,
  sectionTitle = "Adresse d'expédition",
}: ShippingAddressFormProps) {
  const [loading, setLoading] = useState(autoLoad && !initialAddress);

  useEffect(() => {
    if (!autoLoad || initialAddress) {
      setLoading(false);
      return;
    }

    void (async () => {
      try {
        const saved = await fetchMyDefaultShippingAddress();
        if (saved) {
          onChange(shippingAddressToInput(saved));
        } else if (!value.fullName) {
          onChange({ ...EMPTY_SHIPPING_ADDRESS });
        }
      } catch {
        // Échec silencieux : le parent peut afficher son propre message.
      } finally {
        setLoading(false);
      }
    })();
    // Charger une seule fois au montage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initialAddress) {
      onChange(initialAddress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAddress]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.coral} size="small" />
      </View>
    );
  }

  function patch(partial: Partial<ShippingAddressInput>) {
    onChange({ ...value, ...partial });
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionTitle}>{sectionTitle}</Text>
      <Text style={styles.fieldLabel}>Nom complet</Text>
      <TextInput
        style={styles.input}
        value={value.fullName}
        onChangeText={(fullName) => patch({ fullName })}
        placeholder="Prénom Nom"
        editable={!disabled}
      />
      <Text style={styles.fieldLabel}>Téléphone</Text>
      <TextInput
        style={styles.input}
        value={value.phone}
        onChangeText={(phone) => patch({ phone })}
        placeholder="06 12 34 56 78"
        keyboardType="phone-pad"
        editable={!disabled}
      />
      <Text style={styles.fieldLabel}>Adresse</Text>
      <TextInput
        style={styles.input}
        value={value.addressLine1}
        onChangeText={(addressLine1) => patch({ addressLine1 })}
        placeholder="Numéro et rue"
        editable={!disabled}
      />
      <TextInput
        style={styles.input}
        value={value.addressLine2 ?? ""}
        onChangeText={(addressLine2) => patch({ addressLine2 })}
        placeholder="Complément (optionnel)"
        editable={!disabled}
      />
      <View style={styles.row}>
        <View style={styles.postalCol}>
          <Text style={styles.fieldLabel}>Code postal</Text>
          <TextInput
            style={styles.input}
            value={value.postalCode}
            onChangeText={(postalCode) => patch({ postalCode })}
            placeholder="75001"
            keyboardType="number-pad"
            editable={!disabled}
          />
        </View>
        <View style={styles.cityCol}>
          <Text style={styles.fieldLabel}>Ville</Text>
          <TextInput
            style={styles.input}
            value={value.city}
            onChangeText={(city) => patch({ city })}
            placeholder="Paris"
            editable={!disabled}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.sm },
  loading: { paddingVertical: spacing.md, alignItems: "center" },
  sectionTitle: { ...text.label, fontSize: 15, marginBottom: spacing.sm },
  fieldLabel: { ...text.caption, fontSize: 12, color: colors.slate, marginBottom: 4 },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  row: { flexDirection: "row", gap: spacing.sm },
  postalCol: { flex: 0.4 },
  cityCol: { flex: 0.6 },
});
