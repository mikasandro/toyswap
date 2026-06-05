import type { ToyCategory } from "@loopi/shared";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getCategoryAllFilterEmoji } from "../../constants/categories";
import {
  CATEGORY_GROUPS,
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  colors,
  onGradient,
  pastel,
  radius,
  spacing,
} from "../../theme/colors";
import { ANDROID_TEXT_SAFE, text } from "../../theme/typography";

interface CategoryCarouselProps {
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
  /** Titre global optionnel (ex. page Recherche). */
  title?: string;
  /** Gouttière horizontale (0 si le parent fournit déjà le padding). */
  gutter?: number;
  /** Sans marge basse externe (conteneur Accueil). */
  inset?: boolean;
}

function CategoryItem({
  cat,
  selected,
  onSelect,
}: {
  cat: ToyCategory;
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
}) {
  const style = CATEGORY_STYLES[cat] ?? CATEGORY_STYLES.autre;
  const isActive = selected === cat;

  return (
    <Pressable style={styles.item} onPress={() => onSelect(isActive ? undefined : cat)}>
      <View
        style={[
          styles.circle,
          { backgroundColor: style.bg, borderColor: isActive ? style.accent : "rgba(45, 52, 54, 0.12)" },
          isActive && styles.circleActive,
        ]}
      >
        <Text style={styles.emoji}>{style.emoji}</Text>
      </View>
      <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={2}>
        {CATEGORY_LABELS[cat]}
      </Text>
    </Pressable>
  );
}

function CategoryGroupRow({
  groupKey,
  title,
  emoji,
  categories,
  selected,
  onSelect,
  showAllChip,
  allChipEmoji,
  gutter,
}: {
  groupKey: string;
  title: string;
  emoji: string;
  categories: readonly ToyCategory[];
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
  showAllChip?: boolean;
  allChipEmoji: string;
  gutter: number;
}) {
  const visibleCategories = categories.filter((cat) => cat !== "autre");

  return (
    <View style={styles.groupBlock}>
      <View style={[styles.groupHeader, { paddingHorizontal: gutter }]}>
        <Text style={styles.groupEmoji}>{emoji}</Text>
        <Text style={styles.groupTitle}>{title}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}
      >
        {showAllChip ? (
          <Pressable style={styles.item} onPress={() => onSelect(undefined)}>
            <View style={[styles.circle, !selected && styles.circleActiveAll]}>
              <Text style={styles.emoji}>{allChipEmoji}</Text>
            </View>
            <Text style={[styles.label, !selected && styles.labelActive]} numberOfLines={2}>
              Tout
            </Text>
          </Pressable>
        ) : null}
        {visibleCategories.map((cat) => (
          <CategoryItem key={`${groupKey}-${cat}`} cat={cat} selected={selected} onSelect={onSelect} />
        ))}
      </ScrollView>
    </View>
  );
}

export function CategoryCarousel({
  selected,
  onSelect,
  title,
  gutter = spacing.md,
  inset = false,
}: CategoryCarouselProps) {
  return (
    <View style={[styles.section, inset && styles.sectionInset]}>
      {title ? (
        <Text style={[styles.sectionTitle, { paddingHorizontal: gutter }]}>{title}</Text>
      ) : null}
      {CATEGORY_GROUPS.map((group) => (
        <CategoryGroupRow
          key={group.key}
          groupKey={group.key}
          title={group.title}
          emoji={group.emoji}
          categories={group.categories}
          selected={selected}
          onSelect={onSelect}
          showAllChip
          allChipEmoji={getCategoryAllFilterEmoji(group.key)}
          gutter={gutter}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg },
  sectionInset: { marginBottom: 0 },
  sectionTitle: {
    ...text.h2,
    color: onGradient.title,
    marginBottom: spacing.md,
  },
  groupBlock: { marginBottom: spacing.md },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.sm,
  },
  groupEmoji: { fontSize: 20 },
  groupTitle: {
    ...text.h3,
    color: onGradient.title,
    fontWeight: "800",
  },
  row: { gap: spacing.md },
  item: { alignItems: "center", width: 88 },
  circle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: 3,
    borderColor: "rgba(45, 52, 54, 0.12)",
  },
  circleActiveAll: {
    backgroundColor: pastel.sunshine,
    borderColor: colors.gold,
  },
  circleActive: {
    borderWidth: 3,
    transform: [{ scale: 1.06 }],
  },
  emoji: { fontSize: 24 },
  label: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    lineHeight: 14,
    color: onGradient.muted,
    textAlign: "center",
    width: "100%",
    paddingHorizontal: 2,
  },
  labelActive: {
    color: onGradient.title,
    fontFamily: text.label.fontFamily,
  },
});
