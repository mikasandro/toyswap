import { StyleSheet, Text, View } from "react-native";
import { formatRatingAverage, formatRatingCount } from "@loopi/shared";
import { StarRating } from "./StarRating";
import { colors, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ProfileRatingBadgeProps {
  ratingAverage?: number;
  ratingCount?: number;
  compact?: boolean;
}

export function ProfileRatingBadge({
  ratingAverage,
  ratingCount,
  compact = false,
}: ProfileRatingBadgeProps) {
  const count = ratingCount ?? 0;
  const formatted = formatRatingAverage(ratingAverage);

  if (!formatted || count === 0) {
    return (
      <Text style={[styles.noRating, compact && styles.noRatingCompact]}>
        {formatRatingCount(0)}
      </Text>
    );
  }

  const rounded = Math.round(ratingAverage ?? 0);

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      <StarRating value={rounded} readonly size={compact ? 14 : 18} />
      <Text style={[styles.average, compact && styles.averageCompact]}>{formatted}</Text>
      <Text style={[styles.count, compact && styles.countCompact]}>
        ({formatRatingCount(count)})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  rowCompact: { marginTop: 4 },
  average: { ...text.label, fontSize: 16, color: colors.deep },
  averageCompact: { fontSize: 14 },
  count: { ...text.caption, color: colors.slate },
  countCompact: { fontSize: 12 },
  noRating: { ...text.caption, color: colors.slate, marginTop: spacing.sm },
  noRatingCompact: { marginTop: 4, fontSize: 12 },
});
