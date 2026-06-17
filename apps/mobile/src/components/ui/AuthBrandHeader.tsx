import { StyleSheet, Text, View } from "react-native";
import { onGradient } from "../../theme/colors";
import { spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import { LoopiLogo } from "./LoopiLogo";

interface AuthBrandHeaderProps {
  subtitle: string;
  stepLabel?: string;
}

export function AuthBrandHeader({ subtitle, stepLabel }: AuthBrandHeaderProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.logoWrap}>
        <LoopiLogo size={42} />
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {stepLabel ? <Text style={styles.step}>{stepLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    marginBottom: spacing.md,
  },
  logoWrap: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...text.h3,
    color: onGradient.body,
    textAlign: "center",
    paddingHorizontal: spacing.sm,
  },
  step: {
    ...text.caption,
    color: onGradient.body,
    opacity: 0.75,
    marginTop: spacing.xs,
    textAlign: "center",
  },
});
