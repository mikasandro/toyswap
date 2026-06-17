import type { ListingGender, ToyCategory } from "@loopi/shared";
import { LISTING_GENDER_LABELS } from "@loopi/shared";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getCategoryAllFilterEmoji } from "../../constants/categories";
import {
  CATEGORY_GROUPS,
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  JOUETS_CATEGORIES,
  MODE_CATEGORIES,
  colors,
  onGradient,
  pastel,
  radius,
  spacing,
} from "../../theme/colors";
import { ANDROID_TEXT_SAFE, text } from "../../theme/typography";

type GroupKey = (typeof CATEGORY_GROUPS)[number]["key"];

export type ExpandedGroupKey = GroupKey;

export type ExchangeFilter = "all" | "swap" | "don";

const GENDER_FILTER_OPTIONS = ["girl", "boy"] as const satisfies readonly ListingGender[];

const EXCHANGE_FILTER_OPTIONS: { key: ExchangeFilter; label: string }[] = [
  { key: "all", label: "Tout" },
  { key: "swap", label: "Échange" },
  { key: "don", label: "Don" },
];

interface HomeCategoryPickerProps {
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
  exchangeFilter: ExchangeFilter;
  onExchangeFilterChange: (filter: ExchangeFilter) => void;
  genderFilters: ListingGender[];
  onGenderFiltersChange: (genders: ListingGender[]) => void;
  onExpandedGroupChange?: (group: GroupKey | null) => void;
}

function isJouetsCategory(category: ToyCategory): boolean {
  return (JOUETS_CATEGORIES as readonly string[]).includes(category);
}

function isModeCategory(category: ToyCategory): boolean {
  return (MODE_CATEGORIES as readonly string[]).includes(category);
}

function groupForCategory(category: ToyCategory): GroupKey | null {
  if (isJouetsCategory(category)) return "jouets";
  if (isModeCategory(category)) return "mode";
  return null;
}

