import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "../src/theme/colors";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.cloud },
          headerTintColor: colors.deep,
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: colors.cloud },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="listing/create" options={{ title: "Publier un jouet" }} />
        <Stack.Screen name="listing/[id]" options={{ title: "Annonce" }} />
        <Stack.Screen name="exchange/[id]" options={{ title: "Échange en cours" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
