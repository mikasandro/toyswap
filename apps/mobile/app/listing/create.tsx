import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ListingPhotoImage } from "../../src/components/ui/ListingPhotoImage";
import {
  createListing,
  fetchListingForEdit,
  updateListing,
} from "../../src/services/listingService";
import { GroupedCategoryChips } from "../../src/components/ui/GroupedCategoryChips";
import { ExchangeCleanlinessNotice } from "../../src/components/ui/ExchangeCleanlinessNotice";
import { ConditionPicker } from "../../src/components/ui/ConditionPicker";
import { SizePicker } from "../../src/components/ui/SizePicker";
import { ToyAgeRangePicker } from "../../src/components/ui/ToyAgeRangePicker";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import type { DeliveryMethod, ListingGender, ToyCategory, ToyCondition } from "@loopi/shared";
import {
  CLOTHING_DEFAULT_AGE,
  DEFAULT_TOY_AGE_FROM,
  DEFAULT_TOY_AGE_TO,
  DONATION_DELIVERY_METHODS,
  isModeCategory,
  LISTING_GENDER_LABELS,
  MAX_LISTING_PHOTOS,
  TOY_AGE_OPTIONS,
  categoryShowsRecommendedAge,
  deliveryMethodIcon,
  deliveryMethodLabel,
  formatToyAgeRangeLabel,
  getToyAgeRangeYears,
  isValidToyAgeRange,
  needsSizeLabel,
  normalizeSizeLabel,
  parseOriginalValueEurInput,
  isValidOriginalValueEur,
  MIN_ORIGINAL_VALUE_EUR,
  MAX_ORIGINAL_VALUE_EUR,
  type ToyAgeLabel,
} from "@loopi/shared";
import { getErrorMessage } from "../../src/utils/errors";
import { useListingPhotoPicker } from "../../src/hooks/useListingPhotoPicker";

function ageYearsToLabels(ageMin: number, ageMax: number): { from: ToyAgeLabel; to: ToyAgeLabel } {
  const fromOpt =
    [...TOY_AGE_OPTIONS].reverse().find((option) => option.ageYears <= ageMin) ?? TOY_AGE_OPTIONS[0];
  const toOpt =
    TOY_AGE_OPTIONS.find((option) => option.ageYears >= ageMax) ??
    TOY_AGE_OPTIONS[TOY_AGE_OPTIONS.length - 1];
  return { from: fromOpt.label, to: toOpt.label };
}

