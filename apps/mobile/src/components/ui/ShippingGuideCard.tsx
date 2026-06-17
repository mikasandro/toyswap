import * as Linking from "expo-linking";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  deliveryExternalGuideLabel,
  deliveryExternalGuideUrl,
  deliveryMethodLabel,
  trackingNumberPlaceholder,
  type DeliveryMethod,
} from "@loopi/shared";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ShippingGuideCardProps {
  deliveryMethod: DeliveryMethod | undefined;
}

export function ShippingGuideCard({ deliveryMethod }: ShippingGuideCardProps) {
  const guideUrl = deliveryExternalGuideUrl(deliveryMethod);
  if (!guideUrl || !deliveryMethod) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Comment expédier · {deliveryMethodLabel(deliveryMethod)}</Text>
      <Text style={styles.hint}>
        1. Achetez votre bordereau en ligne{"\n"}
        2. Imprimez et collez l&apos;étiquette sur le colis{"\n"}
        3. Saisissez le numéro de suivi ci-dessous ({trackingNumberPlaceholder(deliveryMethod)})
      </Text>
      <Pressable
        style={styles.linkBtn}
        onPress={() => void Linking.openURL(guideUrl)}
      >
        <Text style={styles.linkText}>{deliveryExternalGuideLabel(deliveryMethod)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.cloud,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    ...text.label,
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  hint: {
    ...text.caption,
    fontSize: 12,
    color: colors.slate,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  linkBtn: {
    alignSelf: "flex-start",
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  linkText: {
    ...text.label,
    fontSize: 13,
    color: colors.deep,
  },
});
