import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface DeleteAccountConfirmModalProps {
  visible: boolean;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteAccountConfirmModal({
  visible,
  deleting,
  onCancel,
  onConfirm,
}: DeleteAccountConfirmModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={deleting ? undefined : onCancel} accessibilityLabel="Fermer" />
        <View style={styles.cardWrap}>
          <View style={styles.card}>
            <Text style={styles.message}>Êtes-vous sûr de vouloir supprimer votre compte ?</Text>
            <Text style={styles.hint}>Cette action est définitive.</Text>
            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.btnPressed, deleting && styles.btnDisabled]}
                onPress={onCancel}
                disabled={deleting}
                accessibilityRole="button"
                accessibilityLabel="Non"
              >
                <Text style={styles.cancelBtnText}>Non</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.confirmBtn,
                  pressed && styles.btnPressed,
                  deleting && styles.btnDisabled,
                ]}
                onPress={onConfirm}
                disabled={deleting}
                accessibilityRole="button"
                accessibilityLabel="Oui, supprimer mon compte"
              >
                {deleting ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.confirmBtnText}>Oui</Text>
                )}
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
    backgroundColor: "#FFF0F0",
    padding: spacing.lg,
    alignItems: "center",
    ...shadows.card,
  },
  message: {
    ...text.h3,
    color: colors.deep,
    textAlign: "center",
    lineHeight: 24,
  },
  hint: {
    ...text.caption,
    color: colors.slate,
    textAlign: "center",
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    width: "100%",
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cancelBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.deep,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: colors.error,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  confirmBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.white,
  },
  btnPressed: {
    opacity: 0.88,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
