import type { Provider, AuthChangeEvent, Session } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import type { Profile } from "@loopi/shared";
import { Platform } from "react-native";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
WebBrowser.maybeCompleteAuthSession();

const OAUTH_SESSION_TIMEOUT_MS = 90_000;
const OAUTH_DISMISS_GRACE_MS = 3_000;

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  gdprConsent: boolean;
  marketingConsent: boolean;
  referralCode?: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface OAuthSignInOptions {
  gdprConsent?: boolean;
  marketingConsent?: boolean;
}

export const OAUTH_REDIRECT_URI = Linking.createURL("auth/callback");

function mapOAuthError(errorCode: string, params: Record<string, string>): Error {
  const description = params.error_description ?? params.error ?? errorCode;
  if (
    description.includes("Unsupported provider") ||
    description.includes("provider is not enabled") ||
    description.includes("missing OAuth secret")
  ) {
    return new Error(
      "Google non activé dans Supabase. Ouvrez Authentication → Providers → Google, renseignez Client ID + Secret (Google Cloud), puis Save."
    );
  }
  if (
    errorCode === "400" ||
    description.includes("redirect") ||
    description.includes("Redirect")
  ) {
    return new Error(
      "Redirect URL non autorisée dans Supabase. Ajoutez loopi://** et exp://** dans Authentication → URL Configuration."
    );
  }
  return new Error(description);
}

function extractAuthParamsFromUrl(url: string): Record<string, string> {
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) throw mapOAuthError(errorCode, params);

  const merged = { ...params };
  const hashIndex = url.indexOf("#");
  if (hashIndex >= 0) {
    const hashParams = new URLSearchParams(url.slice(hashIndex + 1));
    hashParams.forEach((value, key) => {
      merged[key] = value;
    });
  }

  return merged;
}

function oauthDisplayName(metadata: Record<string, unknown>): string | null {
  for (const key of ["display_name", "full_name", "name"]) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function oauthAvatarUrl(metadata: Record<string, unknown>): string | null {
  for (const key of ["avatar_url", "picture"]) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

async function syncOAuthUserProfile(
  userId: string,
  metadata: Record<string, unknown>,
  options?: OAuthSignInOptions
) {
  if (!supabase) return;

  const payload: Record<string, unknown> = {};
  const displayName = oauthDisplayName(metadata);
  const avatarUrl = oauthAvatarUrl(metadata);

  if (displayName) payload.display_name = displayName;
  if (avatarUrl) payload.avatar_url = avatarUrl;
  if (options?.gdprConsent) {
    payload.gdpr_consent_at = new Date().toISOString();
    payload.marketing_consent = options.marketingConsent ?? false;
  }

  if (Object.keys(payload).length === 0) return;

  const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
  if (error) throw mapAuthError(error);
}

export async function recordGdprConsent(marketingConsent = false): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase non configuré.");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    throw new Error("Session expirée. Reconnectez-vous.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      gdpr_consent_at: new Date().toISOString(),
      marketing_consent: marketingConsent,
    })
    .eq("id", session.user.id);

  if (error) throw mapAuthError(error);
}

export async function fetchHasGdprConsent(userId: string): Promise<boolean> {
  if (!supabase) return false;

  const { data, error } = await supabase
    .from("profiles")
    .select("gdpr_consent_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw mapAuthError(error);
  return Boolean(data?.gdpr_consent_at);
}

function mapAuthError(error: { message?: string; code?: string }): Error {
  const msg = error.message ?? "Erreur d'authentification";
  if (
    msg.includes("Unsupported provider") ||
    msg.includes("provider is not enabled") ||
    msg.includes("missing OAuth secret") ||
    msg.includes("fournisseur non pris en charge")
  ) {
    return new Error(
      "Google non activé dans Supabase. Ouvrez Authentication → Providers → Google, renseignez Client ID + Secret (Google Cloud), puis Save."
    );
  }
  if (msg.includes("over_email_send_rate_limit") || error.code === "over_email_send_rate_limit") {
    return new Error(
      "Trop de tentatives. Attends 5–10 min ou désactive la confirmation email dans Supabase (Auth → Email)."
    );
  }
  if (msg.includes("User already registered") || msg.includes("already been registered")) {
    return new Error("Cet email est déjà inscrit. Utilise « Se connecter ».");
  }
  if (msg.includes("Unable to validate email") || msg.includes("invalid email")) {
    return new Error("Adresse email invalide. Vérifie le format (ex. prenom@gmail.com).");
  }
  if (msg.includes("Password")) {
    return new Error("Mot de passe trop faible (8 caractères minimum).");
  }
  return new Error(msg);
}

export async function signUp({
  email,
  password,
  displayName,
  gdprConsent,
  marketingConsent,
  referralCode,
}: SignUpInput) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré. Copiez .env.example vers .env.");
  }
  if (!gdprConsent) {
    throw new Error("Le consentement RGPD est obligatoire.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: { display_name: displayName.trim() },
    },
  });
  if (error) throw mapAuthError(error);

  let session = data.session;

  // Sans confirmation email : se reconnecter si la session n'est pas renvoyée
  if (!session && data.user) {
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (signInError) {
      if (signInError.message.includes("Email not confirmed")) {
        throw new Error(
          "Confirme ton email via le lien reçu, ou désactive « Confirm email » dans Supabase → Auth → Email."
        );
      }
      throw mapAuthError(signInError);
    }
    session = signInData.session;
  }

  if (data.user && session) {
    await supabase
      .from("profiles")
      .update({
        display_name: displayName.trim(),
        gdpr_consent_at: new Date().toISOString(),
        marketing_consent: marketingConsent,
      })
      .eq("id", data.user.id);

    if (referralCode?.trim()) {
      const { error: referralError } = await supabase.rpc("apply_referral_code", {
        p_code: referralCode.trim(),
      });
      if (referralError) {
        throw new Error(referralError.message);
      }
    }
  }

  return { user: data.user, session };
}

