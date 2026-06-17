import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  getPopularCities,
  searchCommunes,
  type Commune,
} from "../../services/communeService";
import { colors, radius, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";

interface CityPickerProps {
  value: Commune | null;
  onChange: (city: Commune) => void;
  onDetectCity?: () => Promise<Commune>;
}

function communeKey(item: Commune): string {
  return item.code ?? `${item.name}-${item.postalCode}`;
}

export function CityPicker({ value, onChange, onDetectCity }: CityPickerProps) {
  const listRef = useRef<FlatList<Commune>>(null);
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState<Commune[]>(getPopularCities());
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setCities(getPopularCities());
      setSearchError(null);
      setSearching(false);
      return;
    }

    setSearching(true);
    setSearchError(null);
    const timer = setTimeout(() => {
      void searchCommunes(q)
        .then((results) => {
          setCities(results);
          if (results.length === 0) {
            setSearchError("Aucune commune trouvée — vérifiez l’orthographe.");
          }
        })
        .catch((error) => {
          setCities([]);
          setSearchError(error instanceof Error ? error.message : "Recherche impossible.");
        })
        .finally(() => setSearching(false));
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  async function handleDetect() {
    if (!onDetectCity) return;
    setDetecting(true);
    setDetectError(null);
    try {
      const city = await onDetectCity();
      setSearchError(null);
      setQuery("");
      setCities(getPopularCities());
      onChange(city);
    } catch (error) {
      setDetectError(error instanceof Error ? error.message : "Détection impossible.");
    } finally {
      setDetecting(false);
    }
  }

  const showPopularHint = query.trim().length < 2;

  return (
    <View style={styles.wrap}>
      {value ? (
        <View style={styles.selectedPill}>
          <Text style={styles.selectedText}>📍 {value.label}</Text>
        </View>
      ) : (
        <Text style={styles.hint}>
          Tapez au moins 2 lettres (ex. « Aubagne », « Marseille ») ou un code postal (ex. 13009).
        </Text>
      )}

      {onDetectCity ? (
        <Pressable
          style={[styles.detectBtn, detecting && styles.detectBtnDisabled]}
          onPress={() => void handleDetect()}
          disabled={detecting}
        >
          {detecting ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Text style={styles.detectBtnText}>📍 Détecter ma commune (GPS)</Text>
          )}
        </Pressable>
      ) : null}

      {detectError ? <Text style={styles.error}>{detectError}</Text> : null}

      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher : Aubagne, Marseille, 13009…"
        placeholderTextColor={colors.slateLight}
        autoCorrect={false}
        autoCapitalize="words"
      />

      {showPopularHint ? (
        <Text style={styles.sectionLabel}>Villes populaires · ou recherchez la vôtre</Text>
      ) : null}

      {searching ? <ActivityIndicator color={colors.coral} style={styles.searchLoader} /> : null}
      {searchError && !value ? <Text style={styles.error}>{searchError}</Text> : null}

      <FlatList
        ref={listRef}
        data={cities}
        keyExtractor={communeKey}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        nestedScrollEnabled
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={({ index }) => {
          setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true }), 120);
        }}
        renderItem={({ item }) => {
          const selected =
            value?.name === item.name &&
            value.postalCode === item.postalCode &&
            (value.code == null || value.code === item.code);
          return (
            <Pressable
              style={[styles.row, selected && styles.rowSelected]}
              onPress={() => onChange(item)}
            >
              <Text style={[styles.rowName, selected && styles.rowNameSelected]}>{item.name}</Text>
              <Text style={[styles.rowMeta, selected && styles.rowMetaSelected]}>{item.postalCode}</Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          !searching && query.trim().length >= 2 ? (
            <Text style={styles.empty}>Aucune commune — essayez « Aubagne » ou un code postal.</Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.sm,
  },
  selectedPill: {
    alignSelf: "flex-start",
    backgroundColor: colors.mintMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: spacing.sm,
  },
  selectedText: {
    fontFamily: text.label.fontFamily,
    fontSize: 14,
    color: colors.deep,
  },
  hint: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
    marginBottom: spacing.sm,
    lineHeight: 18,
  },
  sectionLabel: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
    marginBottom: spacing.xs,
  },
  detectBtn: {
    backgroundColor: colors.sky,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  detectBtnDisabled: { opacity: 0.7 },
  detectBtnText: {
    fontFamily: text.label.fontFamily,
    color: colors.white,
    fontSize: 14,
  },
  error: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.error,
    marginBottom: spacing.sm,
  },
  search: {
    backgroundColor: colors.cloud,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.deep,
    marginBottom: spacing.sm,
  },
  searchLoader: { marginBottom: spacing.sm },
  list: {
    maxHeight: 220,
  },
  listContent: {
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    marginBottom: 4,
  },
  rowSelected: {
    backgroundColor: colors.mintMuted,
  },
  rowName: {
    fontFamily: text.body.fontFamily,
    fontSize: 15,
    color: colors.deep,
    flex: 1,
    paddingRight: spacing.sm,
  },
  rowNameSelected: {
    fontFamily: text.label.fontFamily,
    color: colors.deep,
  },
  rowMeta: {
    fontFamily: text.caption.fontFamily,
    fontSize: 12,
    color: colors.slate,
  },
  rowMetaSelected: {
    color: colors.deep,
  },
  empty: {
    fontFamily: text.caption.fontFamily,
    fontSize: 13,
    color: colors.slate,
    textAlign: "center",
    paddingVertical: spacing.md,
  },
});
