import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "../../theme/colors";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
  readonly?: boolean;
}

export function StarRating({
  value,
  onChange,
  size = 28,
  readonly = false,
}: StarRatingProps) {
  const stars = [1, 2, 3, 4, 5];

  return (
    <View style={styles.row} accessibilityRole="adjustable">
      {stars.map((star) => {
        const filled = star <= value;
        const content = (
          <Text style={[styles.star, { fontSize: size, opacity: filled ? 1 : 0.35 }]}>
            ★
          </Text>
        );

        if (readonly || !onChange) {
          return (
            <View key={star} style={styles.starBtn}>
              {content}
            </View>
          );
        }

        return (
          <Pressable
            key={star}
            style={styles.starBtn}
            onPress={() => onChange(star)}
            accessibilityRole="button"
            accessibilityLabel={`${star} étoile${star > 1 ? "s" : ""}`}
          >
            {content}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  starBtn: { padding: 2 },
  star: { color: colors.coral, lineHeight: undefined },
});
