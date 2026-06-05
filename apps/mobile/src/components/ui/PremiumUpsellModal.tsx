import { LinearGradient } from "expo-linear-gradient";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import {
  PREMIUM_UPSELL_EMOJI,
  PREMIUM_UPSELL_MESSAGES,
  type PremiumUpsellTrigger,
} from "../../constants/premiumUpsell";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface PremiumUpsellModalProps {
  visible: boolean;
  trigger: PremiumUpsellTrigger | null;
  onClose: () => void;
  onGoPremium: () => void;
}

export function PremiumUpsellModal({
  visible,
  trigger,
  onClose,
  onGoPremium,
}: PremiumUpsellModalProps) {
  if (!trigger) return null;

  const emoji = PREMIUM_UPSELL_EMOJI[trigger];
  const message = PREMIUM_UPSELL_MESSAGES[trigger];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={styles.cardWrap}>
          <LinearGradient
            colors={["#FFF9EB", "#F5E6B8", "#E2C56D", "#C9A227"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <Text style={styles.emoji}>{emoji}</Text>
            <Text style={styles.badge}>Loopi Premium 👑</Text>
            <Text style={styles.message}>{message}</Text>
            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Plus tard"
              >
                <Text style={styles.secondaryBtnText}>Plus tard</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.primaryBtnWrap, pressed && styles.btnPressed]}
                onPress={onGoPremium}
                accessibilityRole="button"
                accessibilityLabel="Passer Premium"
              >
                <LinearGradient
                  colors={[colors.coral, colors.coralSoft]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Passer Premium</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  cardWrap: {
    width: "100%",
    maxWidth: 360,
    zIndex: 1,
    ...shadows.premiumGold,
  },
  card: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    paddingTop: spacing.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.45)",
  },
  emoji: {
    fontSize: 44,
    marginBottom: spacing.sm,
  },
  badge: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    fontWeight: "800",
    color: "#8B6914",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  message: {
    ...text.h3,
    color: "#5C4A12",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    width: "100%",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(201, 162, 39, 0.25)",
  },
  secondaryBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.slate,
    fontWeight: "600",
  },
  primaryBtnWrap: {
    flex: 1.2,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadows.soft,
  },
  primaryBtn: {
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: radius.lg,
  },
  primaryBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.white,
    fontWeight: "800",
  },
  btnPressed: {
    opacity: 0.88,
  },
});
