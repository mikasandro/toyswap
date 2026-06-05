import { Platform } from "react-native";

const memoryStore = new Map<string, string>();

async function getAsyncStorage() {
  if (Platform.OS !== "ios" && Platform.OS !== "android") {
    return null;
  }
  try {
    const mod = await import("@react-native-async-storage/async-storage");
    return mod.default;
  } catch {
    return null;
  }
}

export async function setStorageItem(key: string, value: string): Promise<void> {
  const storage = await getAsyncStorage();
  if (storage) {
    try {
      await storage.setItem(key, value);
      return;
    } catch {
      /* fallback memory */
    }
  }
  memoryStore.set(key, value);
}

export async function getStorageItem(key: string): Promise<string | null> {
  const storage = await getAsyncStorage();
  if (storage) {
    try {
      return await storage.getItem(key);
    } catch {
      /* fallback memory */
    }
  }
  return memoryStore.get(key) ?? null;
}

export async function removeStorageItem(key: string): Promise<void> {
  const storage = await getAsyncStorage();
  if (storage) {
    try {
      await storage.removeItem(key);
      return;
    } catch {
      /* fallback memory */
    }
  }
  memoryStore.delete(key);
}
