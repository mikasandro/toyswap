import { Image, StyleSheet, View } from "react-native";

const WORDMARK = require("../../../assets/loopi-wordmark.png");

/** loopi-wordmark.png recadré, fond transparent. */
const ASPECT = 334 / 171;

interface LoopiLogoProps {
  size?: number;
  light?: boolean;
}

export function LoopiLogo({ size = 22 }: LoopiLogoProps) {
  const height = Math.round(size * 1.05);
  const width = Math.round(height * ASPECT);

  return (
    <View style={styles.wrap}>
      <Image
        source={WORDMARK}
        style={{ width, height }}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel="loopi"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});
