import { ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ProfilePlaceholderScreenProps {
  emoji: string;
  title: string;
  description: string;
}

export function ProfilePlaceholderScreen({
  emoji,
  title,
  description,
}: ProfilePlaceholderScreenProps) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={[text.body, styles.description]}>{description}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Fonctionnalité à venir</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    ...shadows.card,
  },
  emoji: { fontSize: 48, marginBottom: spacing.md },
  title: {
    ...text.h2,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  description: {
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  badge: {
    backgroundColor: colors.skyMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: "rgba(59, 157, 255, 0.35)",
  },
  badgeText: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: colors.deep,
  },
});
