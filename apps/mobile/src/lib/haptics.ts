import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export async function hapticPress(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Appareil sans moteur haptique
  }
}

export async function hapticSuccess(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Appareil sans moteur haptique
  }
}

export async function hapticError(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Appareil sans moteur haptique
  }
}
