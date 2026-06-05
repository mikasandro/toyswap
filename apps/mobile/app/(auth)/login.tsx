import { Link, useRouter } from "expo-router";
import { useState } from "react";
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
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useAuthStore } from "../../src/stores/authStore";
import { colors, radius, spacing } from "../../src/theme/colors";

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const loginWithOAuth = useAuthStore((s) => s.loginWithOAuth);
  const loading = useAuthStore((s) => s.loading);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleOAuth(provider: "google" | "apple") {
    setError(null);
    try {
      await loginWithOAuth(provider);
      router.replace("/(tabs)/profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    }
  }

  async function handleLogin() {
    setError(null);
    try {
      await login({ email, password });
      router.replace("/(tabs)/profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.emoji}>🔧</Text>
        <Text style={styles.title}>Supabase requis</Text>
        <Text style={styles.hint}>
          Copiez{" "}
          <Text style={styles.code}>.env.example</Text> vers{" "}
          <Text style={styles.code}>.env</Text> et renseignez vos clés Supabase.
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>🧸 Loopi</Text>
        <Text style={styles.subtitle}>Content de te revoir !</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.slate}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Mot de passe"
          placeholderTextColor={colors.slate}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>Se connecter</Text>
          )}
        </Pressable>

        <Text style={styles.or}>ou continuer avec</Text>
        <View style={styles.oauthRow}>
          <Pressable
            style={[styles.oauthButton, loading && styles.buttonDisabled]}
            onPress={() => handleOAuth("google")}
            disabled={loading}
          >
            <Text style={styles.oauthText}>Google</Text>
          </Pressable>
          <Pressable
            style={[styles.oauthButton, loading && styles.buttonDisabled]}
            onPress={() => handleOAuth("apple")}
            disabled={loading}
          >
            <Text style={styles.oauthText}>Apple</Text>
          </Pressable>
        </View>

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
  emoji: { fontSize: 48, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.deep },
  hint: { marginTop: spacing.sm, textAlign: "center", color: colors.slate, lineHeight: 22 },
  code: { fontWeight: "700", color: colors.coral },
  logo: { fontSize: 28, fontWeight: "900", color: colors.deep, textAlign: "center" },
  subtitle: { textAlign: "center", color: colors.slate, marginBottom: spacing.md },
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
    marginTop: spacing.md,
  },
  oauthRow: { flexDirection: "row", gap: spacing.sm },
  oauthButton: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  oauthText: { fontWeight: "700", color: colors.deep, fontSize: 14 },
  error: { color: colors.error, textAlign: "center" },
  footer: { textAlign: "center", color: colors.slate, marginTop: spacing.md },
  link: { color: colors.coral, fontWeight: "700" },
});
