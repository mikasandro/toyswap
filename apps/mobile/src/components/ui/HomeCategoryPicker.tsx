import type { ToyCategory } from "@loopi/shared";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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

interface HomeCategoryPickerProps {
  selected?: ToyCategory;
  onSelect: (category: ToyCategory | undefined) => void;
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

export function HomeCategoryPicker({ selected, onSelect }: HomeCategoryPickerProps) {
  const [expandedGroup, setExpandedGroup] = useState<GroupKey | null>(null);

  useEffect(() => {
    if (!selected) return;
    const group = groupForCategory(selected);
    if (group) setExpandedGroup(group);
  }, [selected]);

  function handleGroupPress(groupKey: GroupKey) {
    if (expandedGroup === groupKey) {
      setExpandedGroup(null);
      if (selected && groupForCategory(selected) === groupKey) {
        onSelect(undefined);
      }
      return;
    }

    setExpandedGroup(groupKey);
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
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subRow}
        >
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
        </ScrollView>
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
  subRow: {
    gap: spacing.md,
    paddingBottom: 2,
  },
  subItem: { alignItems: "center", width: 88 },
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