export default function CreateListingScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const isEdit = !!editId;
  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ToyCategory>("peluches");
  const [condition, setCondition] = useState<ToyCondition>("bon");
  const [ageFrom, setAgeFrom] = useState<ToyAgeLabel>(DEFAULT_TOY_AGE_FROM);
  const [ageTo, setAgeTo] = useState<ToyAgeLabel>(DEFAULT_TOY_AGE_TO);
  const [ageRangeError, setAgeRangeError] = useState<string | null>(null);
  const [allowedDeliveryMethods, setAllowedDeliveryMethods] = useState<DeliveryMethod[]>([
    ...DONATION_DELIVERY_METHODS,
  ]);
  const [listingGender, setListingGender] = useState<ListingGender | null>(null);
  const [sizeLabel, setSizeLabel] = useState<string | undefined>();
  const [originalValueInput, setOriginalValueInput] = useState("");
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(!!editId);

  const { canAddMore, pickPhotos, pickFromLibrary, pickFromCamera } = useListingPhotoPicker({
    photoUris,
    onPhotosChange: setPhotoUris,
    onError: setError,
  });

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Modifier le don ✏️" : "Publier un don",
    });
  }, [isEdit, navigation]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      router.replace("/(tabs)/search");
      return;
    }
    if (!initialized) return;
    if (!session?.user) {
      router.replace("/(auth)/login");
    }
  }, [session, initialized, router]);

  useEffect(() => {
    if (!editId || !session?.user) return;

    void (async () => {
      setLoadingEdit(true);
      setError(null);
      try {
        const listing = await fetchListingForEdit(editId, session.user.id);
        if (!listing) {
          setError("Annonce introuvable ou non modifiable.");
          return;
        }

        setTitle(listing.title);
        setDescription(listing.description);
        setCategory(listing.category);
        setCondition(listing.condition);
        setAllowedDeliveryMethods(
          listing.allowedDeliveryMethods?.length
            ? listing.allowedDeliveryMethods
            : [...DONATION_DELIVERY_METHODS]
        );
        setListingGender(listing.gender ?? null);
        setOriginalValueInput(
          listing.originalValueEur != null ? String(listing.originalValueEur) : ""
        );
        setPhotoUris(listing.photos);

        if (needsSizeLabel(listing.category)) {
          setSizeLabel(listing.sizeLabel);
        } else if (categoryShowsRecommendedAge(listing.category)) {
          const { from, to } = ageYearsToLabels(listing.ageMin, listing.ageMax);
          setAgeFrom(from);
          setAgeTo(to);
        }
      } catch (e) {
        setError(getErrorMessage(e, "Impossible de charger l'annonce."));
      } finally {
        setLoadingEdit(false);
      }
    })();
  }, [editId, session?.user]);

  useEffect(() => {
    if (isEdit) return;
    setSizeLabel(undefined);
    if (!isModeCategory(category)) {
      setListingGender(null);
    }
  }, [category, isEdit]);

  if (!initialized) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  if (!isSupabaseConfigured || !session?.user) {
    return null;
  }

  if (loadingEdit) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  const ownerId = session.user.id;

  function removePhoto(uri: string) {
    setPhotoUris((prev) => prev.filter((item) => item !== uri));
  }

  function toggleDeliveryMethod(method: DeliveryMethod) {
    setAllowedDeliveryMethods((prev) =>
      prev.includes(method) ? prev.filter((item) => item !== method) : [...prev, method]
    );
  }

  async function handlePublish() {
    const showAge = categoryShowsRecommendedAge(category);
    let ageMin: number = CLOTHING_DEFAULT_AGE.ageMin;
    let ageMax: number = CLOTHING_DEFAULT_AGE.ageMax;

    if (showAge) {
      if (!isValidToyAgeRange(ageFrom, ageTo)) {
        const msg =
          "L'âge « À » doit être supérieur ou égal à l'âge « De » (ex. De : 3 mois → À : 6 mois minimum).";
        setAgeRangeError(msg);
        setError(msg);
        return;
      }
      setAgeRangeError(null);
      ({ ageMin, ageMax } = getToyAgeRangeYears(ageFrom, ageTo));
    }

    if (photoUris.length < 1) {
      setError("Ajoutez au moins une photo du jouet.");
      return;
    }
    if (title.length < 3) {
      setError("Titre requis (3 caractères minimum).");
      return;
    }
    if (needsSizeLabel(category) && !sizeLabel) {
      setError(category === "chaussures" ? "Sélectionnez une pointure." : "Sélectionnez une taille.");
      return;
    }
    if (isModeCategory(category) && !listingGender) {
      setError("Indiquez si l'annonce est pour Garçon ou Fille.");
      return;
    }
    if (allowedDeliveryMethods.length < 1) {
      setError("Sélectionnez au moins un mode de livraison.");
      return;
    }

    let originalValueEur: number | null = null;
    if (originalValueInput.trim()) {
      const parsed = parseOriginalValueEurInput(originalValueInput);
      if (parsed == null || !isValidOriginalValueEur(parsed)) {
        setError(
          `Valeur d'origine invalide (${MIN_ORIGINAL_VALUE_EUR}–${MAX_ORIGINAL_VALUE_EUR} €).`
        );
        return;
      }
      originalValueEur = parsed;
    }

    const storedSizeLabel = needsSizeLabel(category)
      ? normalizeSizeLabel(sizeLabel)
      : showAge
        ? formatToyAgeRangeLabel(ageFrom, ageTo)
        : undefined;

    setSubmitting(true);
    setError(null);
    setSubmitStep(isEdit ? "Enregistrement…" : "Publication en cours…");
    try {
      if (isEdit && editId) {
        await updateListing(editId, ownerId, {
          title,
          description,
          category,
          condition,
          ageMin,
          ageMax,
          sizeLabel: storedSizeLabel,
          allowedDeliveryMethods,
          gender: isModeCategory(category) ? listingGender : null,
          originalValueEur,
          photoUris,
        });
        router.replace(`/listing/${editId}`);
        return;
      }

      const id = await createListing({
        title,
        description,
        category,
        condition,
        ageMin,
        ageMax,
        sizeLabel: storedSizeLabel,
        allowedDeliveryMethods,
        gender: isModeCategory(category) ? listingGender : null,
        originalValueEur,
        photoUris,
        ownerId,
        ownerDisplayName: profile?.displayName,
      });
      setSubmitStep("Mise à jour de vos points…");
      await refreshProfile();
      router.replace(`/listing/${id}`);
    } catch (e) {
      setError(getErrorMessage(e, "Erreur publication"));
    } finally {
      setSubmitting(false);
      setSubmitStep(null);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Photos ({photoUris.length}/{MAX_LISTING_PHOTOS}) *</Text>
      <Text style={styles.photoHint}>Jusqu&apos;à {MAX_LISTING_PHOTOS} photos · au moins 1 requise</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoRow}>
        {photoUris.map((uri) => (
          <View key={uri} style={styles.photoWrap}>
            <ListingPhotoImage
              uri={uri}
              style={styles.photoThumb}
              borderRadius={radius.sm}
              backgroundColor={colors.white}
            />
            <Pressable style={styles.removePhoto} onPress={() => removePhoto(uri)}>
              <Text style={styles.removePhotoText}>×</Text>
            </Pressable>
          </View>
        ))}
        {canAddMore ? (
          <Pressable
            style={styles.addPhoto}
            onPress={pickPhotos}
            accessibilityRole="button"
            accessibilityLabel="Ajouter une photo"
          >
            <Text style={styles.addPhotoText}>+</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {canAddMore ? (
        <View style={styles.photoActionsRow}>
          <Pressable
            style={styles.photoActionBtn}
            onPress={() => void pickFromLibrary()}
            accessibilityRole="button"
            accessibilityLabel="Choisir depuis la galerie"
          >
            <Text style={styles.photoActionBtnText}>Galerie</Text>
          </Pressable>
          <Pressable
            style={styles.photoActionBtn}
            onPress={() => void pickFromCamera()}
            accessibilityRole="button"
            accessibilityLabel="Prendre une photo"
          >
            <Text style={styles.photoActionBtnText}>Appareil photo</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.label}>Titre de l&apos;annonce</Text>
      <TextInput
        style={styles.input}
        placeholder="Ex. Lego City pompiers"
        placeholderTextColor={colors.slate}
        value={title}
        onChangeText={setTitle}
        maxLength={80}
      />
      <Text style={styles.hint}>{title.length}/80</Text>

      <Text style={styles.label}>Description (optionnelle)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="État, contenu, marque, défauts éventuels…"
        placeholderTextColor={colors.slate}
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        maxLength={2000}
      />

      <Text style={styles.label}>Valeur d&apos;origine approximative (optionnel)</Text>
      <Text style={styles.hint}>
        Prix auquel vous l&apos;avez acheté — aide les autres à voir la valeur du don
      </Text>
      <View style={styles.valueInputRow}>
        <TextInput
          style={[styles.input, styles.valueInput]}
          placeholder="Ex. 20"
          placeholderTextColor={colors.slate}
          value={originalValueInput}
          onChangeText={setOriginalValueInput}
          keyboardType="decimal-pad"
          maxLength={6}
        />
        <Text style={styles.valueSuffix}>€</Text>
      </View>

      <Text style={styles.label}>Catégorie</Text>
      <GroupedCategoryChips selected={category} onSelect={setCategory} />

      <Text style={styles.label}>Modes de livraison autorisés *</Text>
      <View style={styles.deliveryMethodsRow}>
        {DONATION_DELIVERY_METHODS.map((method) => {
          const selected = allowedDeliveryMethods.includes(method);
          return (
            <Pressable
              key={method}
              style={[styles.deliveryMethodBtn, selected && styles.deliveryMethodBtnSelected]}
              onPress={() => toggleDeliveryMethod(method)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
            >
              <Text style={[styles.deliveryMethodText, selected && styles.deliveryMethodTextSelected]}>
                {selected ? "☑" : "☐"} {deliveryMethodIcon(method)} {deliveryMethodLabel(method)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isModeCategory(category) ? (
        <>
          <Text style={styles.label}>Pour qui ? *</Text>
          <View style={styles.genderRow}>
            {(["boy", "girl"] as const).map((gender) => {
              const selected = listingGender === gender;
              return (
                <Pressable
                  key={gender}
                  style={[styles.genderBtn, selected && styles.genderBtnSelected]}
                  onPress={() => setListingGender(gender)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.genderBtnText, selected && styles.genderBtnTextSelected]}>
                    {LISTING_GENDER_LABELS[gender]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <ConditionPicker category={category} value={condition} onChange={setCondition} />

      <SizePicker category={category} value={sizeLabel} onChange={setSizeLabel} />

      {categoryShowsRecommendedAge(category) ? (
        <ToyAgeRangePicker
          ageFrom={ageFrom}
          ageTo={ageTo}
          onChangeFrom={(label) => {
            setAgeFrom(label);
            setAgeRangeError(null);
            setError(null);
          }}
          onChangeTo={(label) => {
            setAgeTo(label);
            setAgeRangeError(null);
            setError(null);
          }}
          rangeError={ageRangeError}
        />
      ) : null}

      {!isEdit ? <Text style={styles.points}>+300 pts à la publication ✨</Text> : null}
      {submitStep ? <Text style={styles.step}>{submitStep}</Text> : null}
      {error && <Text style={styles.error}>{error}</Text>}

      <ExchangeCleanlinessNotice />

      <Pressable
        style={[styles.submit, submitting && { opacity: 0.6 }]}
        onPress={handlePublish}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitText}>
            {isEdit ? "Enregistrer les modifications" : "Publier le don"}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  label: { fontWeight: "700", color: colors.deep, marginTop: spacing.md },
  deliveryMethodsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  deliveryMethodBtn: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.white,
    ...shadows.soft,
  },
  deliveryMethodBtnSelected: {
    backgroundColor: colors.eco,
    borderColor: colors.eco,
  },
  deliveryMethodText: {
    fontWeight: "800",
    fontSize: 13,
    textAlign: "center",
    color: colors.deep,
  },
  deliveryMethodTextSelected: { color: colors.white },
  photoHint: { color: colors.slate, fontSize: 12, marginTop: 4 },
  genderRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  genderBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.border,
    ...shadows.soft,
  },
  genderBtnSelected: {
    backgroundColor: pastel.sky,
    borderColor: colors.sky,
  },
  genderBtnText: {
    fontWeight: "700",
    fontSize: 14,
    color: colors.deep,
  },
  genderBtnTextSelected: {
    color: colors.sky,
  },
  hint: { color: colors.slate, fontSize: 13, marginTop: 4 },
  valueInputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  valueInput: {
    flex: 1,
    marginTop: 0,
    maxWidth: 140,
  },
  valueSuffix: {
    fontWeight: "700",
    fontSize: 18,
    color: colors.deep,
  },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: "#E8ECF0",
    fontSize: 16,
  },
  textArea: { minHeight: 100, textAlignVertical: "top" },
  photoRow: { flexDirection: "row", marginTop: spacing.sm },
  photoWrap: { position: "relative", marginRight: 8 },
  photoThumb: {
    width: 80,
    height: 80,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoActionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  photoActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.mint,
    ...shadows.soft,
  },
  photoActionBtnText: {
    fontWeight: "700",
    fontSize: 14,
    color: colors.deep,
  },
  removePhoto: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.error,
    alignItems: "center",
    justifyContent: "center",
  },
  removePhotoText: { color: colors.white, fontSize: 16, fontWeight: "800", lineHeight: 18 },
  addPhoto: {
    width: 80,
    height: 80,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.mint,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  addPhotoText: { fontSize: 28, color: colors.mint, fontWeight: "700" },
  points: { color: colors.coral, fontWeight: "700", marginTop: spacing.md },
  step: { color: colors.slate, marginTop: spacing.sm, textAlign: "center" },
  error: { color: colors.error, marginTop: spacing.sm },
  submit: {
    marginTop: spacing.lg,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    padding: 16,
    alignItems: "center",
  },
  submitText: { color: colors.white, fontWeight: "800", fontSize: 16 },
});
