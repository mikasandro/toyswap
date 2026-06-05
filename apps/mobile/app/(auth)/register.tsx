import { Link, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { useAuthStore } from "../../src/stores/authStore";
import {
  FREE_EXCHANGES_PER_MONTH,
  FREE_PLAN_NAME,
  SERVICE_FEE_FREE_EUR,
  SUBSCRIPTION_NAME,
  SUBSCRIPTION_INTRO_PRICE_EUR,
  SUBSCRIPTION_PRICE_EUR,
  formatPriceEur,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../src/theme/colors";

export default function RegisterScreen() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gdprConsent, setGdprConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleRegister() {
    if (!displayName.trim()) {
      setError("Indique un prénom ou pseudo.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Adresse email invalide.");
      return;
    }
    if (password.length < 8) {
      setError("Mot de passe : 8 caractères minimum.");
      return;
    }
    setError(null);
    try {
      await register({
        email,
        password,
        displayName,
        gdprConsent,
        marketingConsent,
        referralCode: referralCode.trim() || undefined,
      });
      router.replace("/(tabs)/profile");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inscription impossible.");
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.emoji}>🔧</Text>
        <Text style={styles.title}>Supabase requis</Text>
        <Text style={styles.hint}>
          Configurez le fichier <Text style={styles.code}>.env</Text> avant de vous inscrire.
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
        <Text style={styles.subtitle}>Rejoins la communauté de parents</Text>

        <View style={styles.planBox}>
          <Text style={styles.planTitle}>{FREE_PLAN_NAME} — inscription gratuite</Text>
          <Text style={styles.planLine}>
            ✓ {FREE_EXCHANGES_PER_MONTH} échanges/mois · publication & navigation gratuites
          </Text>
          <Text style={styles.planLine}>
            ✓ Frais de service : {formatPriceEur(SERVICE_FEE_FREE_EUR)}/envoi
          </Text>
          <Text style={styles.planPremium}>
            Premium {SUBSCRIPTION_NAME} : {formatPriceEur(SUBSCRIPTION_PRICE_EUR)}/mois · échanges
            illimités
          </Text>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Prénom ou pseudo"
          placeholderTextColor={colors.slate}
          value={displayName}
          onChangeText={setDisplayName}
        />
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
          placeholder="Mot de passe (8+ caractères)"
          placeholderTextColor={colors.slate}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TextInput
          style={styles.input}
          placeholder="Code parrain (optionnel)"
          placeholderTextColor={colors.slate}
          autoCapitalize="characters"
          value={referralCode}
          onChangeText={setReferralCode}
        />
        <Text style={styles.referralHint}>
          Avec un code parrain : 1er mois Premium à {formatPriceEur(SUBSCRIPTION_INTRO_PRICE_EUR)}.
        </Text>

        <View style={styles.consentRow}>
          <Switch value={gdprConsent} onValueChange={setGdprConsent} trackColor={{ true: colors.mint }} />
          <Text style={styles.consentText}>
            J&apos;accepte le traitement de mes données (RGPD) — obligatoire
          </Text>
        </View>
        <View style={styles.consentRow}>
          <Switch
            value={marketingConsent}
            onValueChange={setMarketingConsent}
            trackColor={{ true: colors.mint }}
          />
          <Text style={styles.consentText}>Recevoir des infos et offres (optionnel)</Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.button, (loading || !gdprConsent) && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={loading || !gdprConsent}
        >
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>Créer mon compte</Text>
          )}
        </Pressable>

        <Text style={styles.footer}>
          Déjà inscrit ?{" "}
          <Link href="/(auth)/login" style={styles.link}>
            Se connecter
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
  planBox: {
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 4,
  },
  planTitle: { fontWeight: "800", color: colors.deep, fontSize: 14, marginBottom: 4 },
  planLine: { color: colors.slate, fontSize: 12, lineHeight: 18 },
  planPremium: { color: colors.deep, fontSize: 12, marginTop: 6, fontWeight: "600" },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  referralHint: {
    fontSize: 12,
    color: colors.mint,
    lineHeight: 17,
    marginTop: -4,
  },
  consentRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  consentText: { flex: 1, color: colors.slate, fontSize: 13, lineHeight: 18 },
  button: {
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  error: { color: colors.error, textAlign: "center" },
  footer: { textAlign: "center", color: colors.slate, marginTop: spacing.md },
  link: { color: colors.coral, fontWeight: "700" },
});
