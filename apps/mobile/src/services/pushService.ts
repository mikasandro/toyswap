import Constants from "expo-constants";
import * as Device from "expo-device";
import { isRunningInExpoGo } from "expo";
import { AppState, Platform } from "react-native";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

type NotificationsModule = typeof import("expo-notifications");

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || "";

let notificationsModule: NotificationsModule | null | undefined;
let handlerConfigured = false;
let registrationInFlight: Promise<string | null> | null = null;

const PUSH_TOKEN_TIMEOUT_MS = 12_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/** Remote push is unavailable in Expo Go on Android since SDK 53. */
function canLoadNotificationsModule(): boolean {
  return !(isRunningInExpoGo() && Platform.OS === "android");
}

async function getNotifications(): Promise<NotificationsModule | null> {
  if (!canLoadNotificationsModule()) return null;
  if (notificationsModule !== undefined) return notificationsModule;

  try {
    const Notifications = await import("expo-notifications");
    if (!handlerConfigured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
      handlerConfigured = true;
    }
    notificationsModule = Notifications;
    return Notifications;
  } catch {
    notificationsModule = null;
    return null;
  }
}

function getProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    undefined
  );
}

async function ensureAndroidChannel(Notifications: NotificationsModule) {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Loopi",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF6B6B",
  });
}

export type PushRegistrationStatus = "granted" | "denied" | "unavailable";

export async function getPushRegistrationStatus(): Promise<PushRegistrationStatus> {
  if (!Device.isDevice) return "unavailable";

  const Notifications = await getNotifications();
  if (!Notifications) return "unavailable";

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === "granted") return "granted";
    if (status === "denied") return "denied";
    return "denied";
  } catch {
    return "unavailable";
  }
}

async function registerPushNotificationsInternal(userId: string): Promise<string | null> {
  if (!Device.isDevice) return null;

  const Notifications = await getNotifications();
  if (!Notifications) return null;

  try {
    await ensureAndroidChannel(Notifications);
  } catch {
    return null;
  }

  let finalStatus: NotificationsModule["PermissionStatus"];
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    finalStatus = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
  } catch {
    return null;
  }

  if (finalStatus !== "granted") return null;

  const projectId = getProjectId();
  if (!projectId) {
    console.warn("Push distant : EXPO_PUBLIC_EAS_PROJECT_ID manquant (rappels locaux OK).");
    return null;
  }

  try {
    const token = await withTimeout(
      Notifications.getExpoPushTokenAsync({ projectId }),
      PUSH_TOKEN_TIMEOUT_MS
    );
    if (!token) {
      console.warn("Push token : délai dépassé.");
      return null;
    }
    const pushToken = token.data;

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from("profiles")
        .update({ push_token: pushToken })
        .eq("id", userId);
      if (error) console.warn("Push token non enregistré:", error.message);
    }

    return pushToken;
  } catch (error) {
    console.warn("Impossible d'enregistrer le push token:", error);
    return null;
  }
}

export async function registerPushNotifications(userId: string): Promise<string | null> {
  if (registrationInFlight) return registrationInFlight;

  registrationInFlight = registerPushNotificationsInternal(userId).finally(() => {
    registrationInFlight = null;
  });
  return registrationInFlight;
}

export async function clearPushToken(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from("profiles").update({ push_token: null }).eq("id", userId);
}

export async function scheduleShipmentDeadlineReminders(
  exchangeId: string,
  deadlineAt: Date
): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications) return;

  const id48 = `shipment-${exchangeId}-48h`;
  const id24 = `shipment-${exchangeId}-24h`;

  await Notifications.cancelScheduledNotificationAsync(id48).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(id24).catch(() => {});

  const now = Date.now();
  const deadlineMs = deadlineAt.getTime();
  const trigger48 = deadlineMs - 48 * 60 * 60 * 1000;
  const trigger24 = deadlineMs - 24 * 60 * 60 * 1000;

  if (trigger48 > now) {
    await Notifications.scheduleNotificationAsync({
      identifier: id48,
      content: {
        title: "Rappel expédition (48h)",
        body: "Il vous reste 48h pour expédier votre colis.",
        data: { exchangeId, type: "exchange_shipment_reminder_48h" },
        sound: "default",
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(trigger48) },
    });
  }

  if (trigger24 > now) {
    await Notifications.scheduleNotificationAsync({
      identifier: id24,
      content: {
        title: "Rappel expédition (24h)",
        body: "Il vous reste 24h pour expédier votre colis — dernière chance !",
        data: { exchangeId, type: "exchange_shipment_reminder_24h" },
        sound: "default",
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(trigger24) },
    });
  }
}

export async function cancelShipmentDeadlineReminders(exchangeId: string): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications) return;

  await Notifications.cancelScheduledNotificationAsync(`shipment-${exchangeId}-48h`).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(`shipment-${exchangeId}-24h`).catch(() => {});
}

export function setupNotificationResponseListener(
  onNavigate: (path: string) => void
): () => void {
  let subscription: { remove: () => void } | null = null;
  let cancelled = false;

  void (async () => {
    const Notifications = await getNotifications();
    if (!Notifications || cancelled) return;

    subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        exchangeId?: string;
        type?: string;
      };

      if (data.exchangeId) {
        onNavigate(`/exchange/${data.exchangeId}`);
        return;
      }
      if (data.type === "free_limit_reached") {
        onNavigate("/subscription");
        return;
      }
      onNavigate("/notifications");
    });
  })();

  return () => {
    cancelled = true;
    subscription?.remove();
  };
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function dispatchRemotePush(input: {
  targetUserId: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  if (!apiBaseUrl) return;

  const token = await getAccessToken();
  if (!token) return;

  const url = `${apiBaseUrl.replace(/\/$/, "")}/api/push/send`;
  const payload = JSON.stringify(input);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: payload,
      });
      if (response.ok) return;
    } catch (error) {
      if (attempt === 1) {
        console.warn("Push distant non envoyé:", error);
      }
    }
  }
}

const EXCHANGE_PUSH_TYPES = new Set([
  "exchange_requested",
  "exchange_accepted",
  "exchange_validation_pending",
  "exchange_awaiting_shipment",
  "exchange_shipped",
  "exchange_completed",
  "review_pending",
  "exchange_cancelled",
]);

export async function presentLocalExchangeNotification(input: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications) return;

  const type = typeof input.data?.type === "string" ? input.data.type : "";
  if (!EXCHANGE_PUSH_TYPES.has(type)) return;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        data: input.data ?? {},
        sound: "default",
      },
      trigger: null,
    });
  } catch (error) {
    console.warn("Notification locale non affichée:", error);
  }
}

export function setupPushTokenRefresh(userId: string): () => void {
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void registerPushNotifications(userId);
    }
  });

  return () => subscription.remove();
}
