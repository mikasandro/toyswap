import {
  DEFAULT_TOY_AGE_FROM,
  DEFAULT_TOY_AGE_TO,
  TOY_AGE_OPTIONS,
  getToyAgeOptionsFromMin,
  type ToyAgeLabel,
} from "@loopi/shared";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";

interface ToyAgeRangePickerProps {
  ageFrom: ToyAgeLabel;
  ageTo: ToyAgeLabel;
  onChangeFrom: (label: ToyAgeLabel) => void;
  onChangeTo: (label: ToyAgeLabel) => void;
  rangeError?: string | null;
}

type PickerTarget = "from" | "to" | null;

function AgeSelectBox({ value, onPress }: { value: string; onPress: () => void }) {
  return (
    <Pressable style={styles.select} onPress={onPress}>
      <Text style={styles.selectText} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.chevron}>▾</Text>
    </Pressable>
  );
}

export function ToyAgeRangePicker({
  ageFrom,
  ageTo,
  onChangeFrom,
  onChangeTo,
  rangeError,
}: ToyAgeRangePickerProps) {
  const [open, setOpen] = useState<PickerTarget>(null);
  const toOptions = getToyAgeOptionsFromMin(ageFrom);

  useEffect(() => {
    const toOrder = TOY_AGE_OPTIONS.find((o) => o.label === ageTo)?.sortOrder ?? 0;
    const fromOrder = TOY_AGE_OPTIONS.find((o) => o.label === ageFrom)?.sortOrder ?? 0;
    if (toOrder < fromOrder) {
      onChangeTo(ageFrom);
    }
  }, [ageFrom, ageTo, onChangeTo]);

  const modalOptions = open === "to" ? toOptions : TOY_AGE_OPTIONS;
  const modalTitle = open === "from" ? "Âge minimum (De)" : "Âge maximum (À)";

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Âge recommandé</Text>
      <Text style={styles.hint}>Indique la tranche d&apos;âge adaptée au jouet</Text>

      <View style={styles.row}>
        <Text style={styles.inlineLabel}>De</Text>
        <View style={styles.selectWrap}>
          <AgeSelectBox value={ageFrom} onPress={() => setOpen("from")} />
        </View>
        <Text style={styles.sep}>à</Text>
        <View style={styles.selectWrap}>
          <AgeSelectBox value={ageTo} onPress={() => setOpen("to")} />
        </View>
      </View>

      {rangeError ? <Text style={styles.error}>{rangeError}</Text> : null}

      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(null)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sheetTitle}>{modalTitle}</Text>
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {modalOptions.map((option) => {
                const active = open === "from" ? option.label === ageFrom : option.label === ageTo;
                return (
                  <Pressable
                    key={option.label}
                    style={[styles.option, active && styles.optionActive]}
                    onPress={() => {
                      if (open === "from") {
                        onChangeFrom(option.label);
                        const toOrder =
                          TOY_AGE_OPTIONS.find((o) => o.label === ageTo)?.sortOrder ?? 0;
                        if (toOrder < option.sortOrder) {
                          onChangeTo(option.label);
                        }
                      } else {
                        onChangeTo(option.label);
                      }
                      setOpen(null);
                    }}
                  >
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {option.label}
                    </Text>
                    {active ? <Text style={styles.check}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable style={styles.closeBtn} onPress={() => setOpen(null)}>
              <Text style={styles.closeBtnText}>Fermer</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export { DEFAULT_TOY_AGE_FROM, DEFAULT_TOY_AGE_TO };

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md },
  title: { fontWeight: "800", fontSize: 16, color: colors.deep },
  hint: { fontSize: 12, color: colors.slate, marginTop: 4, marginBottom: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  inlineLabel: {
    fontWeight: "700",
    fontSize: 15,
    color: colors.deep,
  },
  selectWrap: { flex: 1, minWidth: 0 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  selectText: { fontSize: 15, fontWeight: "600", color: colors.deep, flex: 1 },
  chevron: { fontSize: 14, color: colors.slate, marginLeft: spacing.xs },
  sep: {
    color: colors.slate,
    fontWeight: "700",
    fontSize: 15,
  },
  error: {
    color: colors.error,
    fontSize: 13,
    marginTop: spacing.sm,
    fontWeight: "600",
  },
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: "70%",
    padding: spacing.md,
    paddingBottom: spacing.lg,
  },
  sheetTitle: {
    fontWeight: "800",
    fontSize: 18,
    color: colors.deep,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  list: { maxHeight: 360 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: 4,
  },
  optionActive: { backgroundColor: colors.mintMuted },
  optionText: { fontSize: 16, color: colors.deep, fontWeight: "500" },
  optionTextActive: { fontWeight: "800" },
  check: { fontSize: 16, color: colors.mint, fontWeight: "800" },
  closeBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.cloud,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: "center",
  },
  closeBtnText: { fontWeight: "700", color: colors.deep },
});
