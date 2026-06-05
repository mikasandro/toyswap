export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
}

export interface ExpoPushTicket {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

export async function sendExpoPush(messages: ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
  if (messages.length === 0) return [];

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
  });

  const payload = (await response.json()) as { data?: ExpoPushTicket[]; errors?: unknown[] };
  if (!response.ok) {
    throw new Error(`Expo Push API error: ${response.status}`);
  }

  return payload.data ?? [];
}

export async function sendExpoPushToUser(
  pushToken: string | null | undefined,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<boolean> {
  if (!pushToken?.startsWith("ExponentPushToken[")) return false;

  const [ticket] = await sendExpoPush([
    {
      to: pushToken,
      title,
      body,
      data,
      sound: "default",
    },
  ]);

  return ticket?.status === "ok";
}
