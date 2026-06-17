import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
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
import { colors, pastel, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface ListingAlertsPanelProps {
  userId: string | undefined;
  suggestedQuery?: string;
  inset?: boolean;
  variant?: "default" | "carousel";
}

function parseKeywords(raw: string): string[] {
  return [...new Set(raw.split(/[,;]+/).map((part) => part.trim()).filter((part) => part.length >= 2))];
}

export function ListingAlertsPanel({
  userId,
  suggestedQuery,
  inset = false,
  variant = "default",
}: ListingAlertsPanelProps) {
  const { tryShow } = usePremiumUpsell();
  const [alerts, setAlerts] = useState<ListingAlert[]>([]);
  const [draft, setDraft] = useState(suggestedQuery ?? "");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const isCarousel = variant === "carousel";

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

  async function handleCreate() {
    if (!userId) {
      Alert.alert("Connexion requise", "Connectez-vous pour créer une alerte.");
      return;
    }

    const keywords = parseKeywords(draft);
    if (keywords.length === 0) {
      Alert.alert("Mot-clé requis", "Saisissez au moins 2 caractères.");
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

  function renderStatus() {
    if (loading) {
      return <ActivityIndicator color={colors.coral} style={styles.loader} />;
    }
    if (alerts.length === 0) {
      return <Text style={[styles.empty, isCarousel && styles.emptyCarousel]}>Aucune alerte active.</Text>;
    }
    if (isCarousel) {
      const label = alerts.length === 1 ? "1 alerte active" : `${alerts.length} alertes actives`;
      return <Text style={styles.statusCarousel}>{label}</Text>;
    }
    return alerts.map((alert) => (
      <View key={alert.id} style={styles.alertRow}>
        <Text style={styles.alertQuery}>« {alert.queryText} »</Text>
        <Pressable onPress={() => void handleDelete(alert.id)}>
          <Text style={styles.delete}>Supprimer</Text>
        </Pressable>
      </View>
    ));
  }

  const content = (
    <>
      <View style={[styles.header, isCarousel && styles.headerCarousel]}>
        {isCarousel ? (
          <View style={styles.iconBadge}>
            <Text style={styles.icon}>🔔</Text>
          </View>
        ) : null}
        <View style={styles.headerText}>
          <Text style={[styles.title, isCarousel && styles.titleCarousel]}>
            {isCarousel ? "Alertes jouets" : "Alertes jouets 🔔"}
          </Text>
          <Text style={[styles.sub, isCarousel && styles.subCarousel]} numberOfLines={isCarousel ? 1 : undefined}>
            {isCarousel
              ? "Soyez notifié dès qu'un jouet correspond"
              : "Créez une alerte par mot-clé (ex. « Spiderman »). Séparez plusieurs mots-clés par une virgule."}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <TextInput
          style={[styles.input, isCarousel && styles.inputCarousel]}
          placeholder={isCarousel ? "Ex. Spiderman, Lego…" : "Ex. Spiderman, Lego, Peluche"}
          placeholderTextColor={colors.slateLight}
          value={draft}
          onChangeText={setDraft}
        />
        <Pressable
          style={[styles.addBtn, isCarousel && styles.addBtnCarousel, saving && styles.addBtnDisabled]}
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

      {renderStatus()}
    </>
  );

  if (isCarousel) {
    return (
      <View style={[styles.carouselWrap, inset && styles.carouselWrapInset]}>
        <LinearGradient
          colors={["#F5F0FF", "#E8DEFF", "#D4C4FF", "#B8A0F0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.carouselCard}
        >
          {content}
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, inset && styles.wrapInset]}>
      {content}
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
  wrapInset: {
    marginHorizontal: 0,
    marginBottom: 0,
  },
  carouselWrap: {
    flex: 1,
    borderRadius: radius.xl,
    ...shadows.soft,
  },
  carouselWrapInset: {
    marginBottom: 0,
  },
  carouselCard: {
    flex: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(124, 58, 237, 0.35)",
    overflow: "hidden",
  },
  header: {
    marginBottom: spacing.sm,
  },
  headerCarousel: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 22 },
  headerText: { flex: 1 },
  title: { ...text.h3, marginBottom: 4 },
  titleCarousel: {
    fontSize: 16,
    marginBottom: 2,
  },
  sub: { ...text.caption, color: colors.slate, marginBottom: spacing.sm },
  subCarousel: {
    marginBottom: 0,
    fontSize: 12,
  },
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
  inputCarousel: {
    paddingVertical: 8,
    fontSize: 13,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnCarousel: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  addBtnDisabled: { opacity: 0.6 },
  addBtnText: { color: colors.white, fontSize: 22, fontWeight: "700" },
  loader: { marginTop: spacing.sm },
  empty: { ...text.caption, color: colors.slate, marginTop: spacing.sm },
  emptyCarousel: { marginTop: spacing.xs, fontSize: 11 },
  statusCarousel: {
    ...text.caption,
    color: colors.slate,
    marginTop: spacing.xs,
    fontSize: 11,
  },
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
