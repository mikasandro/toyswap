import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { syncCheckoutSession } from "../../src/services/stripeService";
import { useAuthStore } from "../../src/stores/authStore";
import { SUBSCRIPTION_NAME } from "@loopi/shared";
import { colors, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function SubscriptionSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string }>();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [message, setMessage] = useState("Confirmation de votre abonnement…");

  useEffect(() => {
    (async () => {
      try {
        if (params.session_id) {
          await syncCheckoutSession(params.session_id);
        }
        await refreshProfile();
        setMessage(`${SUBSCRIPTION_NAME} activé ! 🎉`);
        setTimeout(() => router.replace("/(tabs)/profile"), 1500);
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Erreur de confirmation.");
      }
    })();
  }, [params.session_id, refreshProfile, router]);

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
