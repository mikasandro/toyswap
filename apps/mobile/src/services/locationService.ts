import * as Location from "expo-location";
import type { Profile } from "@loopi/shared";
import { detectCommuneFromGps, type Commune } from "./communeService";

const EARTH_RADIUS_KM = 6371;

export interface ViewerLocation {
  latitude: number;
  longitude: number;
}

export function hasValidCoordinates(
  latitude: number | undefined | null,
  longitude: number | undefined | null
): latitude is number {
  return latitude != null && longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude);
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function detectNearestCity(): Promise<Commune> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Autorisez la localisation pour détecter votre commune.");
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return detectCommuneFromGps(position.coords.latitude, position.coords.longitude);
}

export function getViewerLocation(profile: Profile | null | undefined): ViewerLocation | undefined {
  if (!profile?.geolocationEnabled) return undefined;
  if (!hasValidCoordinates(profile.latitude, profile.longitude)) return undefined;
  return { latitude: profile.latitude, longitude: profile.longitude };
}
