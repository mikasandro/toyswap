import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EMPTY_SHIPPING_ADDRESS,
  ShippingAddressForm,
  shippingAddressToInput,
} from "../../../src/components/ui/ShippingAddressForm";
import {
  createShippingAddress,
  fetchMyShippingAddresses,
  setDefaultShippingAddress,
  updateShippingAddress,
} from "../../../src/services/shippingService";
import { useAuthStore } from "../../../src/stores/authStore";
import { formatShippingAddressError } from "../../../src/utils/errors";
import { colors, radius, spacing } from "../../../src/theme/colors";
import { text } from "../../../src/theme/typography";
import type { ShippingAddressInput } from "@loopi/shared";

function isAddressComplete(input: ShippingAddressInput): boolean {
  return (
    input.fullName.trim().length > 0 &&
    input.phone.trim().length > 0 &&
    input.addressLine1.trim().length > 0 &&
    input.postalCode.trim().length > 0 &&
    input.city.trim().length > 0
  );
}

export default function AddressFormScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const isCreate = params.mode === "create" || !params.id;

  const [draft, setDraft] = useState<ShippingAddressInput>(EMPTY_SHIPPING_ADDRESS);
  const [makeDefault, setMakeDefault] = useState(true);
  const [isCurrentDefault, setIsCurrentDefault] = useState(false);
  const [loading, setLoading] = useState(!isCreate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialAddress = useMemo(() => {
    if (isCreate) return EMPTY_SHIPPING_ADDRESS;
    return undefined;
  }, [isCreate]);

  useEffect(() => {
    if (isCreate) {
      setMakeDefault(true);
      return;
    }

    void (async () => {
      setLoading(true);
      try {
        const addresses = await fetchMyShippingAddresses();
        const current = addresses.find((item) => item.id === params.id);
        if (!current) {
          setError("Adresse introuvable.");
          return;
        }
        setDraft(shippingAddressToInput(current));
        setMakeDefault(current.isDefault);
        setIsCurrentDefault(current.isDefault);
      } catch (e) {
        setError(formatShippingAddressError(e).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [isCreate, params.id]);

  async function handleSave() {
    if (!isAddressComplete(draft)) {
      setError("Complétez tous les champs obligatoires.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isCreate) {
        await createShippingAddress(draft, { isDefault: makeDefault });
      } else {
        const updated = await updateShippingAddress(params.id!, draft);
        if (makeDefault && !updated.isDefault) {
          await setDefaultShippingAddress(params.id!);
        }
      }
      await refreshProfile();
      router.back();
    } catch (e) {
      setError(formatShippingAddressError(e).message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.coral} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <Pressable onPress={() => router.back()} hitSlop={8}>
        <Text style={styles.back}>← Retour</Text>
      </Pressable>

      <Text style={styles.title}>{isCreate ? "Ajouter une adresse" : "Modifier l'adresse"}</Text>
      <Text style={styles.subtitle}>
        Ces informations servent à la livraison et au calcul des distances.
      </Text>

      <ShippingAddressForm
        value={draft}
        onChange={setDraft}
        autoLoad={false}
        initialAddress={initialAddress}
        sectionTitle="Adresse"
        disabled={saving}
      />

      <View style={styles.defaultRow}>
        <Text style={styles.defaultLabel}>Définir comme adresse par défaut</Text>
        <Switch
          value={makeDefault}
          onValueChange={setMakeDefault}
          disabled={isCurrentDefault}
          trackColor={{ false: colors.border, true: colors.coral }}
          thumbColor={colors.white}
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.saveBtn, (saving || !isAddressComplete(draft)) && styles.saveBtnDisabled]}
        onPress={() => void handleSave()}
        disabled={saving || !isAddressComplete(draft)}
      >
        {saving ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.saveBtnText}>Enregistrer</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cloud },
  content: { padding: spacing.md },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  back: { ...text.label, color: colors.coral, marginBottom: spacing.md },
  title: { ...text.h1, color: colors.deep, marginBottom: 4 },
  subtitle: { ...text.body, color: colors.slate, marginBottom: spacing.lg },
  defaultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  defaultLabel: { ...text.label, flex: 1, marginRight: spacing.sm },
  error: { color: colors.error, marginBottom: spacing.sm },
  saveBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { ...text.label, color: colors.white, fontSize: 16 },
});
