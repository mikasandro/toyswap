import { LinearGradient } from "expo-linear-gradient";
import type { PropsWithChildren } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { appGradient } from "../../theme/colors";

interface AppGradientBackgroundProps extends PropsWithChildren {
  style?: ViewStyle;
}

export function AppGradientBackground({ children, style }: AppGradientBackgroundProps) {
  return (
    <View style={[styles.container, style]}>
      <LinearGradient
        colors={[...appGradient.colors]}
        locations={[...appGradient.locations]}
        start={appGradient.start}
        end={appGradient.end}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.glow} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  glow: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
});
