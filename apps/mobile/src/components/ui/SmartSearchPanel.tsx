import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  analyzeSearchIntent,
  getDefaultSearchSuggestions,
  type SmartSearchResult,
} from "../../utils/smartSearch";
import { colors, pastel, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import { CATEGORY_LABELS } from "../../theme/colors";
import type { ToyCategory } from "@loopi/shared";

interface SmartSearchPanelProps {
  query: string;
  onSuggestionPress: (suggestion: string) => void;
  onCategoryPress?: (category: ToyCategory) => void;
}

export function SmartSearchPanel({
  query,
  onSuggestionPress,
  onCategoryPress,
}: SmartSearchPanelProps) {
  const intent: SmartSearchResult = analyzeSearchIntent(query);
  const chips = query.trim() ? [] : getDefaultSearchSuggestions();

  if (!query.trim() && chips.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Recherche intelligente ✨</Text>
      {query.trim() ? (
        <>
          {intent.hints.length > 0 ? (
            <Text style={styles.hint}>
              Recherche élargie : {intent.hints.join(" · ")}
            </Text>
          ) : (
            <Text style={styles.hint}>
              Nous élargissons votre recherche avec des synonymes et catégories proches.
            </Text>
          )}
          {intent.keywords.length > 0 ? (
            <View style={styles.chipRow}>
              {intent.keywords.slice(0, 6).map((keyword) => (
                <Pressable
                  key={keyword}
                  style={styles.chip}
                  onPress={() => onSuggestionPress(keyword)}
                >
                  <Text style={styles.chipText}>{keyword}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {intent.suggestedCategories.length > 0 && onCategoryPress ? (
            <View style={styles.chipRow}>
              {intent.suggestedCategories.slice(0, 4).map((cat) => (
                <Pressable
                  key={cat}
                  style={styles.chip}
                  onPress={() => onCategoryPress(cat)}
                >
                  <Text style={styles.chipText}>{CATEGORY_LABELS[cat]}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <>
          <Text style={styles.hint}>Décrivez l&apos;envie de votre enfant :</Text>
          <View style={styles.chipRow}>
            {chips.map((chip) => (
              <Pressable key={chip} style={styles.chip} onPress={() => onSuggestionPress(chip)}>
                <Text style={styles.chipText}>{chip}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: pastel.sky,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(59, 157, 255, 0.25)",
  },
  title: { ...text.label, fontSize: 14, marginBottom: 6 },
  hint: { ...text.caption, color: colors.slate, marginBottom: spacing.sm },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontFamily: text.caption.fontFamily, fontSize: 12, color: colors.deep },
});
