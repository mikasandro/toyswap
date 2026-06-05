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
import { REPORT_REASONS, type ReportReason } from "../../services/moderationService";
import { colors, onGradient, pastel, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ReportListingModalProps {
  visible: boolean;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (reason: ReportReason, details?: string) => void;
}

export function ReportListingModal({
  visible,
  submitting = false,
  onClose,
  onSubmit,
}: ReportListingModalProps) {
  const [selected, setSelected] = useState<ReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setSelected(null);
      setComment("");
      setError(null);
    }
  }, [visible]);

  const handleValidate = () => {
    if (!selected) {
      setError("Choisissez un motif.");
      return;
    }
    if (selected === "Autre" && !comment.trim()) {
      setError("Ajoutez un commentaire pour le motif « Autre ».");
      return;
    }
    setError(null);
    onSubmit(selected, selected === "Autre" ? comment.trim() : undefined);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        <View style={styles.cardWrap}>
          <View style={styles.card}>
            <Text style={styles.title}>Signaler cette annonce</Text>

            <View style={styles.reasonList}>
              {REPORT_REASONS.map((reason) => {
                const active = selected === reason;
                return (
                  <Pressable
                    key={reason}
                    style={[styles.reasonRow, active && styles.reasonRowActive]}
                    onPress={() => {
                      setSelected(reason);
                      setError(null);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={reason}
                  >
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                    <Text style={[styles.reasonLabel, active && styles.reasonLabelActive]}>
                      {reason}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {selected === "Autre" ? (
              <TextInput
                style={styles.commentInput}
                value={comment}
                onChangeText={(value) => {
                  setComment(value);
                  if (error) setError(null);
                }}
                placeholder="Décrivez le problème…"
                placeholderTextColor={onGradient.muted}
                multiline
                maxLength={500}
                textAlignVertical="top"
                editable={!submitting}
              />
            ) : null}

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [
                  styles.validateWrap,
                  (pressed || submitting) && styles.btnPressed,
                  submitting && styles.btnDisabled,
                ]}
                onPress={handleValidate}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Valider"
              >
                <LinearGradient
                  colors={[colors.coral, colors.coralSoft]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.validateBtn}
                >
                  <Text style={styles.validateBtnText}>
                    {submitting ? "Envoi…" : "Valider"}
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.backBtn, pressed && styles.btnPressed]}
                onPress={onClose}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Retour"
              >
                <Text style={styles.backBtnText}>Retour</Text>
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
  cardWrap: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    zIndex: 1,
  },
  card: {
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    ...shadows.card,
  },
  title: {
    ...text.h2,
    color: onGradient.title,
    marginBottom: spacing.md,
  },
  reasonList: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    backgroundColor: colors.cloud,
  },
  reasonRowActive: {
    borderColor: colors.coral,
    backgroundColor: pastel.blush,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.slateLight,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: {
    borderColor: colors.coral,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.coral,
  },
  reasonLabel: {
    flex: 1,
    fontFamily: text.body.fontFamily,
    fontSize: 15,
    color: onGradient.body,
  },
  reasonLabelActive: {
    color: colors.deep,
    fontWeight: "600",
  },
  commentInput: {
    minHeight: 88,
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
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  validateWrap: {
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadows.soft,
  },
  validateBtn: {
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: radius.lg,
  },
  validateBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    color: colors.white,
    fontWeight: "700",
  },
  backBtn: {
    backgroundColor: colors.borderLight,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: "center",
  },
  backBtnText: {
    fontFamily: text.label.fontFamily,
    fontSize: 16,
    color: colors.slate,
    fontWeight: "600",
  },
  btnPressed: { opacity: 0.88 },
  btnDisabled: { opacity: 0.6 },
});
