import { StyleSheet, Text, View } from "react-native";

import { colors, pastel, radius, shadows, spacing } from "../../theme/colors";

import { text } from "../../theme/typography";

interface HeroBannerProps {
  /** Sans marges externes (conteneur Accueil gère gouttière + espacement). */
  inset?: boolean;
}

export function HeroBanner({ inset = false }: HeroBannerProps) {
  return (
    <View style={[styles.wrap, inset && styles.wrapInset]}>
      <View style={styles.accentBar} />
      <View style={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Échange & don</Text>
        </View>
        <Text style={text.hero}>Chaque objet mérite une nouvelle histoire</Text>
      </View>
    </View>
  );
}



const styles = StyleSheet.create({

  wrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    borderRadius: radius.lg,

    overflow: "hidden",

    backgroundColor: pastel.hero,

    flexDirection: "row",

    borderWidth: 1,

    borderColor: "rgba(59, 157, 255, 0.45)",

    ...shadows.card,
  },
  wrapInset: {
    marginHorizontal: 0,
    marginBottom: 0,
  },
  accentBar: {

    width: 5,

    backgroundColor: colors.coral,

  },

  content: {

    flex: 1,

    padding: spacing.md,

    paddingVertical: spacing.lg,

  },

  badge: {

    alignSelf: "flex-start",

    backgroundColor: colors.coral,

    borderRadius: radius.pill,

    paddingHorizontal: 10,

    paddingVertical: 4,

    marginBottom: spacing.sm,

  },

  badgeText: {

    fontFamily: text.caption.fontFamily,

    fontSize: 11,

    color: colors.white,

  },

});

