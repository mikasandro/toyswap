import { LinearGradient } from "expo-linear-gradient";
import { Image, StyleSheet, View } from "react-native";
import { iconSplashGradient } from "../../theme/colors";
import { LoopiLogo } from "./LoopiLogo";

export function AppSplashOverlay() {
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[...iconSplashGradient.colors]}
        locations={[...iconSplashGradient.locations]}
        start={iconSplashGradient.start}
        end={iconSplashGradient.end}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        <Image
          source={require("../../../assets/splash-icon.png")}
          style={styles.icon}
          accessibilityLabel="Icône Loopi"
        />
        <LoopiLogo size={34} light />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  icon: {
    width: 128,
    height: 128,
    marginBottom: 20,
  },
});
