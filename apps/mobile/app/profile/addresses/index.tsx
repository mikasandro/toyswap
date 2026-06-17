import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AddressListCard } from "../../../src/components/ui/AddressListCard";
import {
  deleteShippingAddress,
  fetchMyShippingAddresses,
  setDefaultShippingAddress,
} from "../../../src/services/shippingService";
import { useAuthStore } from "../../../src/stores/authStore";
import { formatShippingAddressError } from "../../../src/utils/errors";
import { colors, radius, shadows, spacing } from "../../../src/theme/colors";
import { text } from "../../../src/theme/typography";
import type { ShippingAddress } from "@loopi/shared";

export default function AddressesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [addresses, setAddresses] = useState<ShippingAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAddresses(await fetchMyShippingAddresses());
    } catch (e) {
      setLoadError(formatShippingAddressError(e).message);
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  async function handleDelete(address: ShippingAddress) {
    Alert.alert(
      "Supprimer l'adresse",
      `Supprimer l'adresse de ${address.fullName} ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setBusyId(address.id);
              try {
                await deleteShippingAddress(address.id);
                await refreshProfile();
                await load();
              } catch (e) {
                Alert.alert("Erreur", formatShippingAddressError(e).message);
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]
    );
  }

  async function handleSetDefault(addressId: string) {
    setBusyId(addressId);
    try {
      await setDefaultShippingAddress(addressId);
      await refreshProfile();
      await load();
    } catch (e) {
      Alert.alert("Erreur", formatShippingAddressError(e).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={styles.back}>← Retour</Text>
        </Pressable>
        <Text style={styles.title}>Mes adresses</Text>
        <Text style={styles.subtitle}>
          Gérez vos adresses de livraison et d&apos;expédition.
        </Text>
      </View>

      {loadError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Chargement impossible</Text>
          <Text style={styles.errorBody}>{loadError}</Text>
          <Pressable style={styles.retryBtn} onPress={() => void load()}>
            <Text style={styles.retryBtnText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.coral} style={styles.loader} />
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Aucune adresse enregistrée</Text>
              <Text style={styles.emptyBody}>
                Ajoutez une adresse pour recevoir vos échanges et voir les distances sur les annonces.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={busyId === item.id ? styles.cardBusy : undefined}>
              <AddressListCard
                address={item}
                onEdit={() =>
                  router.push({
                    pathname: "/profile/addresses/form",
                    params: { id: item.id },
                  })
                }
                onDelete={() => void handleDelete(item)}
                onSetDefault={
                  item.isDefault ? undefined : () => void handleSetDefault(item.id)
                }
              />
            </View>
          )}
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          style={styles.addBtn}
          onPress={() =>
            router.push({
              pathname: "/profile/addresses/form",
              params: { mode: "create" },
            })
          }
        >
          <Text style={styles.addBtnText}>+ Ajouter une adresse</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cloud },
  header: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: 4,
  },
  back: { ...text.label, color: colors.coral, marginBottom: spacing.sm },
  title: { ...text.h1, color: colors.deep },
  subtitle: { ...text.body, color: colors.slate },
  loader: { marginTop: spacing.xl },
  list: {
    paddingHorizontal: spacing.md,
    paddingBottom: 120,
  },
  separator: { height: spacing.sm },
  cardBusy: { opacity: 0.6 },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.soft,
  },
  emptyTitle: { ...text.h3, marginBottom: spacing.xs },
  emptyBody: { ...text.body, color: colors.slate },
  errorCard: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.error,
    gap: spacing.sm,
  },
  errorTitle: { ...text.label, color: colors.error },
  errorBody: { ...text.body, color: colors.slate },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: colors.coral,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  retryBtnText: { ...text.label, color: colors.white },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.cloud,
  },
  addBtn: {
    backgroundColor: colors.coral,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
  },
  addBtnText: { ...text.label, color: colors.white, fontSize: 16 },
});
