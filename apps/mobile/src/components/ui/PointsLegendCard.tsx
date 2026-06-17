import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export function PointsLegendCard() {
  return (
    <View style={styles.legend}>
      <Text style={styles.legendTitle}>Comment gagner des points ? ✨</Text>
      <Text style={styles.legendItem}>📦 Publier un jouet = 300 pts</Text>
      <Text style={styles.legendItem}>✅ Échange ou don confirmé = 100 pts</Text>
      <Text style={styles.legendItem}>👥 Parrainer un ami = 1000 pts</Text>
      <Text style={styles.legendItem}>
        🏅 Badges débloqués à 300, 900, 1500, 3000, 4500 et 6000 pts
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.mintMuted,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.lg,
    gap: 6,
  },
  legendTitle: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    marginBottom: 4,
  },
  legendItem: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
  },
});
