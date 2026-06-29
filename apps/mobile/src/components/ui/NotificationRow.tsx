import { Pressable, StyleSheet, Text, View } from "react-native";
import type { AppNotification } from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface NotificationRowProps {
  notification: AppNotification;
  onPress: () => void;
  onDelete?: () => void;
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function NotificationRow({ notification, onPress, onDelete }: NotificationRowProps) {
  const unread = !notification.readAt;

  return (
    <View style={[styles.row, unread && styles.rowUnread]}>
      <Pressable style={styles.mainPressable} onPress={onPress}>
        <View style={styles.iconWrap}>
          <Text style={styles.icon}>{unread ? "🔔" : "📬"}</Text>
        </View>
        <View style={styles.content}>
          <Text style={[styles.title, unread && styles.titleUnread]}>{notification.title}</Text>
          <Text style={styles.body} numberOfLines={2}>
            {notification.body}
          </Text>
          <Text style={styles.time}>{formatWhen(notification.createdAt)}</Text>
        </View>
        {unread ? <View style={styles.dot} /> : null}
      </Pressable>
      {onDelete ? (
        <Pressable
          style={styles.deleteBtn}
          onPress={onDelete}
          hitSlop={8}
          accessibilityLabel="Supprimer la notification"
          accessibilityRole="button"
        >
          <Text style={styles.deleteIcon}>🗑️</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingRight: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  mainPressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowUnread: {
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.25)",
    backgroundColor: "#FFFBFB",
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.sunshineMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 18 },
  content: { flex: 1 },
  title: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.deep,
    marginBottom: 4,
  },
  titleUnread: { fontWeight: "800" },
  body: {
    fontFamily: text.body.fontFamily,
    fontSize: 13,
    color: colors.slate,
    lineHeight: 18,
  },
  time: {
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    color: colors.slate,
    marginTop: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coral,
    marginTop: 6,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteIcon: { fontSize: 16, opacity: 0.65 },
});
