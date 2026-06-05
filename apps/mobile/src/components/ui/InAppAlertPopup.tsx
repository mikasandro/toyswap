import { LinearGradient } from "expo-linear-gradient";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { InAppAlertPayload } from "../../stores/inAppAlertStore";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface InAppAlertPopupProps {
  alert: InAppAlertPayload | null;
  onPrimary: () => void;
  onSecondary?: () => void;
  onClose: () => void;
}

export function InAppAlertPopup({
  alert,
  onPrimary,
  onSecondary,
  onClose,
}: InAppAlertPopupProps) {
  if (!alert) return null;

  const gradient =
    alert.kind === "match"
      ? (["#FFF0F3", "#FFD6E0", "#FF8FA8"] as const)
      : (["#F0FFF9", "#D4FFF5", "#9EFFE8"] as const);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={styles.cardWrap}>
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={12}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
            <Text style={styles.emoji}>{alert.emoji}</Text>
            <Text style={styles.title}>{alert.title}</Text>
            <Text style={styles.body}>{alert.body}</Text>
            {alert.imageUrl ? (
              <View style={styles.photoWrap}>
                <Image source={{ uri: alert.imageUrl }} style={styles.photo} resizeMode="cover" />
              </View>
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoPlaceholderEmoji}>🧸</Text>
              </View>
            )}
            <View style={styles.actions}>
              {alert.secondaryLabel ? (
                <Pressable
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
                  onPress={onSecondary ?? onClose}
                >
                  <Text style={styles.secondaryBtnText}>{alert.secondaryLabel}</Text>
                </Pressable>
              ) : null}
              <Pressable
                style={({ pressed }) => [styles.primaryBtnWrap, pressed && styles.btnPressed]}
                onPress={onPrimary}
              >
                <LinearGradient
                  colors={[colors.coral, colors.coralSoft]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>{alert.primaryLabel}</Text>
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
    maxWidth: 340,
    zIndex: 1,
    ...shadows.card,
  },
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.65)",
  },
  closeBtn: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    fontSize: 14,
    color: colors.slate,
    fontWeight: "700",
  },
  emoji: { fontSize: 42, marginBottom: spacing.sm },
  title: {
    ...text.h2,
    textAlign: "center",
    color: colors.deep,
    marginBottom: spacing.xs,
  },
  body: {
    ...text.body,
    textAlign: "center",
    color: colors.slate,
    marginBottom: spacing.md,
    lineHeight: 22,
  },
  photoWrap: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: spacing.lg,
    borderWidth: 3,
    borderColor: colors.white,
    ...shadows.soft,
  },
  photo: { width: "100%", height: "100%" },
  photoPlaceholder: {
    width: 140,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  photoPlaceholderEmoji: { fontSize: 52 },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    width: "100%",
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(45, 52, 54, 0.1)",
  },
  secondaryBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.slate,
    fontWeight: "600",
  },
  primaryBtnWrap: {
    flex: 1.3,
    borderRadius: radius.lg,
    overflow: "hidden",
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
  btnPressed: { opacity: 0.88 },
});
