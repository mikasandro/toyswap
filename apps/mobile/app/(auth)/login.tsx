import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AuthBrandHeader } from "../../src/components/ui/AuthBrandHeader";
import { AuthOAuthButtons } from "../../src/components/ui/AuthOAuthButtons";
import { PasswordInput } from "../../src/components/ui/PasswordInput";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useAuthStore } from "../../src/stores/authStore";
import { redirectAfterAuthenticatedSession } from "../../src/utils/postAuthRedirect";
import { colors, radius, spacing } from "../../src/theme/colors";

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const loading = useAuthStore((s) => s.loading);
  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialized || !session?.user) return;
    void redirectAfterAuthenticatedSession(router, refreshProfile);
  }, [initialized, session?.user, router, refreshProfile]);

  async function handleLogin() {
    setError(null);
    try {
      await login({ email, password });
      await redirectAfterAuthenticatedSession(router, refreshProfile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.setupEmoji}>🔧</Text>
        <Text style={styles.title}>Supabase requis</Text>
        <Text style={styles.hint}>
          Copiez{" "}
          <Text style={styles.code}>.env.example</Text> vers{" "}
          <Text style={styles.code}>.env</Text> et renseignez vos clés Supabase.
        </Text>
      </View>
    );
  }

  if (!initialized) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <AuthBrandHeader subtitle="Connecte-toi à ton compte" />

        <AuthOAuthButtons
          loading={loading}
          onError={(message) => setError(message || null)}
        />

        <Text style={styles.or}>ou avec email</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.slate}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <PasswordInput
          placeholder="Mot de passe"
          value={password}
          onChangeText={setPassword}
          autoComplete="password"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={() => void handleLogin()}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>Se connecter</Text>
          )}
        </Pressable>

        <Text style={styles.footer}>
          Pas encore de compte ?{" "}
          <Link href="/(auth)/register" style={styles.link}>
            S&apos;inscrire
          </Link>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: spacing.lg, gap: spacing.md },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: spacing.lg },
  setupEmoji: { fontSize: 48, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.deep },
  hint: { marginTop: spacing.sm, textAlign: "center", color: colors.slate, lineHeight: 22 },
  code: { fontWeight: "700", color: colors.coral },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  button: {
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  or: {
    textAlign: "center",
    color: colors.slateLight,
    fontSize: 13,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  error: { color: colors.error, textAlign: "center" },
  footer: { textAlign: "center", color: colors.slate, marginTop: spacing.md },
  link: { color: colors.coral, fontWeight: "700" },
});