export async function signIn({ email, password }: SignInInput) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré. Copiez .env.example vers .env.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw mapAuthError(error);
  return data;
}

function isOAuthCallbackUrl(url: string): boolean {
  return url.includes("auth/callback");
}

async function createSessionFromUrl(url: string) {
  if (!supabase) {
    throw new Error("Supabase non configuré.");
  }

  const params = extractAuthParamsFromUrl(url);
  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;

  if (!accessToken) {
    throw new Error("Connexion OAuth incomplète : aucun jeton reçu.");
  }

  if (!refreshToken) {
    throw new Error(
      "Connexion OAuth incomplète : jeton de rafraîchissement manquant. La session ne pourrait pas être conservée."
    );
  }

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error) throw mapAuthError(error);
}

function waitForOAuthCallback(
  authUrl: string,
  redirectTo: string,
  timeoutMs = OAUTH_SESSION_TIMEOUT_MS
): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let dismissGraceId: ReturnType<typeof setTimeout> | undefined;
    let linkingSubscription: { remove: () => void } | undefined;

    const cleanup = () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (dismissGraceId) clearTimeout(dismissGraceId);
      linkingSubscription?.remove();
    };

    const finish = (url: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(url);
    };

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const handleIncomingUrl = (url: string | null) => {
      if (!url || !isOAuthCallbackUrl(url)) return;
      if (__DEV__) {
        console.warn("[OAuth] callback via deep link");
      }
      finish(url);
    };

    linkingSubscription = Linking.addEventListener("url", (event) => {
      handleIncomingUrl(event.url);
    });

    void Linking.getInitialURL().then(handleIncomingUrl);

    timeoutId = setTimeout(() => {
      fail(
        new Error(
          "La connexion Google a expiré. Fermez le navigateur, relancez l'app et réessayez. Sur Expo Go Android, ce flux est parfois instable — un build de dev est recommandé."
        )
      );
    }, timeoutMs);

    void WebBrowser.openAuthSessionAsync(authUrl, redirectTo, {
      showInRecents: true,
    })
      .then((result) => {
        if (settled) return;
        if (__DEV__) {
          console.warn("[OAuth] openAuthSessionAsync result:", result.type);
        }
        if (result.type === "success") {
          finish(result.url);
          return;
        }
        // Custom Tabs Android : le deep link peut arriver après dismiss
        dismissGraceId = setTimeout(() => {
          if (!settled) {
            fail(new Error("Connexion annulée."));
          }
        }, OAUTH_DISMISS_GRACE_MS);
      })
      .catch((error: unknown) => {
        fail(error instanceof Error ? error : new Error("Connexion OAuth impossible."));
      });
  });
}

/** Connexion Google ou Apple (OAuth Supabase) */
export async function signInWithOAuth(provider: Provider, options?: OAuthSignInOptions) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré. Copiez .env.example vers .env.");
  }

  const redirectTo = OAUTH_REDIRECT_URI;
  if (__DEV__) {
    console.warn("[OAuth] redirect URI:", redirectTo);
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error) throw mapAuthError(error);
  if (!data.url) throw new Error("Impossible d'ouvrir la connexion OAuth.");

  if (Platform.OS === "android") {
    try {
      await WebBrowser.coolDownAsync();
    } catch {
      // Session navigateur déjà fermée
    }
  }

  const callbackUrl = await waitForOAuthCallback(data.url, redirectTo);
  await createSessionFromUrl(callbackUrl);

  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (user) {
    await syncOAuthUserProfile(user.id, user.user_metadata ?? {}, options);
  }

  return sessionData;
}

export async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw mapAuthError(error);
}

export async function getSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => data.subscription.unsubscribe();
}

export async function fetchCurrentProfile(userId: string): Promise<Profile | null> {
  const { fetchProfileWithFallback } = await import("./profileService");
  try {
    return await fetchProfileWithFallback(userId);
  } catch {
    return null;
  }
}
