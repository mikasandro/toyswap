import type { ToyCategory } from "@loopi/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  CATEGORY_GROUPS,
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  colors,
  radius,
  spacing,
} from "../../theme/colors";

interface GroupedCategoryChipsProps {
  selected: ToyCategory;
  onSelect: (category: ToyCategory) => void;
}

export function GroupedCategoryChips({ selected, onSelect }: GroupedCategoryChipsProps) {
  return (
    <View style={styles.wrap}>
      {CATEGORY_GROUPS.map((group) => (
        <View key={group.key} style={styles.group}>
          <View style={styles.groupHeader}>
            <Text style={styles.groupEmoji}>{group.emoji}</Text>
            <Text style={styles.groupTitle}>{group.title}</Text>
          </View>
          <View style={styles.chips}>
            {group.categories.map((cat) => {
              const active = selected === cat;
              const style = CATEGORY_STYLES[cat] ?? CATEGORY_STYLES.autre;
              return (
                <Pressable
                  key={cat}
                  style={[
                    styles.chip,
                    active && { backgroundColor: style.bg, borderColor: style.accent },
                  ]}
                  onPress={() => onSelect(cat)}
                >
                  <Text style={styles.chipEmoji}>{style.emoji}</Text>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {CATEGORY_LABELS[cat]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  groupEmoji: { fontSize: 18 },
  groupTitle: {
    fontWeight: "800",
    fontSize: 16,
    color: colors.deep,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E8ECF0",
  },
  chipEmoji: { fontSize: 14 },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.deep },
  chipTextActive: { fontWeight: "800" },
});
