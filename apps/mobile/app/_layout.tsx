import "react-native-gesture-handler";
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/nunito";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppGradientBackground } from "../src/components/ui/AppGradientBackground";
import { AppSplashOverlay } from "../src/components/ui/AppSplashOverlay";
import { InAppAlertProvider } from "../src/components/InAppAlertProvider";
import { PremiumUpsellProvider } from "../src/contexts/PremiumUpsellContext";
import { useAuthStore } from "../src/stores/authStore";
import { setupSupabaseAuthAutoRefresh } from "../src/lib/supabase";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const init = useAuthStore((s) => s.init);
  const initialized = useAuthStore((s) => s.initialized);
  const [splashHidden, setSplashHidden] = useState(false);
  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  useEffect(() => {
    return init();
  }, [init]);

  useEffect(() => {
    return setupSupabaseAuthAutoRefresh();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hideSplash() {
      if (cancelled || splashHidden) return;
      await SplashScreen.hideAsync().catch(() => {});
      if (!cancelled) setSplashHidden(true);
    }

    if (initialized && fontsLoaded) {
      void hideSplash();
      return;
    }

    const timeout = setTimeout(() => {
      void hideSplash();
    }, 2500);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [fontsLoaded, initialized, splashHidden]);

  useEffect(() => {
    let removeListener = () => {};

    (async () => {
      try {
        const { setupNotificationResponseListener } = await import(
          "../src/services/pushService"
        );
        removeListener = setupNotificationResponseListener((path) => {
          router.push(path as Parameters<typeof router.push>[0]);
        });
      } catch {
        // Ne pas bloquer le démarrage si les notifications échouent
      }
    })();

    return () => removeListener();
  }, []);

  return (
    <SafeAreaProvider>
      <PremiumUpsellProvider>
      <InAppAlertProvider>
      <AppGradientBackground>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "rgba(255, 255, 255, 0.92)" },
            headerTintColor: "#2D3436",
            headerTitleStyle: { fontWeight: "700", color: "#2D3436" },
            contentStyle: { backgroundColor: "transparent" },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="leaderboard/index"
            options={{ title: "Classement 🏆", headerBackTitle: "Retour" }}
          />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="listing/create" options={{ title: "Publier une annonce 📦" }} />
          <Stack.Screen name="listing/[id]" options={{ title: "Annonce" }} />
          <Stack.Screen name="profile/[userId]" options={{ title: "Profil Loopieur" }} />
          <Stack.Screen name="profile/edit" options={{ title: "Mon profil" }} />
          <Stack.Screen name="profile/listings" options={{ title: "Mes annonces 📋" }} />
          <Stack.Screen name="profile/referral" options={{ title: "Parrainer un ami 🎁" }} />
          <Stack.Screen name="profile/history" options={{ title: "Historique 📦" }} />
          <Stack.Screen name="profile/gdpr" options={{ title: "RGPD 🔒" }} />
          <Stack.Screen name="exchange/request" options={{ title: "Demande d'échange" }} />
          <Stack.Screen name="exchange/[id]" options={{ title: "Échange en cours" }} />
          <Stack.Screen name="exchange/payment" options={{ title: "Paiement" }} />
          <Stack.Screen
            name="notifications/index"
            options={{ title: "Notifications", headerShown: false, animation: "fade" }}
          />
          <Stack.Screen name="admin/reports" options={{ title: "Signalements" }} />
          <Stack.Screen
            name="admin/reports/[id]"
            options={{ title: "Traiter le signalement" }}
          />
          <Stack.Screen name="subscription/index" options={{ title: "Nos abonnements", headerShown: false }} />
          <Stack.Screen name="subscription/retention" options={{ title: "Résiliation", headerShown: false }} />
          <Stack.Screen name="subscription/success" options={{ title: "Abonnement", headerShown: false }} />
          <Stack.Screen name="subscription/cancel" options={{ title: "Résiliation confirmée" }} />
          <Stack.Screen name="exchange/shipment-fee-success" options={{ title: "Frais de service", headerShown: false }} />
        </Stack>
        {!splashHidden ? (
          <View style={styles.splashLayer} pointerEvents="none">
            <AppSplashOverlay />
          </View>
        ) : null}
      </AppGradientBackground>
      </InAppAlertProvider>
      </PremiumUpsellProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
  },
});
