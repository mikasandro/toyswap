import { StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "../../src/theme/colors";

export default function ListingDetailScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.photoPlaceholder}>
        <Text style={{ fontSize: 48 }}>📷</Text>
        <Text style={styles.photoHint}>Jusqu'à 6 photos</Text>
      </View>
      <Text style={styles.title}>Détail annonce</Text>
      <Text style={styles.meta}>Catégorie · État · Âge recommandé</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  photoPlaceholder: {
    height: 220,
    backgroundColor: colors.white,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  photoHint: { color: colors.slate, marginTop: 8 },
  title: { fontSize: 22, fontWeight: "800" },
  meta: { color: colors.slate, marginTop: 8 },
});
