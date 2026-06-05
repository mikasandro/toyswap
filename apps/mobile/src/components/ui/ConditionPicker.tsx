import type { ToyCategory, ToyCondition } from "@loopi/shared";

import { getConditionPickerTitle } from "@loopi/shared";

import { Pressable, StyleSheet, Text, View } from "react-native";

import { getConditionOptions, TOY_CONDITIONS, colors, radius, spacing } from "../../theme/colors";

import { text } from "../../theme/typography";



interface ConditionPickerProps {

  category: ToyCategory;

  value: ToyCondition;

  onChange: (condition: ToyCondition) => void;

}



export function ConditionPicker({ category, value, onChange }: ConditionPickerProps) {

  const options = getConditionOptions(category);



  return (

    <View style={styles.wrap}>

      <Text style={styles.title}>{getConditionPickerTitle(category)}</Text>

      <Text style={styles.subtitle}>

        Soyez honnête sur l&apos;état — ça évite les mauvaises surprises après l&apos;échange.

      </Text>

      <View style={styles.list}>

        {TOY_CONDITIONS.map((key) => {

          const opt = options[key];

          const active = value === key;

          return (

            <Pressable

              key={key}

              style={[

                styles.card,

                { borderColor: active ? opt.color : colors.border },

                active && { backgroundColor: opt.bg },

              ]}

              onPress={() => onChange(key)}

            >

              <View style={[styles.iconWrap, { backgroundColor: opt.color }]}>

                <Text style={styles.emoji}>{opt.emoji}</Text>

              </View>

              <View style={styles.textBlock}>

                <Text style={[styles.cardLabel, active && { color: colors.deep }]}>

                  {opt.label}

                </Text>

                <Text style={styles.cardHint}>{opt.hint}</Text>

              </View>

              <View

                style={[

                  styles.radio,

                  active && { borderColor: opt.color, backgroundColor: opt.color },

                ]}

              >

                {active ? <Text style={styles.check}>✓</Text> : null}

              </View>

            </Pressable>

          );

        })}

      </View>

    </View>

  );

}



const styles = StyleSheet.create({

  wrap: { marginTop: spacing.md },

  title: {

    ...text.h2,

    color: colors.deep,

  },

  subtitle: {

    fontFamily: text.body.fontFamily,

    fontSize: 13,

    color: colors.slate,

    marginTop: 4,

    lineHeight: 18,

  },

  list: { gap: spacing.sm, marginTop: spacing.sm },

  card: {

    flexDirection: "row",

    alignItems: "center",

    backgroundColor: colors.white,

    borderRadius: radius.md,

    borderWidth: 2,

    padding: spacing.sm,

    paddingRight: spacing.md,

    gap: spacing.sm,

  },

  iconWrap: {

    width: 40,

    height: 40,

    borderRadius: 20,

    alignItems: "center",

    justifyContent: "center",

  },

  emoji: { fontSize: 18 },

  textBlock: { flex: 1 },

  cardLabel: {

    fontFamily: text.label.fontFamily,

    fontSize: 14,

    color: colors.deep,

  },

  cardHint: {

    fontFamily: text.caption.fontFamily,

    fontSize: 11,

    color: colors.slateLight,

    marginTop: 2,

  },

  radio: {

    width: 22,

    height: 22,

    borderRadius: 11,

    borderWidth: 2,

    borderColor: colors.border,

    alignItems: "center",

    justifyContent: "center",

  },

  check: {

    color: colors.white,

    fontSize: 12,

    fontWeight: "800",

  },

});


