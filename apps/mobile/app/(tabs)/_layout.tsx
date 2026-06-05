import { Tabs } from "expo-router";
import { PremiumUpsellWatcher } from "../../src/components/PremiumUpsellWatcher";
import { CustomTabBar } from "../../src/components/ui/CustomTabBar";

export default function TabLayout() {
  return (
    <>
    <PremiumUpsellWatcher />
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        sceneStyle: { backgroundColor: "transparent" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Accueil" }} />
      <Tabs.Screen name="match" options={{ title: "Match" }} />
      <Tabs.Screen name="search" options={{ title: "Recherche" }} />
      <Tabs.Screen name="exchanges" options={{ title: "Messages" }} />
      <Tabs.Screen name="top" options={{ title: "Top" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
    </Tabs>
    </>
  );
}
