import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProfileAvatar } from "./ProfileAvatar";
import { colors, radius, shadows, spacing, tabBarGradient } from "../../theme/colors";
import { ANDROID_TEXT_SAFE, text } from "../../theme/typography";
import { useAuthStore } from "../../stores/authStore";

const TAB_CONFIG: Record<string, { emoji: string; label: string }> = {
  index: { emoji: "🏠", label: "Accueil" },
  match: { emoji: "❤️", label: "Match" },
  search: { emoji: "🔍", label: "Recherche" },
  exchanges: { emoji: "💬", label: "Messages" },
  top: { emoji: "🏆", label: "Top" },
  profile: { emoji: "👤", label: "Profil" },
};

const LEFT_TAB_COUNT = 3;

const labelShadow = {
  textShadowColor: "rgba(255, 255, 255, 0.9)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 3,
} as const;

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const profileAvatarUrl = useAuthStore((s) => s.profile?.avatarUrl);
  const visibleRoutes = state.routes;
  const leftTabs = visibleRoutes.slice(0, LEFT_TAB_COUNT);
  const rightTabs = visibleRoutes.slice(LEFT_TAB_COUNT);

  function renderTab(route: (typeof visibleRoutes)[number]) {
    const { options } = descriptors[route.key];
    const isFocused = state.index === state.routes.indexOf(route);
    const config = TAB_CONFIG[route.name] ?? { emoji: "✨", label: route.name };

    const onPress = () => {
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event.defaultPrevented) {
        navigation.navigate(route.name);
      }
    };

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        style={styles.tab}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={options.tabBarAccessibilityLabel}
      >
        <View style={[styles.iconWrap, isFocused && styles.iconWrapActive]}>
          {route.name === "profile" ? (
            <ProfileAvatar
              avatarUrl={profileAvatarUrl}
              size={26}
              fallbackEmoji={config.emoji}
              compact
            />
          ) : (
            <Text style={[styles.emoji, isFocused && styles.emojiActive]}>{config.emoji}</Text>
          )}
        </View>
        <Text
          style={[styles.label, isFocused && styles.labelActive]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {config.label}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.barOuter}>
        <LinearGradient
          colors={[...tabBarGradient.colors]}
          locations={[...tabBarGradient.locations]}
          start={tabBarGradient.start}
          end={tabBarGradient.end}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.glassOverlay} />
        <View style={styles.barContent}>
          {leftTabs.map(renderTab)}
          <Pressable
            style={styles.centerSlot}
            onPress={() => router.push("/listing/create")}
            accessibilityRole="button"
            accessibilityLabel="Publier un jouet"
          >
            <LinearGradient colors={[colors.coral, colors.coralSoft]} style={styles.fab}>
              <Text style={styles.fabIcon}>＋</Text>
            </LinearGradient>
            <Text style={styles.centerLabel} numberOfLines={1} ellipsizeMode="tail">
              Publier
            </Text>
          </Pressable>
          {rightTabs.map(renderTab)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.xs,
    backgroundColor: "transparent",
  },
  barOuter: {
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: tabBarGradient.border,
    ...shadows.card,
  },
  glassOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tabBarGradient.glassOverlay,
  },
  barContent: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingTop: spacing.sm,
    paddingHorizontal: 2,
    overflow: "visible",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingBottom: spacing.sm,
    minWidth: 0,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    borderWidth: 2,
    borderColor: colors.coral,
    borderRadius: radius.sm,
    shadowColor: "#2D3436",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  emoji: { fontSize: 19, opacity: 0.65 },
  emojiActive: { opacity: 1 },
  label: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.caption.fontFamily,
    fontSize: 9,
    lineHeight: 12,
    color: colors.deep,
    marginTop: 2,
    maxWidth: "100%",
    textAlign: "center",
    paddingHorizontal: 2,
    ...labelShadow,
  },
  labelActive: {
    color: colors.coral,
    fontFamily: text.label.fontFamily,
  },
  centerSlot: {
    flex: 1.15,
    alignItems: "center",
    marginTop: -26,
    minWidth: 58,
    maxWidth: 72,
    overflow: "visible",
    zIndex: 2,
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
    ...shadows.fab,
  },
  fabIcon: {
    fontSize: 26,
    color: colors.white,
    fontWeight: "300",
    marginTop: -2,
    textShadowColor: "rgba(45, 52, 54, 0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  centerLabel: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.label.fontFamily,
    fontSize: 9,
    lineHeight: 12,
    color: colors.coral,
    marginTop: 4,
    minWidth: 48,
    textAlign: "center",
    paddingHorizontal: 2,
    ...labelShadow,
  },
});
