import { useRouter } from "expo-router";

import { useEffect, useState } from "react";

import {

  ActivityIndicator,

  Pressable,

  ScrollView,

  StyleSheet,

  Text,

  TextInput,

  View,

} from "react-native";

import { ProfileAvatar } from "../../src/components/ui/ProfileAvatar";

import { CityPicker } from "../../src/components/ui/CityPicker";

import { useProfileAvatarPicker } from "../../src/hooks/useProfileAvatarPicker";

import { isSupabaseConfigured } from "../../src/lib/supabase";

import { communeFromProfile, type Commune } from "../../src/services/communeService";

import { detectNearestCity } from "../../src/services/locationService";

import { updateProfile } from "../../src/services/profileService";

import { useAuthStore } from "../../src/stores/authStore";

import { colors, radius, spacing } from "../../src/theme/colors";



export default function EditProfileScreen() {

  const router = useRouter();

  const profile = useAuthStore((s) => s.profile);

  const session = useAuthStore((s) => s.session);

  const refreshProfile = useAuthStore((s) => s.refreshProfile);



  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");

  const [selectedCity, setSelectedCity] = useState<Commune | null>(null);

  const [bio, setBio] = useState("");

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [success, setSuccess] = useState(false);



  const {

    avatarUrl,

    uploading: avatarUploading,

    error: avatarError,

    setError: setAvatarError,

    handleAvatarPress,

  } = useProfileAvatarPicker({

    initialAvatarUrl: profile?.avatarUrl,

  });



  useEffect(() => {

    if (profile) {

      setDisplayName(profile.displayName);

      setSelectedCity(communeFromProfile(profile));

    }

  }, [profile]);



  async function handleSave() {

    if (!session?.user) return;

    if (!isSupabaseConfigured) {

      setError("Configurez Supabase pour enregistrer votre profil.");

      return;

    }

    if (displayName.trim().length < 2) {

      setError("Le pseudo doit faire au moins 2 caractères.");

      return;

    }

    if (!selectedCity) {

      setError("Choisissez votre ville dans la liste — pas de saisie libre.");

      return;

    }



    setSaving(true);

    setError(null);

    setSuccess(false);

    try {

      await updateProfile(session.user.id, {

        displayName: displayName.trim(),

        city: selectedCity.name,

        postalCode: selectedCity.postalCode,

        latitude: selectedCity.latitude,

        longitude: selectedCity.longitude,

        geolocationEnabled: true,

        bio: bio.trim(),

      });

      await refreshProfile();

      setSuccess(true);

      setTimeout(() => router.back(), 800);

    } catch (e) {

      setError(e instanceof Error ? e.message : "Erreur enregistrement");

    } finally {

      setSaving(false);

    }

  }



  const displayError = error ?? avatarError;



  return (

    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      <View style={styles.avatarSection}>

        <Pressable

          onPress={() => {

            setAvatarError(null);

            handleAvatarPress();

          }}

          disabled={avatarUploading}

          style={styles.avatarPressable}

        >

          <ProfileAvatar avatarUrl={avatarUrl} size={104} fallbackEmoji="👤" />

          {avatarUploading ? (

            <View style={styles.avatarOverlay}>

              <ActivityIndicator color={colors.white} />

            </View>

          ) : (

            <View style={styles.avatarBadge}>

              <Text style={styles.avatarBadgeText}>📷</Text>

            </View>

          )}

        </Pressable>

        <Text style={styles.avatarHint}>Appuyez pour ajouter ou changer votre photo</Text>

      </View>



      <Text style={styles.label}>Pseudo / prénom</Text>

      <TextInput

        style={styles.input}

        value={displayName}

        onChangeText={setDisplayName}

        placeholder="Ex. Sophie"

        placeholderTextColor={colors.slate}

      />



      <Text style={styles.label}>Ville</Text>

      <Text style={styles.cityHelp}>

        Toutes les communes de France : tapez « Aubagne », faites défiler et touchez la bonne ligne.

      </Text>

      <CityPicker

        value={selectedCity}

        onChange={setSelectedCity}

        onDetectCity={detectNearestCity}

      />



      <Text style={styles.label}>Bio (optionnel)</Text>

      <TextInput

        style={[styles.input, styles.textArea]}

        value={bio}

        onChangeText={setBio}

        placeholder="Quelques mots pour inspirer confiance…"

        placeholderTextColor={colors.slate}

        multiline

      />



      {displayError ? <Text style={styles.error}>{displayError}</Text> : null}

      {success ? <Text style={styles.success}>Profil enregistré ✓</Text> : null}



      <Pressable style={[styles.button, saving && styles.buttonDisabled]} onPress={handleSave} disabled={saving}>

        {saving ? (

          <ActivityIndicator color={colors.white} />

        ) : (

          <Text style={styles.buttonText}>Enregistrer</Text>

        )}

      </Pressable>

    </ScrollView>

  );

}



const styles = StyleSheet.create({

  container: { flex: 1 },

  content: { padding: spacing.md, paddingBottom: spacing.xl },

  avatarSection: {

    alignItems: "center",

    marginBottom: spacing.lg,

  },

  avatarPressable: {

    position: "relative",

  },

  avatarOverlay: {

    position: "absolute",

    top: 4,

    left: 4,

    right: 4,

    bottom: 4,

    alignItems: "center",

    justifyContent: "center",

    backgroundColor: "rgba(45, 52, 54, 0.35)",

    borderRadius: 999,

  },

  avatarBadge: {

    position: "absolute",

    right: 0,

    bottom: 0,

    width: 34,

    height: 34,

    borderRadius: 17,

    backgroundColor: colors.coral,

    alignItems: "center",

    justifyContent: "center",

    borderWidth: 2,

    borderColor: colors.white,

  },

  avatarBadgeText: { fontSize: 16 },

  avatarHint: {

    marginTop: spacing.sm,

    fontSize: 13,

    color: colors.slate,

    textAlign: "center",

  },

  label: { fontWeight: "700", color: colors.deep, marginTop: spacing.md, marginBottom: spacing.sm },

  cityHelp: {

    fontSize: 13,

    color: colors.slate,

    marginBottom: spacing.sm,

    lineHeight: 18,

  },

  input: {

    backgroundColor: colors.white,

    borderRadius: radius.md,

    padding: spacing.md,

    borderWidth: 1,

    borderColor: "#E8ECF0",

    fontSize: 16,

  },

  textArea: { minHeight: 90, textAlignVertical: "top" },

  error: { color: colors.error, marginTop: spacing.md },

  success: { color: colors.success, marginTop: spacing.md, fontWeight: "700" },

  button: {

    marginTop: spacing.lg,

    backgroundColor: colors.coral,

    borderRadius: radius.md,

    padding: spacing.md,

    alignItems: "center",

  },

  buttonDisabled: { opacity: 0.7 },

  buttonText: { color: colors.white, fontWeight: "800", fontSize: 16 },

});

