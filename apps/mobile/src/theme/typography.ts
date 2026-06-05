import { Platform, TextStyle } from "react-native";
import { colors } from "./colors";

/** Évite la coupure de la dernière lettre (Nunito / Android). */
export const ANDROID_TEXT_SAFE: TextStyle =
  Platform.OS === "android"
    ? {
        includeFontPadding: true,
        textBreakStrategy: "simple",
        paddingEnd: 2,
      }
    : {};

function withAndroidSafe(style: TextStyle): TextStyle {
  return { ...style, ...ANDROID_TEXT_SAFE };
}

export const fonts = {
  regular: "Nunito_400Regular",
  semiBold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extraBold: "Nunito_800ExtraBold",
} as const;

export const text = {
  hero: withAndroidSafe({
    fontFamily: fonts.extraBold,
    fontSize: 21,
    lineHeight: 27,
    color: colors.deep,
    letterSpacing: -0.2,
    ...(Platform.OS === "android" ? { paddingEnd: 3 } : {}),
  }),
  h1: withAndroidSafe({
    fontFamily: fonts.extraBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.deep,
    letterSpacing: -0.3,
    ...(Platform.OS === "android" ? { paddingEnd: 3 } : {}),
  }),
  h2: withAndroidSafe({
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 22,
    color: colors.deep,
  }),
  h3: withAndroidSafe({
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.deep,
  }),
  body: withAndroidSafe({
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.slate,
  }),
  caption: withAndroidSafe({
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.slate,
  }),
  label: withAndroidSafe({
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.deep,
  }),
  logo: withAndroidSafe({
    fontFamily: fonts.extraBold,
    fontSize: 22,
    color: colors.coral,
    letterSpacing: 0.5,
  }),
} as const;
