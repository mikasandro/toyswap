import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ExchangeReview } from "@loopi/shared";
import { REVIEW_COMMENT_MAX_LENGTH } from "@loopi/shared";
import { StarRating } from "./StarRating";
import { submitExchangeReview } from "../../services/reviewService";
import { hapticSuccess } from "../../lib/haptics";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ExchangeReviewPanelProps {
  exchangeId: string;
  otherPartyName?: string;
  existingReview?: ExchangeReview | null;
  onSubmitted: (review: ExchangeReview) => void;
}

export function ExchangeReviewPanel({
  exchangeId,
  otherPartyName,
  existingReview,
  onSubmitted,
}: ExchangeReviewPanelProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (existingReview) {
    return (
      <View style={styles.doneCard}>
        <Text style={styles.doneTitle}>Votre avis a été publié</Text>
        <StarRating value={existingReview.rating} readonly size={22} />
        {existingReview.comment ? (
          <Text style={styles.doneComment}>{existingReview.comment}</Text>
        ) : null}
      </View>
    );
  }

  async function handleSubmit() {
    if (rating < 1) {
      setError("Choisissez une note entre 1 et 5 étoiles.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const review = await submitExchangeReview({
        exchangeId,
        rating,
        comment: comment.trim() || undefined,
      });
      hapticSuccess();
      setModalVisible(false);
      onSubmitted(review);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de publier l'avis.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Pressable style={styles.banner} onPress={() => setModalVisible(true)}>
        <Text style={styles.bannerEmoji}>⭐</Text>
        <View style={styles.bannerText}>
          <Text style={styles.bannerTitle}>Laisser un avis</Text>
          <Text style={styles.bannerBody}>
            Comment s&apos;est passé votre échange avec{" "}
            {otherPartyName ?? "votre correspondant"} ?
          </Text>
        </View>
        <Text style={styles.bannerCta}>Noter →</Text>
      </Pressable>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Noter {otherPartyName ?? "votre correspondant"}</Text>
            <Text style={styles.sheetHint}>Votre avis aide la communauté Loopi.</Text>

            <StarRating value={rating} onChange={setRating} size={36} />

            <Text style={styles.label}>Commentaire (optionnel)</Text>
            <TextInput
              style={styles.input}
              placeholder="Décrivez votre expérience…"
              placeholderTextColor={colors.slate}
              value={comment}
              onChangeText={setComment}
              multiline
              maxLength={REVIEW_COMMENT_MAX_LENGTH}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>
              {comment.length}/{REVIEW_COMMENT_MAX_LENGTH}
            </Text>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              disabled={submitting}
              onPress={() => void handleSubmit()}
            >
              {submitting ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.submitBtnText}>Publier mon avis</Text>
              )}
            </Pressable>

            <Pressable style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
              <Text style={styles.cancelBtnText}>Plus tard</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  bannerEmoji: { fontSize: 28 },
  bannerText: { flex: 1 },
  bannerTitle: { ...text.label, fontSize: 15 },
  bannerBody: { ...text.caption, color: colors.slate, marginTop: 2 },
  bannerCta: { color: colors.coral, fontWeight: "800", fontSize: 14 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sheetTitle: { ...text.h2, marginBottom: 4 },
  sheetHint: { ...text.body, color: colors.slate, marginBottom: spacing.md },
  label: { ...text.label, marginTop: spacing.md, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 100,
    ...text.body,
    color: colors.deep,
  },
  charCount: {
    ...text.caption,
    color: colors.slate,
    textAlign: "right",
    marginTop: 4,
  },
  error: { color: colors.error, marginTop: spacing.sm, fontSize: 13 },
  submitBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.md,
  },
  submitBtnDisabled: { opacity: 0.7 },
  submitBtnText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  cancelBtn: { alignItems: "center", padding: spacing.md },
  cancelBtnText: { color: colors.slate, fontWeight: "600" },
  doneCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: "center",
    gap: spacing.sm,
  },
  doneTitle: { ...text.label, color: colors.mint, fontSize: 15 },
  doneComment: { ...text.body, textAlign: "center", color: colors.slate },
});
