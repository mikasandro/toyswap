import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface AvatarSourcePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onPickGallery: () => void;
  onPickCamera: () => void;
  onRemoveAvatar: () => void;
  includeCamera?: boolean;
  hasAvatar?: boolean;
}

export function AvatarSourcePickerModal({
  visible,
  onClose,
  onPickGallery,
  onPickCamera,
  onRemoveAvatar,
  includeCamera = true,
  hasAvatar = false,
}: AvatarSourcePickerModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Pressable
            style={styles.back}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Text style={styles.backText}>← Retour</Text>
          </Pressable>

          <Text style={styles.title}>Photo de profil</Text>
          <Text style={styles.subtitle}>Choisissez une source</Text>

          <View style={styles.options}>
            <Pressable
              style={({ pressed }) => [styles.optionBtn, pressed && styles.optionPressed]}
              onPress={onPickGallery}
              accessibilityRole="button"
              accessibilityLabel="Galerie"
            >
              <Text style={styles.optionText}>Galerie</Text>
            </Pressable>

            {includeCamera ? (
              <Pressable
                style={({ pressed }) => [styles.optionBtn, pressed && styles.optionPressed]}
                onPress={onPickCamera}
                accessibilityRole="button"
                accessibilityLabel="Appareil photo"
              >
                <Text style={styles.optionText}>Appareil photo</Text>
              </Pressable>
            ) : null}

            {hasAvatar ? (
              <Pressable
                style={({ pressed }) => [
                  styles.optionBtn,
                  styles.optionDestructive,
                  pressed && styles.optionPressed,
                ]}
                onPress={onRemoveAvatar}
                accessibilityRole="button"
                accessibilityLabel="Supprimer la photo"
              >
                <Text style={styles.optionDestructiveText}>Supprimer la photo</Text>
              </Pressable>
            ) : null}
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
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    ...shadows.card,
  },
  back: {
    marginBottom: spacing.md,
    alignSelf: "flex-start",
  },
  backText: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
    fontSize: 15,
    fontWeight: "600",
  },
  title: {
    ...text.h2,
    color: colors.deep,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...text.body,
    color: colors.slate,
    marginBottom: spacing.lg,
  },
  options: {
    gap: spacing.sm,
  },
  optionBtn: {
    backgroundColor: colors.blushMuted,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  optionDestructive: {
    backgroundColor: "rgba(255, 71, 87, 0.08)",
  },
  optionText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    color: colors.deep,
  },
  optionDestructiveText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    fontWeight: "700",
    color: colors.error,
  },
  optionPressed: {
    opacity: 0.85,
  },
});
