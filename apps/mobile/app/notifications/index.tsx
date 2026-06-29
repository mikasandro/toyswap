import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NotificationRow } from "../../src/components/ui/NotificationRow";
import {
  deleteNotification,
  fetchNotifications,
  getNotificationRoute,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../src/services/notificationService";
import { useAuthStore } from "../../src/stores/authStore";
import { useNotificationStore } from "../../src/stores/notificationStore";
import { colors, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";
import type { AppNotification } from "@loopi/shared";

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const refreshUnreadCount = useNotificationStore((s) => s.refreshUnreadCount);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchNotifications(userId));
      await refreshUnreadCount(userId);
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : "Impossible de charger les notifications.");
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handlePress(notification: AppNotification) {
    if (!notification.readAt) {
      await markNotificationRead(notification.id);
      await refreshUnreadCount(userId!);
      setItems((prev) =>
        prev.map((n) =>
          n.id === notification.id ? { ...n, readAt: new Date().toISOString() } : n
        )
      );
    }
    const route = getNotificationRoute(notification);
    if (route) router.push(route as never);
  }

  async function handleMarkAllRead() {
    if (!userId) return;
    await markAllNotificationsRead(userId);
    await load();
  }

  async function handleDelete(notification: AppNotification) {
    if (!userId) return;

    const previousItems = items;
    setItems((prev) => prev.filter((n) => n.id !== notification.id));

    try {
      await deleteNotification(notification.id);
      if (!notification.readAt) {
        await refreshUnreadCount(userId);
      }
    } catch (e) {
      setItems(previousItems);
      await refreshUnreadCount(userId);
      setError(
        e instanceof Error ? e.message : "Impossible de supprimer cette notification."
      );
    }
  }

  if (!userId) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={text.body}>Connectez-vous pour voir vos notifications.</Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← Retour</Text>
        </Pressable>
        <Text style={styles.title}>Notifications 🔔</Text>
        {items.some((n) => !n.readAt) ? (
          <Pressable onPress={() => void handleMarkAllRead()}>
            <Text style={styles.markAll}>Tout marquer lu</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.coral} style={styles.loader} />
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>⚠️</Text>
          <Text style={text.h2}>Erreur de chargement</Text>
          <Text style={[text.body, styles.emptyHint]}>{error}</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🔕</Text>
          <Text style={text.h2}>Aucune notification</Text>
          <Text style={[text.body, styles.emptyHint]}>
            Vous serez alerté des demandes d&apos;échange, rappels d&apos;expédition et limites
            gratuites.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              onPress={() => void handlePress(notification)}
              onDelete={() => void handleDelete(notification)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  back: { fontFamily: text.label.fontFamily, color: colors.deep, fontSize: 15 },
  title: { ...text.h2, flex: 1, textAlign: "center" },
  markAll: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.coral,
    fontWeight: "700",
  },
  headerSpacer: { width: 72 },
  loader: { marginTop: spacing.xl },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.md },
  emptyHint: { textAlign: "center", marginTop: spacing.sm, color: colors.slate },
  list: { padding: spacing.md, paddingBottom: 120 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
