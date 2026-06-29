import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useState } from "react";
import { InteractionManager } from "react-native";
import { ensureMediaLibraryPermission } from "../lib/mediaLibraryPermission";
import { removeProfileAvatar, uploadProfileAvatar } from "../services/profileService";
import { useAuthStore } from "../stores/authStore";

const PICKER_DELAY_MS = 300;

function runAfterModalDismiss(action: () => void) {
  InteractionManager.runAfterInteractions(() => {
    setTimeout(action, PICKER_DELAY_MS);
  });
}

interface UseProfileAvatarPickerOptions {
  initialAvatarUrl?: string;
  includeCamera?: boolean;
}

export function useProfileAvatarPicker({
  initialAvatarUrl,
  includeCamera = true,
}: UseProfileAvatarPickerOptions) {
  const session = useAuthStore((s) => s.session);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);

  useEffect(() => {
    setAvatarUrl(initialAvatarUrl);
  }, [initialAvatarUrl]);

  const closeSourcePicker = useCallback(() => {
    setSourcePickerVisible(false);
  }, []);

  const uploadFromUri = useCallback(
    async (localUri: string) => {
      if (!session?.user) return;

      setAvatarUrl(localUri);
      setUploading(true);
      setError(null);

      try {
        const updated = await uploadProfileAvatar(session.user.id, localUri);
        setAvatarUrl(updated.avatarUrl);
        await refreshProfile();
      } catch (e) {
        setAvatarUrl(initialAvatarUrl);
        setError(e instanceof Error ? e.message : "Impossible d'envoyer la photo.");
      } finally {
        setUploading(false);
      }
    },
    [initialAvatarUrl, refreshProfile, session?.user]
  );

  const pickFromLibrary = useCallback(async () => {
    const { granted } = await ensureMediaLibraryPermission();
    if (!granted) {
      setError("Autorisez l'accès aux photos pour choisir une image de profil.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled) return;
    await uploadFromUri(result.assets[0].uri);
  }, [uploadFromUri]);

  const pickFromCamera = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      setError("Autorisez l'appareil photo pour prendre une photo de profil.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled) return;
    await uploadFromUri(result.assets[0].uri);
  }, [uploadFromUri]);

  const removeAvatar = useCallback(async () => {
    if (!session?.user) return;

    setUploading(true);
    setError(null);

    try {
      await removeProfileAvatar(session.user.id);
      setAvatarUrl(undefined);
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de supprimer la photo.");
    } finally {
      setUploading(false);
    }
  }, [refreshProfile, session?.user]);

  const pickFromLibraryAfterDismiss = useCallback(() => {
    closeSourcePicker();
    runAfterModalDismiss(() => {
      void pickFromLibrary();
    });
  }, [closeSourcePicker, pickFromLibrary]);

  const pickFromCameraAfterDismiss = useCallback(() => {
    closeSourcePicker();
    runAfterModalDismiss(() => {
      void pickFromCamera();
    });
  }, [closeSourcePicker, pickFromCamera]);

  const removeAvatarAfterDismiss = useCallback(() => {
    closeSourcePicker();
    runAfterModalDismiss(() => {
      void removeAvatar();
    });
  }, [closeSourcePicker, removeAvatar]);

  const handleAvatarPress = useCallback(() => {
    if (!session?.user || uploading) return;
    setSourcePickerVisible(true);
  }, [session?.user, uploading]);

  return {
    avatarUrl,
    uploading,
    error,
    setError,
    handleAvatarPress,
    pickFromLibrary,
    sourcePickerVisible,
    closeSourcePicker,
    pickFromLibraryAfterDismiss,
    pickFromCameraAfterDismiss,
    removeAvatarAfterDismiss,
    includeCamera,
    hasAvatar: !!avatarUrl,
  };
}
