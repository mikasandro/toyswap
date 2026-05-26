import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../src/theme/colors";

function TabIcon({ label }: { label: string }) {
  return <Text style={{ fontSize: 20 }}>{label}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.coral,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: "#E8ECF0" },
        headerStyle: { backgroundColor: colors.mint },
        headerTintColor: colors.deep,
        headerTitleStyle: { fontWeight: "800" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Catalogue",
          tabBarIcon: () => <TabIcon label="🧸" />,
        }}
      />
      <Tabs.Screen
        name="exchanges"
        options={{
          title: "Mes échanges",
          tabBarIcon: () => <TabIcon label="🔄" />,
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: "Top Swappeurs",
          tabBarIcon: () => <TabIcon label="🏆" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: () => <TabIcon label="👤" />,
        }}
      />
    </Tabs>
  );
}
