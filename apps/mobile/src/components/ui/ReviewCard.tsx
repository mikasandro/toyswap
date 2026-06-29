import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import type { ExchangeReview } from "@loopi/shared";
import { exchangeTypeReviewLabel } from "@loopi/shared";
import { ProfileAvatar } from "./ProfileAvatar";
import { StarRating } from "./StarRating";
import { reportReview } from "../../services/reviewService";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ReviewCardProps {
  review: ExchangeReview;
  canReport?: boolean;
}

export function ReviewCard({ review, canReport = false }: ReviewCardProps) {
  const dateLabel = new Date(review.createdAt).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  function handleReport() {
    Alert.alert(
      "Signaler cet avis",
      "Pourquoi souhaitez-vous signaler cet avis ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Contenu inapproprié",
          onPress: () => void submitReport("Contenu inapproprié"),
        },
        {
          text: "Harcèlement",
          onPress: () => void submitReport("Harcèlement"),
        },
        {
          text: "Spam",
          onPress: () => void submitReport("Spam"),
        },
      ]
    );
  }

  async function submitReport(reason: string) {
    try {
      await reportReview({ reviewId: review.id, reason });
      Alert.alert("Merci", "Votre signalement a été transmis à l'équipe Loopi.");
    } catch (error) {
      Alert.alert(
        "Erreur",
        error instanceof Error ? error.message : "Impossible de signaler cet avis."
      );
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <ProfileAvatar
          avatarUrl={review.reviewer?.avatarUrl}
          size={40}
          fallbackEmoji="👤"
          compact
        />
        <View style={styles.headerText}>
          <Text style={styles.name}>{review.reviewer?.displayName ?? "Loopieur"}</Text>
          <Text style={styles.meta}>
            {exchangeTypeReviewLabel(review.exchangeType)} · {dateLabel}
          </Text>
        </View>
        <StarRating value={review.rating} size={16} readonly />
      </View>
      {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
      {canReport ? (
        <Pressable onPress={handleReport} hitSlop={8}>
          <Text style={styles.reportLink}>Signaler</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cloud,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerText: { flex: 1 },
  name: { ...text.label, fontSize: 15 },
  meta: { ...text.caption, color: colors.slate, marginTop: 2 },
  comment: { ...text.body, marginTop: spacing.sm, lineHeight: 20 },
  reportLink: {
    ...text.caption,
    color: colors.slate,
    marginTop: spacing.sm,
    textDecorationLine: "underline",
  },
});
