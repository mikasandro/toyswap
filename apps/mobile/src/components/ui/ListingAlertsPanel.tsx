import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { usePremiumUpsell } from "../../contexts/PremiumUpsellContext";
import {
  createListingAlert,
  deleteListingAlert,
  fetchMyListingAlerts,
  type ListingAlert,
} from "../../services/alertService";
import { FREE_LISTING_ALERTS_LIMIT } from "@loopi/shared";
import { getAlertKeywordSuggestions } from "../../utils/smartSearch";
import { colors, pastel, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ListingAlertsPanelProps {
  userId: string | undefined;
  suggestedQuery?: string;
}

function parseKeywords(raw: string): string[] {
  return [...new Set(raw.split(/[,;]+/).map((part) => part.trim()).filter((part) => part.length >= 2))];
}

export function ListingAlertsPanel({ userId, suggestedQuery }: ListingAlertsPanelProps) {
  const { tryShow } = usePremiumUpsell();
  const [alerts, setAlerts] = useState<ListingAlert[]>([]);
  const [draft, setDraft] = useState(suggestedQuery ?? "");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!userId) {
      setAlerts([]);
      return;
    }
    setLoading(true);
    try {
      setAlerts(await fetchMyListingAlerts(userId));
    } catch {
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (suggestedQuery && !draft) {
      setDraft(suggestedQuery);
    }
  }, [suggestedQuery, draft]);

  const keywordSuggestions = useMemo(
    () => getAlertKeywordSuggestions(suggestedQuery ?? draft, alerts.map((a) => a.queryText)),
    [alerts, draft, suggestedQuery]
  );

  async function handleCreate() {
    if (!userId) {
      Alert.alert("Connexion requise", "Connectez-vous pour créer une alerte.");
      return;
    }

    const keywords = parseKeywords(draft);
    if (keywords.length === 0) {
      Alert.alert("Mot-clé requis", "Saisissez au moins 2 caractères ou choisissez une suggestion.");
      return;
    }

    setSaving(true);
    try {
      let created = 0;
      for (const keyword of keywords) {
        try {
          await createListingAlert(userId, keyword);
          created += 1;
        } catch (e) {
          const message = e instanceof Error ? e.message : "";
          if (!message.includes("déjà une alerte")) throw e;
        }
      }
      setDraft("");
      const updated = await fetchMyListingAlerts(userId);
      setAlerts(updated);

      if (updated.length >= FREE_LISTING_ALERTS_LIMIT) {
        void tryShow("alert_limit");
      }

      Alert.alert(
        created > 1 ? "Alertes créées" : "Alerte créée",
        created > 0
          ? `Vous serez notifié dès qu'un jouet correspondant sera publié.`
          : "Ces mots-clés ont déjà une alerte active."
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (message === "ALERT_LIMIT_REACHED") {
        void tryShow("alert_limit");
        return;
      }
      Alert.alert("Erreur", message || "Impossible de créer l'alerte.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(alertId: string) {
    if (!userId) return;
    try {
      await deleteListingAlert(alertId, userId);
      await load();
    } catch (e) {
      Alert.alert("Erreur", e instanceof Error ? e.message : "Suppression impossible.");
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Alertes jouets 🔔</Text>
      <Text style={styles.sub}>
        Créez une alerte par mot-clé (ex. « Spiderman »). Séparez plusieurs mots-clés par une virgule.
      </Text>

      <View style={styles.row}>
        <TextInput
          style={styles.input}
          placeholder="Ex. Spiderman, Lego, Peluche"
          placeholderTextColor={colors.slateLight}
          value={draft}
          onChangeText={setDraft}
        />
        <Pressable
          style={[styles.addBtn, saving && styles.addBtnDisabled]}
          onPress={() => void handleCreate()}
          disabled={saving || parseKeywords(draft).length === 0}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Text style={styles.addBtnText}>+</Text>
          )}
        </Pressable>
      </View>

      {keywordSuggestions.length > 0 ? (
        <View style={styles.suggestionsBlock}>
          <Text style={styles.suggestionsLabel}>Suggestions de mots-clés</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {keywordSuggestions.map((keyword) => (
              <Pressable
                key={keyword}
                style={styles.chip}
                onPress={() => setDraft(keyword)}
              >
                <Text style={styles.chipText}>{keyword}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.coral} style={styles.loader} />
      ) : alerts.length === 0 ? (
        <Text style={styles.empty}>Aucune alerte active.</Text>
      ) : (
        alerts.map((alert) => (
          <View key={alert.id} style={styles.alertRow}>
            <Text style={styles.alertQuery}>« {alert.queryText} »</Text>
            <Pressable onPress={() => void handleDelete(alert.id)}>
              <Text style={styles.delete}>Supprimer</Text>
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: pastel.lavender,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(124, 58, 237, 0.2)",
  },
  title: { ...text.h3, marginBottom: 4 },
  sub: { ...text.caption, color: colors.slate, marginBottom: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  input: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    fontFamily: text.body.fontFamily,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: { color: colors.white, fontSize: 22, fontWeight: "700" },
  suggestionsBlock: { marginTop: spacing.sm },
  suggestionsLabel: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginBottom: 6,
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontFamily: text.caption.fontFamily, fontSize: 12, color: colors.deep },
  loader: { marginTop: spacing.sm },
  empty: { ...text.caption, color: colors.slate, marginTop: spacing.sm },
  alertRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  alertQuery: { fontFamily: text.label.fontFamily, fontSize: 13, flex: 1 },
  delete: { color: colors.error, fontSize: 12, fontWeight: "600" },
});
