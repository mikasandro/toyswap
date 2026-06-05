import type { Provider } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { makeRedirectUri } from "expo-auth-session";
import type { Profile } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { mapProfileRow, PROFILE_SELECT } from "./profileService";

WebBrowser.maybeCompleteAuthSession();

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

function mapAuthError(error: { message?: string; code?: string }): Error {
  const msg = error.message ?? "Erreur d'authentification";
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

async function createSessionFromUrl(url: string) {
  if (!supabase) return;
  const { params, errorCode } = QueryParams.getQueryParams(url);
  if (errorCode) throw new Error(errorCode);
  const { access_token, refresh_token } = params;
  if (!access_token) return;
  const { error } = await supabase.auth.setSession({
    access_token,
    refresh_token,
  });
  if (error) throw mapAuthError(error);
}

/** Connexion Google ou Apple (OAuth Supabase) */
export async function signInWithOAuth(provider: Provider) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase non configuré. Copiez .env.example vers .env.");
  }

  const redirectTo = makeRedirectUri({ scheme: "loopi" });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw mapAuthError(error);
  if (!data.url) throw new Error("Impossible d'ouvrir la connexion OAuth.");

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") {
    throw new Error("Connexion annulée.");
  }
  await createSessionFromUrl(result.url);
  const { data: sessionData } = await supabase.auth.getSession();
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

export function onAuthStateChange(callback: (session: Awaited<ReturnType<typeof getSession>>) => void) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => data.subscription.unsubscribe();
}

export async function fetchCurrentProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_SELECT)
    .eq("id", userId)
    .single();

  if (error || !data) return null;

  return mapProfileRow(data);
}
