import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../src/theme/colors";
import { text } from "../../src/theme/typography";

export default function SubscriptionCancelScreen() {
  const router = useRouter();

  return (
    <View style={styles.center}>
      <Text style={styles.emoji}>👋</Text>
      <Text style={text.h2}>Abonnement résilié</Text>
      <Text style={[text.body, styles.hint]}>
        Vous conservez Premium jusqu&apos;à la fin de la période en cours. Vous pourrez vous
        réabonner à tout moment depuis votre profil.
      </Text>
      <Pressable style={styles.btn} onPress={() => router.replace("/(tabs)/profile")}>
        <Text style={styles.btnText}>Retour au profil</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  emoji: { fontSize: 48, marginBottom: spacing.md },
  hint: { textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.lg },
  btn: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  btnText: { color: colors.white, fontFamily: text.label.fontFamily },
});
