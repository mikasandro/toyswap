import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "../../stores/authStore";
import { colors, radius, shadows, spacing, tabBarGradient } from "../../theme/colors";
import { ANDROID_TEXT_SAFE, text } from "../../theme/typography";

const TAB_CONFIG: Record<string, { emoji: string; label: string }> = {
  search: { emoji: "🔍", label: "Recherche" },
  match: { emoji: "❤️", label: "Match" },
  exchanges: { emoji: "💬", label: "Messages" },
  profile: { emoji: "👤", label: "Profil" },
};

const LEFT_TAB_COUNT = 2;
const CENTER_SLOT_WIDTH = 58;
const TAB_ICON_SIZE = 36;
const PROFILE_AVATAR_SIZE = 32;
const TAB_LABEL_HEIGHT = 14;
const FAB_SIZE = 42;
const FAB_LIFT = 10;

const labelShadow = {
  textShadowColor: "rgba(255, 255, 255, 0.9)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 3,
} as const;

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const avatarUrl = useAuthStore((s) => s.profile?.avatarUrl);
  const visibleRoutes = state.routes.filter((route) => route.name in TAB_CONFIG);
  const leftTabs = visibleRoutes.slice(0, LEFT_TAB_COUNT);
  const rightTabs = visibleRoutes.slice(LEFT_TAB_COUNT);
  const barHorizontalPadding = spacing.xs * 2 + spacing.xs * 2;
  const tabWidth = Math.floor((screenWidth - barHorizontalPadding - CENTER_SLOT_WIDTH) / visibleRoutes.length);

  function renderTab(route: (typeof visibleRoutes)[number]) {
    const { options } = descriptors[route.key];
    const isFocused = state.index === state.routes.indexOf(route);
    const config = TAB_CONFIG[route.name] ?? { emoji: "✨", label: route.name };
    const label = config.label;
    const showProfileAvatar = route.name === "profile" && !!avatarUrl;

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
        style={[styles.tab, { width: tabWidth }]}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
      >
        <View
          style={[
            styles.iconWrap,
            showProfileAvatar && styles.iconWrapProfile,
            isFocused && (showProfileAvatar ? styles.iconWrapProfileActive : styles.iconWrapActive),
          ]}
        >
          {showProfileAvatar ? (
            <Image
              source={{ uri: avatarUrl }}
              style={styles.profileAvatarImage}
              accessibilityLabel="Photo de profil"
            />
          ) : (
            <Text style={[styles.emoji, isFocused && styles.emojiActive]}>{config.emoji}</Text>
          )}
        </View>
        <Text
          style={[styles.label, isFocused && styles.labelActive]}
          allowFontScaling={false}
        >
          {label}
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
            <Text style={styles.centerLabel} numberOfLines={1} allowFontScaling={false}>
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
    paddingTop: FAB_LIFT,
    ...shadows.card,
  },
  glassOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: tabBarGradient.glassOverlay,
  },
  barContent: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingTop: spacing.xs,
    paddingHorizontal: spacing.xs,
    overflow: "visible",
  },
  tab: {
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: spacing.sm,
    minHeight: TAB_ICON_SIZE + TAB_LABEL_HEIGHT + spacing.sm,
    flexShrink: 0,
  },
  iconWrap: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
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
  iconWrapProfile: {
    borderRadius: TAB_ICON_SIZE / 2,
    overflow: "hidden",
  },
  iconWrapProfileActive: {
    borderWidth: 2,
    borderColor: colors.coral,
    borderRadius: TAB_ICON_SIZE / 2,
    shadowColor: "#2D3436",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  profileAvatarImage: {
    width: PROFILE_AVATAR_SIZE,
    height: PROFILE_AVATAR_SIZE,
    borderRadius: PROFILE_AVATAR_SIZE / 2,
  },
  emoji: { fontSize: 19, opacity: 0.65 },
  emojiActive: { opacity: 1 },
  label: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.caption.fontFamily,
    fontSize: 10,
    lineHeight: TAB_LABEL_HEIGHT,
    color: colors.deep,
    marginTop: 2,
    textAlign: "center",
    ...labelShadow,
  },
  labelActive: {
    color: colors.coral,
    fontFamily: text.label.fontFamily,
  },
  centerSlot: {
    width: CENTER_SLOT_WIDTH,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: spacing.sm,
    minHeight: TAB_ICON_SIZE + TAB_LABEL_HEIGHT + spacing.sm,
    overflow: "visible",
    position: "relative",
    zIndex: 2,
  },
  fab: {
    position: "absolute",
    top: -FAB_LIFT,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.white,
    ...shadows.fab,
  },
  fabIcon: {
    fontSize: 22,
    color: colors.white,
    fontWeight: "300",
    marginTop: -1,
    textShadowColor: "rgba(45, 52, 54, 0.25)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  centerLabel: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.label.fontFamily,
    fontSize: 10,
    lineHeight: TAB_LABEL_HEIGHT,
    height: TAB_LABEL_HEIGHT,
    color: colors.coral,
    marginTop: 2,
    width: "100%",
    textAlign: "center",
    ...labelShadow,
  },
});
