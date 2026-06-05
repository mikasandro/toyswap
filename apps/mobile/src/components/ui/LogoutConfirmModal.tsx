import { LinearGradient } from "expo-linear-gradient";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface LogoutConfirmModalProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({ visible, onCancel, onConfirm }: LogoutConfirmModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Fermer" />
        <View style={styles.cardWrap}>
          <View style={styles.card}>
            <Text style={styles.emoji} accessibilityLabel="Smiley avec une larme">
              😢
            </Text>
            <Text style={styles.message}>Êtes-vous sûr de vouloir vous déconnecter ?</Text>
            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.btnPressed]}
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel="Annuler"
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.confirmBtnWrap, pressed && styles.btnPressed]}
                onPress={onConfirm}
                accessibilityRole="button"
                accessibilityLabel="Se déconnecter"
              >
                <LinearGradient
                  colors={[colors.coral, colors.coralSoft]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.confirmBtn}
                >
                  <Text style={styles.confirmBtnText}>Se déconnecter</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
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
    maxWidth: 340,
    zIndex: 1,
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: "#FFE8EC",
    padding: spacing.lg,
    paddingTop: spacing.xl,
    alignItems: "center",
    ...shadows.card,
  },
  emoji: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  message: {
    ...text.h3,
    color: colors.deep,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    width: "100%",
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.slate,
  },
  confirmBtnWrap: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadows.soft,
  },
  confirmBtn: {
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: radius.lg,
  },
  confirmBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.white,
  },
  btnPressed: {
    opacity: 0.88,
  },
});
