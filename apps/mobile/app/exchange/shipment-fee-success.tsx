import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { submitShipment } from "../../src/services/exchangeService";
import {
  consumePendingShipment,
  syncServiceFeeSession,
} from "../../src/services/stripeService";
import { useAuthStore } from "../../src/stores/authStore";
import { colors, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function ShipmentFeeSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ exchange_id?: string; session_id?: string }>();
  const session = useAuthStore((s) => s.session);
  const [message, setMessage] = useState("Confirmation du paiement…");

  useEffect(() => {
    (async () => {
      try {
        const exchangeId = params.exchange_id;
        const sessionId = params.session_id;
        const userId = session?.user?.id;

        if (!exchangeId || !sessionId || !userId) {
          throw new Error("Paramètres de paiement manquants.");
        }

        await syncServiceFeeSession(sessionId);

        const pending = await consumePendingShipment(exchangeId);
        if (pending?.trackingNumber) {
          await submitShipment(exchangeId, userId, { trackingNumber: pending.trackingNumber });
          setMessage("Frais réglés — envoi confirmé ! 📦");
        } else {
          setMessage("Frais de service réglés ! Vous pouvez confirmer l'envoi.");
        }

        setTimeout(() => router.replace(`/exchange/${exchangeId}`), 1500);
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Erreur de confirmation.");
      }
    })();
  }, [params.exchange_id, params.session_id, router, session?.user?.id]);

  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.coral} size="large" />
      <Text style={[text.h2, styles.text]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.white,
  },
  text: { marginTop: spacing.lg, textAlign: "center" },
});
