import { useCallback, useEffect, useState } from "react";

import {

  ActivityIndicator,

  Pressable,

  StyleSheet,

  Text,

  View,

} from "react-native";

import type { ExchangeReview } from "@loopi/shared";

import {

  formatRatingCount,

  formatRatingSummary,

  REVIEWS_INITIAL_COUNT,

  REVIEWS_LOAD_MORE_COUNT,

} from "@loopi/shared";

import { ReviewCard } from "./ReviewCard";

import { fetchUserReviews } from "../../services/reviewService";

import { colors, radius, shadows, spacing } from "../../theme/colors";

import { text } from "../../theme/typography";



interface UserReviewsSectionProps {

  userId: string;

  ratingAverage?: number;

  ratingCount?: number;

  canReport?: boolean;
  embedded?: boolean;
}



export function UserReviewsSection({

  userId,

  ratingAverage,

  ratingCount,

  canReport = false,
  embedded = false,
}: UserReviewsSectionProps) {

  const [reviews, setReviews] = useState<ExchangeReview[]>([]);

  const [loading, setLoading] = useState(true);

  const [loadingMore, setLoadingMore] = useState(false);



  const loadInitial = useCallback(async () => {

    setLoading(true);

    try {

      const batch = await fetchUserReviews(userId, REVIEWS_INITIAL_COUNT, 0);

      setReviews(batch);

    } finally {

      setLoading(false);

    }

  }, [userId]);



  const loadMore = useCallback(async () => {

    setLoadingMore(true);

    try {

      const batch = await fetchUserReviews(

        userId,

        REVIEWS_LOAD_MORE_COUNT,

        reviews.length

      );

      setReviews((prev) => [...prev, ...batch]);

    } finally {

      setLoadingMore(false);

    }

  }, [userId, reviews.length]);



  useEffect(() => {

    void loadInitial();

  }, [loadInitial]);



  const count = ratingCount ?? 0;

  const summary = formatRatingSummary(ratingAverage, count);

  const hasMore = reviews.length < count;



  return (

    <View style={[styles.section, embedded && styles.sectionEmbedded]}>

      <View style={styles.sectionHeader}>

        <Text style={styles.sectionTitle}>Avis</Text>

        <Text style={styles.sectionSummary}>{summary}</Text>

      </View>



      {loading ? (

        <ActivityIndicator color={colors.coral} style={styles.loader} />

      ) : reviews.length === 0 ? (

        <View style={styles.emptyCard}>

          <Text style={styles.emptyEmoji}>⭐</Text>

          <Text style={styles.emptyText}>{formatRatingCount(0)}</Text>

        </View>

      ) : (

        <>

          {reviews.map((review) => (

            <ReviewCard key={review.id} review={review} canReport={canReport} />

          ))}

          {hasMore ? (

            <Pressable

              style={styles.loadMore}

              disabled={loadingMore}

              onPress={() => void loadMore()}

            >

              {loadingMore ? (

                <ActivityIndicator color={colors.coral} size="small" />

              ) : (

                <Text style={styles.loadMoreText}>Voir +</Text>

              )}

            </Pressable>

          ) : null}

        </>

      )}

    </View>

  );

}



const styles = StyleSheet.create({

  section: { marginTop: spacing.lg },
  sectionEmbedded: {
    marginTop: 0,
    width: "100%",
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.card,
  },

  sectionHeader: {

    flexDirection: "row",

    alignItems: "baseline",

    justifyContent: "space-between",

    marginBottom: spacing.md,

  },

  sectionTitle: { ...text.h2 },

  sectionSummary: { ...text.caption, color: colors.slate, fontWeight: "600" },

  loader: { marginVertical: spacing.lg },

  emptyCard: {

    backgroundColor: colors.cloud,

    borderRadius: radius.lg,

    padding: spacing.lg,

    alignItems: "center",

  },

  emptyEmoji: { fontSize: 28, marginBottom: spacing.xs },

  emptyText: { ...text.body, color: colors.slate, textAlign: "center" },

  loadMore: { alignItems: "center", padding: spacing.md },

  loadMoreText: { color: colors.coral, fontWeight: "700" },

});


