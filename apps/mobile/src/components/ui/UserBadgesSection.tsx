import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { BadgeGrid } from "./BadgeGrid";
import { useUserBadges } from "../../hooks/useUserBadges";
import { colors, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

export function UserBadgesSection() {
  const { badges, loading, error, pointsTotal, isLoggedIn, refresh } = useUserBadges();

  if (!isLoggedIn) {
    return (
      <View style={styles.guestWrap}>
        <Text style={styles.guestText}>Connectez-vous pour voir vos badges 🏅</Text>
      </View>
    );
  }

  if (loading) {
    return <ActivityIndicator color={colors.mint} style={styles.loader} />;
  }

  if (error) {
    return (
      <View style={styles.errorWrap}>
        <Text style={text.body}>{error}</Text>
        <Pressable onPress={() => void refresh()}>
          <Text style={styles.retry}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <BadgeGrid badges={badges} pointsTotal={pointsTotal} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  guestWrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    alignItems: "center",
  },
  guestText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
    textAlign: "center",
  },
  loader: { marginVertical: spacing.lg },
  errorWrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    alignItems: "center",
    gap: spacing.sm,
  },
  retry: {
    fontFamily: text.label.fontFamily,
    color: colors.mint,
    fontSize: 14,
  },
});
