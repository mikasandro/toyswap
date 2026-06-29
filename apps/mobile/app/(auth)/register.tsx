import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { AuthBrandHeader } from "../../src/components/ui/AuthBrandHeader";
import { AuthOAuthButtons } from "../../src/components/ui/AuthOAuthButtons";
import { PasswordInput } from "../../src/components/ui/PasswordInput";
import {
  EMPTY_SHIPPING_ADDRESS,
  ShippingAddressForm,
} from "../../src/components/ui/ShippingAddressForm";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { recordGdprConsent } from "../../src/services/authService";
import { createShippingAddress } from "../../src/services/shippingService";
import { useAuthStore } from "../../src/stores/authStore";
import { REFERRAL_SIGNUP_BONUS_SLOTS } from "@loopi/shared";
import type { ShippingAddressInput } from "@loopi/shared";
import {
  isAddressComplete,
  redirectAfterAuthenticatedSession,
  saveOptionalAddressAndRefresh,
} from "../../src/utils/postAuthRedirect";
import { colors, radius, spacing } from "../../src/theme/colors";

type RegisterStep = 1 | 2;

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ step?: string; oauth?: string; needsGdpr?: string }>();
  const register = useAuthStore((s) => s.register);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const loading = useAuthStore((s) => s.loading);
  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);

  const isOAuthOnboarding = params.oauth === "1";
  const needsGdprConsent = params.needsGdpr === "1";
  const initialStep: RegisterStep =
    isOAuthOnboarding || params.step === "2" ? 2 : 1;

  const [step, setStep] = useState<RegisterStep>(initialStep);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [gdprConsent, setGdprConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [addressDraft, setAddressDraft] = useState<ShippingAddressInput>(EMPTY_SHIPPING_ADDRESS);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (!initialized) return;
    if (isOAuthOnboarding && !session?.user) {
      router.replace("/(auth)/login");
    }
  }, [initialized, isOAuthOnboarding, session?.user, router]);

  useEffect(() => {
    if (!initialized || !session?.user || isOAuthOnboarding) return;
    void redirectAfterAuthenticatedSession(router, refreshProfile);
  }, [initialized, session?.user, isOAuthOnboarding, router, refreshProfile]);

  useEffect(() => {
    if (step === 2 && displayName.trim()) {
      setAddressDraft((prev) =>
        prev.fullName.trim() ? prev : { ...prev, fullName: displayName.trim() }
      );
    }
  }, [step, displayName]);

  useEffect(() => {
    if (!isOAuthOnboarding || !session?.user) return;

    const metadata = session.user.user_metadata ?? {};
    const oauthName =
      (typeof metadata.full_name === "string" && metadata.full_name) ||
      (typeof metadata.name === "string" && metadata.name) ||
      (typeof metadata.display_name === "string" && metadata.display_name) ||
      "";

    if (oauthName.trim()) {
      setDisplayName(oauthName.trim());
      setAddressDraft((prev) =>
        prev.fullName.trim() ? prev : { ...prev, fullName: oauthName.trim() }
      );
    }
  }, [isOAuthOnboarding, session?.user]);

  const stepLabel = useMemo(() => {
    if (isOAuthOnboarding) return "Étape 2/2";
    return step === 1 ? "Étape 1/2" : "Étape 2/2";
  }, [isOAuthOnboarding, step]);

  const subtitle = useMemo(() => {
    if (step === 1) return "Rejoins la communauté de parents";
    return "Ajoute ton adresse pour la livraison et voir les distances sur les annonces.";
  }, [step]);

  function validateStep1(): string | null {
    if (!displayName.trim()) return "Indique un prénom ou pseudo.";
    if (!email.trim() || !email.includes("@")) return "Adresse email invalide.";
    if (password.length < 8) return "Mot de passe : 8 caractères minimum.";
    if (password !== confirmPassword) return "Les mots de passe ne correspondent pas.";
    if (!gdprConsent) return "Le consentement RGPD est obligatoire.";
    return null;
  }

  function handleContinue() {
    const validationError = validateStep1();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setAddressDraft((prev) => ({ ...prev, fullName: displayName.trim() }));
    setStep(2);
  }

  async function finishRegistration(saveAddress: boolean) {
    setError(null);
    setFinishing(true);
    try {
      if (!isOAuthOnboarding) {
        await register({
          email,
          password,
          displayName,
          gdprConsent,
          marketingConsent,
          referralCode: referralCode.trim() || undefined,
        });
      }

      if (saveAddress && isAddressComplete(addressDraft)) {
        await saveOptionalAddressAndRefresh(addressDraft, refreshProfile);
      } else {
        await refreshProfile();
      }

      router.replace("/(tabs)/search");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inscription impossible.");
    } finally {
      setFinishing(false);
    }
  }

  async function handleFinish() {
    if (!isAddressComplete(addressDraft)) {
      setError("Complétez tous les champs obligatoires ou passez cette étape.");
      return;
    }
    await finishRegistration(true);
  }

  async function handleSkip() {
    if (isOAuthOnboarding) {
      await handleOAuthSkip();
      return;
    }
    await finishRegistration(false);
  }

  const oauthStepBlocked = isOAuthOnboarding && needsGdprConsent && !gdprConsent;

  async function ensureOAuthGdprRecorded(): Promise<boolean> {
    if (!isOAuthOnboarding || !needsGdprConsent) return true;
    if (!gdprConsent) {
      setError("Le consentement RGPD est obligatoire.");
      return false;
    }
    await recordGdprConsent(marketingConsent);
    await refreshProfile();
    return true;
  }

  async function handleOAuthFinish() {
    setFinishing(true);
    setError(null);
    try {
      const gdprOk = await ensureOAuthGdprRecorded();
      if (!gdprOk) return;

      if (isAddressComplete(addressDraft)) {
        await createShippingAddress(addressDraft, { isDefault: true });
        await refreshProfile();
      }
      router.replace("/(tabs)/search");
    } catch (e) {
      if (needsGdprConsent) {
        setError(e instanceof Error ? e.message : "Impossible d'enregistrer le consentement.");
        return;
      }
      Alert.alert(
        "Adresse non enregistrée",
        e instanceof Error ? e.message : "Ajoutez votre adresse depuis Profil → Mes adresses."
      );
      router.replace("/(tabs)/search");
    } finally {
      setFinishing(false);
    }
  }

  async function handleOAuthSkip() {
    setError(null);
    setFinishing(true);
    try {
      const gdprOk = await ensureOAuthGdprRecorded();
      if (!gdprOk) return;
      router.replace("/(tabs)/search");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'enregistrer le consentement.");
    } finally {
      setFinishing(false);
    }
  }

  const busy = loading || finishing;

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.setupEmoji}>🔧</Text>
        <Text style={styles.title}>Supabase requis</Text>
        <Text style={styles.hint}>
          Configurez le fichier <Text style={styles.code}>.env</Text> avant de vous inscrire.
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
        <AuthBrandHeader subtitle={subtitle} stepLabel={stepLabel} />

        {step === 1 ? (
          <>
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

            <AuthOAuthButtons
              loading={loading}
              disabled={!gdprConsent}
              gdprConsent={gdprConsent}
              marketingConsent={marketingConsent}
              onError={(message) => setError(message || null)}
            />

            <Text style={styles.or}>ou s&apos;inscrire par email</Text>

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
            <PasswordInput
              placeholder="Mot de passe (8+ caractères)"
              value={password}
              onChangeText={setPassword}
              autoComplete="password-new"
            />
            <PasswordInput
              placeholder="Confirmer le mot de passe"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              autoComplete="password-new"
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
              Avec un code parrain : +{REFERRAL_SIGNUP_BONUS_SLOTS} don reçu offert à l&apos;inscription.
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.button, !gdprConsent && styles.buttonDisabled]}
              onPress={handleContinue}
              disabled={!gdprConsent}
            >
              <Text style={styles.buttonText}>Continuer</Text>
            </Pressable>

            <Text style={styles.footer}>
              Déjà inscrit ?{" "}
              <Link href="/(auth)/login" style={styles.link}>
                Se connecter
              </Link>
            </Text>
          </>
        ) : (
          <>
            {!isOAuthOnboarding ? (
              <Pressable onPress={() => setStep(1)} hitSlop={8}>
                <Text style={styles.backLink}>← Retour</Text>
              </Pressable>
            ) : null}

            {isOAuthOnboarding && needsGdprConsent ? (
              <>
                <View style={styles.consentRow}>
                  <Switch
                    value={gdprConsent}
                    onValueChange={setGdprConsent}
                    trackColor={{ true: colors.mint }}
                  />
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
              </>
            ) : null}

            <ShippingAddressForm
              value={addressDraft}
              onChange={setAddressDraft}
              autoLoad={false}
              sectionTitle="Adresse de livraison"
              disabled={busy}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.button, (busy || oauthStepBlocked) && styles.buttonDisabled]}
              onPress={() => void (isOAuthOnboarding ? handleOAuthFinish() : handleFinish())}
              disabled={busy || oauthStepBlocked}
            >
              {busy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.buttonText}>Terminer</Text>
              )}
            </Pressable>

            <Pressable
              style={[styles.skipButton, (busy || oauthStepBlocked) && styles.buttonDisabled]}
              onPress={() => void handleSkip()}
              disabled={busy || oauthStepBlocked}
            >
              <Text style={styles.skipButtonText}>Passer cette étape</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: spacing.lg },
  setupEmoji: { fontSize: 48, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.deep },
  hint: { marginTop: spacing.sm, textAlign: "center", color: colors.slate, lineHeight: 22 },
  code: { fontWeight: "700", color: colors.coral },
  or: {
    textAlign: "center",
    color: colors.slateLight,
    fontSize: 13,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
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
  backLink: { color: colors.coral, fontWeight: "700", marginBottom: spacing.xs },
  button: {
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  skipButton: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  skipButtonText: { color: colors.deep, fontWeight: "700", fontSize: 15 },
  error: { color: colors.error, textAlign: "center" },
  footer: { textAlign: "center", color: colors.slate, marginTop: spacing.md },
  link: { color: colors.coral, fontWeight: "700" },
});
