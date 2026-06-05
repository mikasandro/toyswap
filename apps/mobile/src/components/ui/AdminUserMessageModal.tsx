import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, onGradient, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface AdminUserMessageModalProps {
  visible: boolean;
  recipientLabel: string;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (title: string, body: string) => void;
}

export function AdminUserMessageModal({
  visible,
  recipientLabel,
  submitting = false,
  onClose,
  onSubmit,
}: AdminUserMessageModalProps) {
  const [title, setTitle] = useState("Message de l'équipe Loopi");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setTitle("Message de l'équipe Loopi");
      setBody("");
      setError(null);
    }
  }, [visible]);

  const handleSend = () => {
    if (!body.trim()) {
      setError("Écrivez un message.");
      return;
    }
    setError(null);
    onSubmit(title.trim(), body.trim());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.cardWrap}>
          <View style={styles.card}>
            <Text style={styles.title}>Message à {recipientLabel}</Text>
            <Text style={styles.hint}>Envoyé en notification dans l&apos;application.</Text>
            <TextInput
              style={styles.titleInput}
              value={title}
              onChangeText={setTitle}
              placeholder="Objet"
              editable={!submitting}
            />
            <TextInput
              style={styles.bodyInput}
              value={body}
              onChangeText={(value) => {
                setBody(value);
                if (error) setError(null);
              }}
              placeholder="Votre message…"
              placeholderTextColor={onGradient.muted}
              multiline
              maxLength={800}
              textAlignVertical="top"
              editable={!submitting}
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.sendWrap, (pressed || submitting) && styles.btnPressed]}
                onPress={handleSend}
                disabled={submitting}
              >
                <LinearGradient colors={[colors.coral, colors.coralSoft]} style={styles.sendBtn}>
                  <Text style={styles.sendBtnText}>{submitting ? "Envoi…" : "Envoyer"}</Text>
                </LinearGradient>
              </Pressable>
              <Pressable style={styles.cancelBtn} onPress={onClose} disabled={submitting}>
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    padding: spacing.lg,
  },
  cardWrap: { width: "100%", maxWidth: 400, alignSelf: "center", zIndex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.card,
  },
  title: { ...text.h3, color: onGradient.title, marginBottom: spacing.xs },
  hint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: onGradient.body,
    marginBottom: spacing.md,
  },
  titleInput: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.cloud,
    padding: spacing.sm,
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.deep,
    marginBottom: spacing.sm,
  },
  bodyInput: {
    minHeight: 120,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.cloud,
    padding: spacing.sm,
    fontFamily: text.body.fontFamily,
    fontSize: 15,
    color: colors.deep,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.error,
    marginBottom: spacing.sm,
  },
  actions: { gap: spacing.sm },
  sendWrap: { borderRadius: radius.lg, overflow: "hidden" },
  sendBtn: { paddingVertical: 14, alignItems: "center", borderRadius: radius.lg },
  sendBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    color: colors.white,
    fontWeight: "700",
  },
  cancelBtn: {
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: colors.borderLight,
    borderRadius: radius.lg,
  },
  cancelBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 15,
    color: colors.slate,
    fontWeight: "600",
  },
  btnPressed: { opacity: 0.88 },
});
