import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useEffect, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  createListing,
  fetchListingForEdit,
  updateListing,
} from "../../src/services/listingService";
import { GroupedCategoryChips } from "../../src/components/ui/GroupedCategoryChips";
import { ConditionPicker } from "../../src/components/ui/ConditionPicker";
import { SizePicker } from "../../src/components/ui/SizePicker";
import { ToyAgeRangePicker } from "../../src/components/ui/ToyAgeRangePicker";
import { useAuthStore } from "../../src/stores/authStore";
import { isSupabaseConfigured } from "../../src/lib/supabase";
import { colors, pastel, radius, shadows, spacing } from "../../src/theme/colors";
import type { ListingGender, ToyCategory, ToyCondition } from "@loopi/shared";
import {
  CLOTHING_DEFAULT_AGE,
  DEFAULT_TOY_AGE_FROM,
  DEFAULT_TOY_AGE_TO,
  isModeCategory,
  LISTING_GENDER_LABELS,
  MAX_LISTING_PHOTOS,
  TOY_AGE_OPTIONS,
  categoryShowsRecommendedAge,
  formatToyAgeRangeLabel,
  getToyAgeRangeYears,
  isValidToyAgeRange,
  needsSizeLabel,
  normalizeSizeLabel,
  type ToyAgeLabel,
} from "@loopi/shared";
import { getErrorMessage } from "../../src/utils/errors";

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
  const profile = useAuthStore((s) => s.profile);
  const refreshProfile = useAuthStore((s) => s.refreshProfile);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ToyCategory>("peluches");
  const [condition, setCondition] = useState<ToyCondition>("bon");
  const [ageFrom, setAgeFrom] = useState<ToyAgeLabel>(DEFAULT_TOY_AGE_FROM);
  const [ageTo, setAgeTo] = useState<ToyAgeLabel>(DEFAULT_TOY_AGE_TO);
  const [ageRangeError, setAgeRangeError] = useState<string | null>(null);
  const [isDonationOnly, setIsDonationOnly] = useState(false);
  const [listingGender, setListingGender] = useState<ListingGender | null>(null);
  const [wantedDescription, setWantedDescription] = useState("");
  const [sizeLabel, setSizeLabel] = useState<string | undefined>();
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(!!editId);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Modifier l'annonce ✏️" : "Publier une annonce 📦",
    });
  }, [isEdit, navigation]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      router.replace("/(tabs)/search");
      return;
    }
    if (!session?.user) {
      router.replace("/(auth)/login");
    }
  }, [session, router]);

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
        setIsDonationOnly(listing.isDonationOnly);
        setListingGender(listing.gender ?? null);
        setWantedDescription(listing.wantedDescription ?? "");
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

  async function pickFromLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setError("Autorisez l'accès aux photos pour ajouter des images.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_LISTING_PHOTOS - photoUris.length,
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUris((prev) =>
        [...prev, ...result.assets.map((a) => a.uri)].slice(0, MAX_LISTING_PHOTOS)
      );
      setError(null);
    }
  }

  async function pickFromCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      setError("Autorisez l'appareil photo pour prendre une photo.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUris((prev) => [...prev, result.assets[0].uri].slice(0, MAX_LISTING_PHOTOS));
      setError(null);
    }
  }

  function pickPhotos() {
    if (photoUris.length >= MAX_LISTING_PHOTOS) return;

    Alert.alert("Ajouter une photo", "Choisissez une source", [
      { text: "Galerie", onPress: () => void pickFromLibrary() },
      { text: "Appareil photo", onPress: () => void pickFromCamera() },
      { text: "Annuler", style: "cancel" },
    ]);
  }

  function removePhoto(uri: string) {
    setPhotoUris((prev) => prev.filter((item) => item !== uri));
  }

  async function handlePublish() {
    const showAge = categoryShowsRecommendedAge(category);
    let ageMin = CLOTHING_DEFAULT_AGE.ageMin;
    let ageMax = CLOTHING_DEFAULT_AGE.ageMax;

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
    const wanted = wantedDescription.trim();
    if (!isDonationOnly && wanted.length > 0 && wanted.length < 3) {
      setError("Précisez ce que vous souhaitez (3 caractères minimum) ou laissez vide.");
      return;
    }

    const storedSizeLabel = needsSizeLabel(category)
      ? normalizeSizeLabel(sizeLabel)
      : showAge
        ? formatToyAgeRangeLabel(ageFrom, ageTo)
        : undefined;

    setSubmitting(true);
    setError(null);
    setSubmitStep(isEdit ? "Enregistrement et modération…" : "Publication et modération du contenu…");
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
          isDonationOnly,
          gender: isModeCategory(category) ? listingGender : null,
          wantedDescription: isDonationOnly ? undefined : wanted || undefined,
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
        isDonationOnly,
        gender: isModeCategory(category) ? listingGender : null,
        wantedDescription: isDonationOnly ? undefined : wanted || undefined,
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
      <View style={styles.modeToggleRow}>
        <Pressable
          style={[styles.modeBtn, !isDonationOnly ? styles.modeBtnSelected : styles.modeBtnUnselected]}
          onPress={() => setIsDonationOnly(false)}
          accessibilityRole="button"
          accessibilityState={{ selected: !isDonationOnly }}
          accessibilityLabel="Échange"
        >
          <Text
            style={[
              styles.modeBtnText,
              !isDonationOnly ? styles.modeBtnTextSelected : styles.modeBtnTextUnselected,
            ]}
          >
            🔄 Échange
          </Text>
        </Pressable>
        <Pressable
          style={[styles.modeBtn, isDonationOnly ? styles.modeBtnSelected : styles.modeBtnUnselected]}
          onPress={() => setIsDonationOnly(true)}
          accessibilityRole="button"
          accessibilityState={{ selected: isDonationOnly }}
          accessibilityLabel="Don"
        >
          <Text
            style={[
              styles.modeBtnText,
              isDonationOnly ? styles.modeBtnTextSelected : styles.modeBtnTextUnselected,
            ]}
          >
            🎁 Don
          </Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Photos ({photoUris.length}/{MAX_LISTING_PHOTOS}) *</Text>
      <Text style={styles.photoHint}>Au moins 1 photo · visible sur l&apos;annonce</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoRow}>
        {photoUris.map((uri) => (
          <View key={uri} style={styles.photoWrap}>
            <Image source={{ uri }} style={styles.photoThumb} />
            <Pressable style={styles.removePhoto} onPress={() => removePhoto(uri)}>
              <Text style={styles.removePhotoText}>×</Text>
            </Pressable>
          </View>
        ))}
        {photoUris.length < MAX_LISTING_PHOTOS && (
          <Pressable style={styles.addPhoto} onPress={pickPhotos}>
            <Text style={styles.addPhotoText}>+</Text>
          </Pressable>
        )}
      </ScrollView>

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

      <Text style={styles.label}>Catégorie</Text>
      <GroupedCategoryChips selected={category} onSelect={setCategory} />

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

      {!isDonationOnly ? (
        <>
          <Text style={styles.label}>Jouet(s) souhaité(s) en échange</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Ex. voiture télécommandée, jeu de société familial, Lego City…"
            placeholderTextColor={colors.slate}
            value={wantedDescription}
            onChangeText={setWantedDescription}
            multiline
            numberOfLines={3}
            maxLength={500}
          />
          <Text style={styles.hint}>
            Optionnel — aide les autres parents à proposer un échange pertinent ({wantedDescription.length}/500)
          </Text>
        </>
      ) : null}

      {!isEdit ? <Text style={styles.points}>+300 pts à la publication ✨</Text> : null}
      {submitStep ? <Text style={styles.step}>{submitStep}</Text> : null}
      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[styles.submit, submitting && { opacity: 0.6 }]}
        onPress={handlePublish}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.submitText}>
            {isEdit ? "Enregistrer les modifications" : "Publier l'annonce"}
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
  modeToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  modeBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    minWidth: 120,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    ...shadows.soft,
  },
  modeBtnSelected: {
    backgroundColor: colors.eco,
    borderColor: "#27AE60",
  },
  modeBtnUnselected: {
    backgroundColor: colors.coral,
    borderColor: "#E8413A",
  },
  modeBtnText: {
    fontWeight: "800",
    fontSize: 13,
    textAlign: "center",
  },
  modeBtnTextSelected: { color: colors.white },
  modeBtnTextUnselected: { color: colors.white },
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
  photoThumb: { width: 80, height: 80, borderRadius: radius.sm },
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
