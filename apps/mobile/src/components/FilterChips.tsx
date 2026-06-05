import type { ToyCategory } from "@loopi/shared";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { CATEGORY_GROUPS, CATEGORY_LABELS, colors, radius } from "../theme/colors";
import { text } from "../theme/typography";

interface FilterChipsProps {
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
}

const CATEGORIES = CATEGORY_GROUPS.flatMap((group) =>
  [...group.categories].filter((cat) => cat !== "autre")
) as ToyCategory[];

export function FilterChips({ selected, onSelect }: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Pressable
        style={[styles.chip, !selected && styles.chipActive]}
        onPress={() => onSelect(undefined)}
      >
        <Text style={[styles.chipText, !selected && styles.chipTextActive]}>Tout</Text>
      </Pressable>
      {CATEGORIES.map((cat) => {
        const active = selected === cat;
        return (
          <Pressable
            key={cat}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(cat)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {CATEGORY_LABELS[cat]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4 },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  chipText: {
    fontFamily: text.label.fontFamily,
    fontSize: 12,
    color: colors.slate,
  },
  chipTextActive: { color: colors.white },
});
