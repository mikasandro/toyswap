import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

export interface MediaLibraryPermissionResult {
  granted: boolean;
  canAskAgain: boolean;
}

/** Android 13+ utilise le sélecteur système sans READ_MEDIA_IMAGES. */
export async function ensureMediaLibraryPermission(): Promise<MediaLibraryPermissionResult> {
  if (Platform.OS === "android") {
    return { granted: true, canAskAgain: true };
  }

  const { status, canAskAgain } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return {
    granted: status === "granted",
    canAskAgain: canAskAgain ?? true,
  };
}
