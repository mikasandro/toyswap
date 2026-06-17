import type { Router } from "expo-router";
import { Alert } from "react-native";
import type { ShippingAddressInput } from "@loopi/shared";
import { fetchHasGdprConsent, getSession } from "../services/authService";
import {
  createShippingAddress,
  fetchMyDefaultShippingAddress,
} from "../services/shippingService";
import { formatShippingAddressError } from "../utils/errors";

export function isAddressComplete(input: ShippingAddressInput): boolean {
  return (
    input.fullName.trim().length > 0 &&
    input.phone.trim().length > 0 &&
    input.addressLine1.trim().length > 0 &&
    input.postalCode.trim().length > 0 &&
    input.city.trim().length > 0
  );
}

export async function needsAddressOnboarding(): Promise<boolean> {
  try {
    const address = await fetchMyDefaultShippingAddress();
    return address === null;
  } catch {
    // Réseau ou schéma indisponible : laisser l'onboarding adresse gérer
    return true;
  }
}

export async function needsGdprOnboarding(): Promise<boolean> {
  try {
    const session = await getSession();
    if (!session?.user) return false;
    const hasConsent = await fetchHasGdprConsent(session.user.id);
    return !hasConsent;
  } catch {
    // Réseau ou profil indisponible : laisser l'onboarding RGPD gérer
    return true;
  }
}

export async function saveOptionalAddressAndRefresh(
  addressDraft: ShippingAddressInput | undefined,
  refreshProfile: () => Promise<void>
): Promise<void> {
  if (!addressDraft || !isAddressComplete(addressDraft)) return;

  try {
    await createShippingAddress(addressDraft, { isDefault: true });
    await refreshProfile();
  } catch (e) {
    Alert.alert(
      "Adresse non enregistrée",
      formatShippingAddressError(e).message
    );
  }
}

export async function redirectAfterAuthenticatedSession(
  router: Router,
  refreshProfile: () => Promise<void>
): Promise<void> {
  const missingGdpr = await needsGdprOnboarding();
  const missingAddress = await needsAddressOnboarding();

  if (missingGdpr || missingAddress) {
    router.replace({
      pathname: "/(auth)/register",
      params: {
        step: "2",
        oauth: "1",
        ...(missingGdpr ? { needsGdpr: "1" } : {}),
      },
    });
    return;
  }

  await refreshProfile();
  router.replace("/(tabs)/search");
}
