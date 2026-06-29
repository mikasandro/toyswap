import { EXCHANGE_CLEANLINESS_NOTICE } from "@loopi/shared";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ExchangeCleanlinessNoticeProps {
  compact?: boolean;
}

export function ExchangeCleanlinessNotice({ compact }: ExchangeCleanlinessNoticeProps) {
  return (
    <View style={[styles.box, compact && styles.boxCompact]}>
      <Text style={styles.title}>{EXCHANGE_CLEANLINESS_NOTICE.title}</Text>
      <Text style={styles.body}>{EXCHANGE_CLEANLINESS_NOTICE.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.mintMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(46, 204, 113, 0.35)",
  },
  boxCompact: {
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    color: colors.deep,
  },
  body: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginTop: 4,
    lineHeight: 17,
  },
});
