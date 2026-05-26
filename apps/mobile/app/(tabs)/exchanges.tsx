import { StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "../../src/theme/colors";

export default function ExchangesScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mes échanges</Text>
      <Text style={styles.hint}>En cours · Historique · Suivi colis</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  title: { fontSize: 22, fontWeight: "800" },
  hint: { color: colors.slate, marginTop: 8 },
});
