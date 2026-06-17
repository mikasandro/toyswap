import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuthStore } from "../../stores/authStore";
import { redirectAfterAuthenticatedSession } from "../../utils/postAuthRedirect";
import { colors, radius, spacing } from "../../theme/colors";

interface AuthOAuthButtonsProps {
  loading?: boolean;
  disabled?: boolean;
  gdprConsent?: boolean;
  marketingConsent?: boolean;
  onError: (message: string) => void;
}

export function AuthOAuthButtons({
  loading = false,
  disabled = false,
  gdprConsent = false,
  marketingConsent = false,
  onError,
}: AuthOAuthButtonsProps) {
  const router = useRouter();
  const loginWithOAuth = useAuthStore((s) => s.loginWithOAuth);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [oauthBusy, setOauthBusy] = useState(false);
  const busy = loading || disabled || oauthBusy;
  const showSpinner = loading || oauthBusy;

  async function handleOAuth(provider: "google" | "apple") {
    onError("");
    setOauthBusy(true);
    try {
      await loginWithOAuth(provider, {
        gdprConsent: gdprConsent || undefined,
        marketingConsent: marketingConsent || undefined,
      });
      await redirectAfterAuthenticatedSession(router, refreshProfile);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      setOauthBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.googleButton, busy && styles.buttonDisabled]}
        onPress={() => void handleOAuth("google")}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Continuer avec Google"
      >
        {showSpinner ? (
          <ActivityIndicator color={colors.deep} />
        ) : (
          <Text style={styles.googleText}>Continuer avec Google</Text>
        )}
      </Pressable>

      {Platform.OS === "ios" ? (
        <Pressable
          style={[styles.appleButton, busy && styles.buttonDisabled]}
          onPress={() => void handleOAuth("apple")}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Continuer avec Apple"
        >
          <Text style={styles.appleText}>Continuer avec Apple</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  googleButton: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  appleButton: {
    backgroundColor: colors.deep,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.6 },
  googleText: { fontWeight: "700", color: colors.deep, fontSize: 15 },
  appleText: { fontWeight: "700", color: colors.white, fontSize: 15 },
});
