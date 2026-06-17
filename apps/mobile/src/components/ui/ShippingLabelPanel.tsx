import * as Linking from "expo-linking";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { ShippingAddressForm } from "./ShippingAddressForm";
import { ShippingGuideCard } from "./ShippingGuideCard";
import {
  requiresShippingLabel,
  type DeliveryMethod,
  type ExchangeShipment,
  type ShippingAddressInput,
  type ShippingQuote,
} from "@loopi/shared";
import {
  createShippingLabel,
  fetchShippingQuote,
  saveDefaultShippingAddress,
} from "../../services/shippingService";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ShippingLabelPanelProps {
  exchangeId: string;
  deliveryMethod: DeliveryMethod | undefined;
  existingShipment: ExchangeShipment | null;
  disabled?: boolean;
  onLabelCreated: (trackingNumber: string) => void;
}

export function ShippingLabelPanel({
  exchangeId,
  deliveryMethod,
  existingShipment,
  disabled,
  onLabelCreated,
}: ShippingLabelPanelProps) {
  const [address, setAddress] = useState<ShippingAddressInput>({
    fullName: "",
    phone: "",
    email: "",
    addressLine1: "",
    addressLine2: "",
    postalCode: "",
    city: "",
    countryCode: "FR",
  });
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [labelUrl, setLabelUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!requiresShippingLabel(deliveryMethod)) return null;

  const hasLabel =
    existingShipment?.status === "label_created" || !!existingShipment?.labelPdfPath;

  async function handleSaveAddress() {
    setBusy("save");
    setError(null);
    try {
      await saveDefaultShippingAddress(address);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur adresse");
    } finally {
      setBusy(null);
    }
  }

  async function handleQuote() {
    setBusy("quote");
    setError(null);
    try {
      await saveDefaultShippingAddress(address);
      const result = await fetchShippingQuote(exchangeId);
      setQuote(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Devis indisponible");
    } finally {
      setBusy(null);
    }
  }

  async function handleCreateLabel() {
    setBusy("label");
    setError(null);
    try {
      const result = await createShippingLabel(exchangeId);
      setLabelUrl(result.labelUrl);
      onLabelCreated(result.trackingNumber);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Génération impossible");
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Bordereau d&apos;expédition</Text>
      <ShippingGuideCard deliveryMethod={deliveryMethod} />

      {!hasLabel ? (
        <>
          <ShippingAddressForm value={address} onChange={setAddress} disabled={disabled || !!busy} />
          <Pressable
            style={[styles.btn, styles.btnOutline, (disabled || busy) && styles.btnDisabled]}
            disabled={!!disabled || !!busy}
            onPress={() => void handleSaveAddress()}
          >
            {busy === "save" ? (
              <ActivityIndicator color={colors.deep} size="small" />
            ) : (
              <Text style={styles.btnOutlineText}>Enregistrer l&apos;adresse</Text>
            )}
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnMint, (disabled || busy) && styles.btnDisabled]}
            disabled={!!disabled || !!busy}
            onPress={() => void handleQuote()}
          >
            {busy === "quote" ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <Text style={styles.btnText}>
                {quote ? "Devis port disponible" : "Obtenir un devis port"}
              </Text>
            )}
          </Pressable>
          {quote ? (
            <Pressable
              style={[styles.btn, styles.btnEco, (disabled || busy) && styles.btnDisabled]}
              disabled={!!disabled || !!busy}
              onPress={() => void handleCreateLabel()}
            >
              {busy === "label" ? (
                <View style={styles.row}>
                  <ActivityIndicator color={colors.deep} size="small" />
                  <Text style={styles.btnTextDark}>Génération…</Text>
                </View>
              ) : (
                <Text style={styles.btnTextDark}>Générer mon bordereau</Text>
              )}
            </Pressable>
          ) : null}
        </>
      ) : (
        <Text style={styles.success}>
          ✓ Bordereau généré
          {existingShipment?.trackingNumber
            ? ` · suivi ${existingShipment.trackingNumber}`
            : ""}
        </Text>
      )}

      {labelUrl ? (
        <Pressable style={styles.linkBtn} onPress={() => void Linking.openURL(labelUrl)}>
          <Text style={styles.linkText}>Télécharger / imprimer l&apos;étiquette PDF</Text>
        </Pressable>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { ...text.label, fontSize: 15, marginBottom: spacing.sm },
  btn: {
    borderRadius: radius.pill,
    padding: 12,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  btnOutline: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.mint,
  },
  btnMint: { backgroundColor: colors.mint },
  btnEco: { backgroundColor: colors.eco },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: colors.white, fontWeight: "700" },
  btnOutlineText: { color: colors.deep, fontWeight: "700" },
  btnTextDark: { color: colors.deep, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  success: { color: colors.success, fontWeight: "600", marginBottom: spacing.sm },
  linkBtn: {
    alignSelf: "flex-start",
    marginBottom: spacing.sm,
  },
  linkText: {
    ...text.label,
    fontSize: 13,
    color: colors.coral,
    textDecorationLine: "underline",
  },
  error: { color: colors.error, fontSize: 13 },
});
