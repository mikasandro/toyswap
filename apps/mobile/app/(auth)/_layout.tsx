import { Stack } from "expo-router";
import { colors } from "../../src/theme/colors";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "rgba(30, 58, 138, 0.92)" },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: { fontWeight: "800", color: "#FFFFFF" },
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <Stack.Screen name="login" options={{ title: "Connexion" }} />
      <Stack.Screen name="register" options={{ title: "Inscription" }} />
    </Stack>
  );
}
