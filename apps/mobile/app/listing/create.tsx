import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { createListing } from "../../src/services/listingService";
import { CATEGORY_LABELS, CONDITION_LABELS, colors, radius, spacing } from "../../src/theme/colors";
import type { ToyCategory, ToyCondition } from "../../../../packages/shared/src/types";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ToyCategory[];
const CONDITIONS = Object.keys(CONDITION_LABELS) as ToyCondition[];

export default function CreateListingScreen() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ToyCategory>("peluches");
  const [condition, setCondition] = useState<ToyCondition>("bon");
  const [ageMin, setAgeMin] = useState(3);
  const [ageMax, setAgeMax] = useState(8);
  const [isDonationOnly, setIsDonationOnly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hypothèse MVP : ownerId mock jusqu'à branchement auth
  const ownerId = "00000000-0000-0000-0000-000000000001";

  async function handlePublish() {
    if (title.length < 3 || description.length < 20) {
      setError("Titre (3+) et description (20+ caractères) requis.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const id = await createListing({
        title,
        description,
        category,
        condition,
        ageMin,
        ageMax,
        isDonationOnly,
        photoUris: [],
        ownerId,
      });
      router.replace(`/listing/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur publication");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Titre du jouet</Text>
      <Text style={styles.hint}>{title.length}/80 — ex. « Lego City pompiers »</Text>

      <Text style={styles.label}>Description</Text>
      <Text style={styles.hint}>État, contenu, marque, défauts éventuels…</Text>

      <Text style={styles.label}>Catégorie : {CATEGORY_LABELS[category]}</Text>
      <View style={styles.chips}>
        {CATEGORIES.slice(0, 5).map((c) => (
          <Pressable
            key={c}
            style={[styles.chip, category === c && styles.chipActive]}
            onPress={() => setCategory(c)}
          >
            <Text style={styles.chipText}>{CATEGORY_LABELS[c]}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>État : {CONDITION_LABELS[condition]}</Text>

      <Pressable
        style={[styles.toggle, isDonationOnly && styles.toggleActive]}
        onPress={() => setIsDonationOnly(!isDonationOnly)}
      >
        <Text style={styles.toggleText}>
          {isDonationOnly ? "🎁 Don uniquement" : "🔄 Ouvert à l'échange"}
        </Text>
      </Pressable>

      <Text style={styles.points}>+300 pts à la publication ✨</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[styles.submit, submitting && { opacity: 0.6 }]}
        onPress={handlePublish}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitText}>Publier l'annonce</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  label: { fontWeight: "700", color: colors.deep, marginTop: spacing.md },
  hint: { color: colors.slate, fontSize: 13, marginBottom: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  chipActive: { backgroundColor: colors.sunshine, borderColor: colors.coral },
  chipText: { fontSize: 13, fontWeight: "600" },
  toggle: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  toggleActive: { backgroundColor: colors.eco, borderColor: colors.success },
  toggleText: { fontWeight: "600", textAlign: "center" },
  points: { color: colors.coral, fontWeight: "700", marginTop: spacing.md },
  error: { color: colors.error, marginTop: spacing.sm },
  submit: {
    marginTop: spacing.lg,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    padding: 16,
    alignItems: "center",
  },
  submitText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
