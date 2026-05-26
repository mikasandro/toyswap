import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../src/theme/colors";

export default function ProfileScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.avatar}>👤</Text>
        <Text style={styles.name}>Parent ToySwappeur</Text>
        <Text style={styles.points}>1 200 pts</Text>
      </View>

      <Pressable style={styles.subCard}>
        <Text style={styles.subTitle}>Abonnement ToySwap Pro</Text>
        <Text style={styles.subPrice}>5,90 €/mois · 10 échanges/mois</Text>
        <Text style={styles.subCta}>S'abonner via Stripe →</Text>
      </Pressable>

      <View style={styles.menu}>
        {["Mes jouets", "Historique", "Parrainage", "RGPD & confidentialité"].map((item) => (
          <Text key={item} style={styles.menuItem}>
            {item}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  header: { alignItems: "center", marginBottom: spacing.lg },
  avatar: { fontSize: 48 },
  name: { fontSize: 20, fontWeight: "800", marginTop: 8 },
  points: { color: colors.coral, fontWeight: "700", marginTop: 4 },
  subCard: {
    backgroundColor: colors.sunshine,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  subTitle: { fontWeight: "800", fontSize: 16 },
  subPrice: { marginTop: 4 },
  subCta: { marginTop: 8, fontWeight: "700", color: colors.coral },
  menu: { gap: 12 },
  menuItem: {
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: radius.sm,
    fontWeight: "600",
  },
});
