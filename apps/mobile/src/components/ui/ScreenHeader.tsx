import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, onGradient, pastel, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import { LoopiLogo } from "./LoopiLogo";

interface ScreenHeaderProps {
  subtitle?: string;
  unreadCount?: number;
  onNotificationPress?: () => void;
}

export function ScreenHeader({
  subtitle = "Trouvez le jouet parfait près de chez vous",
  unreadCount = 0,
  onNotificationPress,
}: ScreenHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.sideSpacer} />
        <View style={styles.logoCenter}>
          <LoopiLogo size={42} />
        </View>
        <Pressable style={styles.bell} onPress={onNotificationPress}>
          <Text style={styles.bellEmoji}>🔔</Text>
          {unreadCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const BELL_SIZE = 44;

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  sideSpacer: {
    width: BELL_SIZE,
  },
  logoCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
    minHeight: 52,
    paddingVertical: 2,
  },
  subtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    color: onGradient.body,
    textAlign: "center",
    paddingHorizontal: spacing.sm,
  },
  bell: {
    width: BELL_SIZE,
    height: BELL_SIZE,
    borderRadius: radius.md,
    backgroundColor: pastel.sky,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(59, 157, 255, 0.4)",
  },
  bellEmoji: { fontSize: 20 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.white,
  },
  badgeText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    color: colors.white,
  },
});
