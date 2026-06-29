import type { ExpoConfig, ConfigContext } from "expo/config";

const EAS_PROJECT_ID =
  process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ||
  "87aef285-8937-41bb-8c4f-97f68c1a09f5";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Loopi",
  slug: "toyswap",
  owner: "mikasandro",
  version: "0.2.5",
  scheme: "loopi",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  description: "Échange et don de jouets entre parents — zéro euro entre particuliers.",
  splash: {
    image: "./assets/splash-icon.png",
    resizeMode: "contain",
    backgroundColor: "#E8C8FF",
  },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "",
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "",
    ...(EAS_PROJECT_ID
      ? {
          eas: {
            projectId: EAS_PROJECT_ID,
          },
        }
      : {}),
  },
  runtimeVersion: {
    policy: "appVersion",
  },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    fallbackToCacheTimeout: 0,
    enabled: false,
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.toyswap.app",
    icon: "./assets/icon.png",
    buildNumber: "1",
    infoPlist: {
      CFBundleDisplayName: "Loopi",
      NSCameraUsageDescription:
        "Loopi utilise l'appareil photo pour photographier vos jouets.",
      NSPhotoLibraryUsageDescription:
        "Loopi accède à vos photos pour publier des annonces de jouets.",
      NSLocationWhenInUseUsageDescription:
        "Loopi utilise votre position pour suggérer la ville la plus proche.",
    },
    config: {
      usesNonExemptEncryption: false,
    },
  },
  android: {
    package: "com.toyswap.app",
    versionCode: 1,
    icon: "./assets/icon.png",
    adaptiveIcon: {
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      backgroundColor: "#E8C8FF",
    },
    permissions: [
      "CAMERA",
      "ACCESS_COARSE_LOCATION",
      "ACCESS_FINE_LOCATION",
      "POST_NOTIFICATIONS",
    ],
    blockedPermissions: [
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.RECORD_AUDIO",
    ],
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/icon.png",
    name: "Loopi",
    shortName: "Loopi",
    themeColor: "#E8C8FF",
    backgroundColor: "#E8C8FF",
    display: "standalone",
    orientation: "portrait",
    lang: "fr",
    description: "Échange et don de jouets entre parents",
  },
  plugins: [
    "expo-router",
    [
      "expo-image-picker",
      {
        photosPermission: "Loopi accède à vos photos pour publier des annonces de jouets.",
        cameraPermission: "Loopi utilise l'appareil photo pour photographier vos jouets.",
        microphonePermission: false,
      },
    ],
    "expo-asset",
    "expo-font",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#E8C8FF",
        image: "./assets/splash-icon.png",
        imageWidth: 180,
        resizeMode: "contain",
      },
    ],
    "expo-web-browser",
    [
      "expo-notifications",
      {
        icon: "./assets/android-icon-monochrome.png",
        color: "#E8C8FF",
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Loopi utilise votre position pour suggérer la ville la plus proche.",
      },
    ],
  ],
});