export function HomeCategoryPicker({
  selected,
  onSelect,
  exchangeFilter,
  onExchangeFilterChange,
  genderFilters,
  onGenderFiltersChange,
  onExpandedGroupChange,
}: HomeCategoryPickerProps) {
  const [expandedGroup, setExpandedGroup] = useState<GroupKey | null>(null);

  function toggleGenderFilter(gender: ListingGender) {
    if (genderFilters.includes(gender)) {
      onGenderFiltersChange(genderFilters.filter((value) => value !== gender));
      return;
    }
    onGenderFiltersChange([...genderFilters, gender]);
  }

  function updateExpandedGroup(next: GroupKey | null) {
    if (expandedGroup === "mode" && next !== "mode") {
      onGenderFiltersChange([]);
    }
    setExpandedGroup(next);
  }

  useEffect(() => {
    if (!selected) return;
    const group = groupForCategory(selected);
    if (group) setExpandedGroup(group);
  }, [selected]);

  useEffect(() => {
    onExpandedGroupChange?.(expandedGroup);
  }, [expandedGroup, onExpandedGroupChange]);

  function handleGroupPress(groupKey: GroupKey) {
    if (expandedGroup === groupKey) {
      updateExpandedGroup(null);
      if (selected && groupForCategory(selected) === groupKey) {
        onSelect(undefined);
      }
      return;
    }

    updateExpandedGroup(groupKey);
    if (selected) {
      const currentGroup = groupForCategory(selected);
      if (currentGroup && currentGroup !== groupKey) {
        onSelect(undefined);
      }
    }
  }

  const activeGroup = CATEGORY_GROUPS.find((group) => group.key === expandedGroup);

  return (
    <View style={styles.section}>
      <View style={styles.groupButtons}>
        {CATEGORY_GROUPS.map((group) => {
          const isActive = expandedGroup === group.key;
          return (
            <Pressable
              key={group.key}
              style={[styles.groupBtn, isActive && styles.groupBtnActive]}
              onPress={() => handleGroupPress(group.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
            >
              <Text style={styles.groupBtnEmoji}>{group.emoji}</Text>
              <Text style={[styles.groupBtnLabel, isActive && styles.groupBtnLabelActive]}>
                {group.title}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {activeGroup ? (
        <>
          <View style={styles.exchangeRow}>
            {EXCHANGE_FILTER_OPTIONS.map((option) => {
              const active = exchangeFilter === option.key;
              return (
                <Pressable
                  key={option.key}
                  style={[styles.exchangeChip, active && styles.exchangeChipActive]}
                  onPress={() => onExchangeFilterChange(option.key)}
                >
                  <Text style={[styles.exchangeChipText, active && styles.exchangeChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeGroup.key === "mode" ? (
            <View style={styles.genderRow}>
              <View style={styles.genderRowInner}>
                {GENDER_FILTER_OPTIONS.map((gender) => {
                  const active = genderFilters.includes(gender);
                  return (
                    <Pressable
                      key={gender}
                      style={[styles.genderChip, active && styles.genderChipActive]}
                      onPress={() => toggleGenderFilter(gender)}
                    >
                      <Text style={[styles.genderChipText, active && styles.genderChipTextActive]}>
                        {LISTING_GENDER_LABELS[gender]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.subPanel}>
          <View style={styles.subGrid}>
            <Pressable style={styles.subItem} onPress={() => onSelect(undefined)}>
              <View style={[styles.subCircle, !selected && styles.subCircleActive]}>
                <Text style={styles.subEmoji}>{getCategoryAllFilterEmoji(activeGroup.key)}</Text>
              </View>
              <Text style={[styles.subLabel, !selected && styles.subLabelActive]}>Tout</Text>
            </Pressable>

            {activeGroup.categories
              .filter((cat) => cat !== "autre")
              .map((cat) => {
                const style = CATEGORY_STYLES[cat] ?? CATEGORY_STYLES.autre;
                const isActive = selected === cat;
                return (
                  <Pressable
                    key={cat}
                    style={styles.subItem}
                    onPress={() => onSelect(isActive ? undefined : cat)}
                  >
                    <View
                      style={[
                        styles.subCircle,
                        { backgroundColor: style.bg },
                        isActive && { borderColor: style.accent, ...styles.subCircleSelected },
                      ]}
                    >
                      <Text style={styles.subEmoji}>{style.emoji}</Text>
                    </View>
                    <Text style={[styles.subLabel, isActive && styles.subLabelActive]} numberOfLines={2}>
                      {CATEGORY_LABELS[cat]}
                    </Text>
                  </Pressable>
                );
              })}
          </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  groupButtons: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  groupBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: "rgba(45, 52, 54, 0.12)",
  },
  groupBtnActive: {
    backgroundColor: pastel.mint,
    borderColor: colors.eco,
  },
  groupBtnEmoji: { fontSize: 22 },
  groupBtnLabel: {
    ...text.label,
    ...ANDROID_TEXT_SAFE,
    fontSize: 14,
    color: onGradient.body,
    textAlign: "center",
    flexShrink: 1,
  },
  groupBtnLabelActive: {
    color: onGradient.title,
    fontWeight: "800",
  },
  exchangeRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  exchangeChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  exchangeChipActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  exchangeChipText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: onGradient.body,
  },
  exchangeChipTextActive: {
    color: colors.white,
    fontFamily: text.label.fontFamily,
  },
  genderRow: {
    alignItems: "center",
  },
  genderRowInner: {
    flexDirection: "row",
    width: "66%",
    gap: spacing.sm,
  },
  genderChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  genderChipActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  genderChipText: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: onGradient.body,
  },
  genderChipTextActive: {
    color: colors.white,
    fontFamily: text.label.fontFamily,
  },
  subPanel: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: "rgba(45, 52, 54, 0.12)",
  },
  subGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: spacing.md,
  },
  subItem: {
    alignItems: "center",
    width: "25%",
    paddingHorizontal: spacing.xs / 2,
  },
  subCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    borderWidth: 3,
    borderColor: "rgba(45, 52, 54, 0.12)",
  },
  subCircleActive: {
    backgroundColor: pastel.sunshine,
    borderColor: colors.gold,
  },
  subCircleSelected: {
    borderWidth: 3,
    transform: [{ scale: 1.06 }],
  },
  subEmoji: { fontSize: 24 },
  subLabel: {
    ...ANDROID_TEXT_SAFE,
    fontFamily: text.caption.fontFamily,
    fontSize: 11,
    lineHeight: 14,
    color: onGradient.muted,
    textAlign: "center",
    width: "100%",
    paddingHorizontal: 2,
  },
  subLabelActive: {
    color: onGradient.title,
    fontFamily: text.label.fontFamily,
  },
});
