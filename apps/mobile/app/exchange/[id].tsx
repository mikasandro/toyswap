import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  canInitiateExchange,
  requestExchange,
  validateExchangeMutually,
  submitShipment,
} from "../../src/services/exchangeService";
import { colors, radius, spacing } from "../../src/theme/colors";

const STATUS_LABELS: Record<string, string> = {
  requested: "Demande envoyée",
  accepted: "Acceptée",
  mutually_validated: "Validée",
  awaiting_shipment: "En attente d'envoi (72h)",
  shipped: "Colis expédié",
  received: "Reçu",
  completed: "Terminé ✓",
  cancelled: "Annulé",
};

export default function ExchangeFlowScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [status, setStatus] = useState("requested");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const userId = "00000000-0000-0000-0000-000000000001";

  async function handleInitiate() {
    setLoading(true);
    try {
      const check = await canInitiateExchange(userId);
      if (!check.allowed) {
        setMessage(check.reason ?? "Action impossible");
        return;
      }
      await requestExchange({
        initiatorId: userId,
        recipientId: "00000000-0000-0000-0000-000000000002",
        type: "swap",
        initiatorListingId: "listing-init",
        recipientListingId: "listing-recv",
      });
      setStatus("requested");
      setMessage("Demande d'échange envoyée !");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  async function handleValidate() {
    setLoading(true);
    try {
      await validateExchangeMutually(id!, userId);
      setStatus("awaiting_shipment");
      setMessage("Validation mutuelle OK — 72h pour expédier.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  async function handleShip() {
    setLoading(true);
    try {
      await submitShipment(id!, userId, { trackingNumber: "6A12345678901" });
      setStatus("shipped");
      setMessage("Suivi enregistré !");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.md }}>
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>Statut</Text>
        <Text style={styles.statusValue}>{STATUS_LABELS[status] ?? status}</Text>
      </View>

      <View style={styles.chatPlaceholder}>
        <Text style={styles.chatTitle}>💬 Chat intégré</Text>
        <Text style={styles.chatHint}>
          Messages temps réel via Supabase Realtime — échange #{id}
        </Text>
      </View>

      {message && <Text style={styles.feedback}>{message}</Text>}

      <Pressable style={styles.btn} onPress={handleInitiate} disabled={loading}>
        <Text style={styles.btnText}>Demander l'échange (abonné)</Text>
      </Pressable>
      <Pressable style={[styles.btn, styles.btnMint]} onPress={handleValidate} disabled={loading}>
        <Text style={styles.btnText}>Valider mutuellement</Text>
      </Pressable>
      <Pressable style={[styles.btn, styles.btnEco]} onPress={handleShip} disabled={loading}>
        <Text style={styles.btnTextDark}>Ajouter suivi Colissimo</Text>
      </Pressable>

      {loading && <ActivityIndicator color={colors.coral} style={{ marginTop: spacing.md }} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  statusCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  statusLabel: { color: colors.slate, fontSize: 13 },
  statusValue: { fontSize: 20, fontWeight: "800", color: colors.coral },
  chatPlaceholder: {
    backgroundColor: colors.mint,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  chatTitle: { fontWeight: "800", fontSize: 16 },
  chatHint: { color: colors.deep, marginTop: 4, opacity: 0.8 },
  feedback: { color: colors.success, fontWeight: "600", marginBottom: spacing.sm },
  btn: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    padding: 14,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  btnMint: { backgroundColor: colors.mint },
  btnEco: { backgroundColor: colors.eco },
  btnText: { color: colors.white, fontWeight: "700" },
  btnTextDark: { color: colors.deep, fontWeight: "700" },
});
