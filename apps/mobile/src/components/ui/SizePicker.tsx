import type { ToyCategory } from "@loopi/shared";
import {
  CLOTHING_SIZES,
  SHOE_SIZES,
  isClothingSizeCategory,
  isShoeCategory,
} from "@loopi/shared";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../theme/colors";

interface SizePickerProps {
  category: ToyCategory;
  value?: string;
  onChange: (size: string) => void;
}

export function SizePicker({ category, value, onChange }: SizePickerProps) {
  if (!isShoeCategory(category) && !isClothingSizeCategory(category)) {
    return null;
  }

  const sizes = isShoeCategory(category) ? SHOE_SIZES : CLOTHING_SIZES;
  const title = isShoeCategory(category) ? "Pointure" : "Taille";
  const hint = isShoeCategory(category)
    ? "Pointure enfant (EU)"
    : "Guide des tailles vêtements";

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{hint}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {sizes.map((size) => {
          const active = value === size;
          return (
            <Pressable
              key={size}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange(size)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{size}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  title: { fontWeight: "800", fontSize: 16, color: colors.deep },
  hint: { fontSize: 12, color: colors.slate, marginTop: 4, marginBottom: spacing.sm },
  row: { gap: 8, paddingVertical: 4 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.mint, borderColor: colors.mint },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.deep },
  chipTextActive: { color: colors.white, fontWeight: "800" },
});
