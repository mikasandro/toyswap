import { Pressable, StyleSheet, Text, View } from "react-native";
import { onGradient, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

const RANK_MEDALS = ["🥇", "🥈", "🥉"] as const;

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Médailles or / argent / bronze après le titre. */
  showRankMedals?: boolean;
  /** Gouttière horizontale (0 si le parent fournit déjà le padding). */
  gutter?: number;
  /** Marge basse réduite quand le contenu suit immédiatement (ex. Top Loopiz). */
  tightBottom?: boolean;
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel = "Voir tout",
  onAction,
  showRankMedals = false,
  gutter = spacing.md,
  tightBottom = false,
}: SectionHeaderProps) {
  return (
    <View
      style={[
        styles.wrap,
        { paddingHorizontal: gutter },
        tightBottom && styles.wrapTightBottom,
      ]}
    >
      <View style={styles.left}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {showRankMedals ? (
            <View style={styles.medals}>
              {RANK_MEDALS.map((medal) => (
                <Text key={medal} style={styles.medal}>
                  {medal}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.action}>{actionLabel} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  wrapTightBottom: {
    marginBottom: spacing.sm,
  },
  left: { flex: 1, paddingRight: spacing.sm },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  medals: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  medal: {
    fontSize: 16,
    lineHeight: 20,
  },
  title: {
    ...text.h2,
    color: onGradient.title,
  },
  subtitle: {
    fontFamily: text.body.fontFamily,
    fontSize: 13,
    color: onGradient.body,
    marginTop: 4,
  },
  action: {
    fontFamily: text.label.fontFamily,
    fontSize: 13,
    color: onGradient.accent,
  },
});
