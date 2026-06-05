import type { Profile } from "@loopi/shared";
import { POPULAR_CITIES } from "../data/frenchCities";

export interface Commune {
  name: string;
  label: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  code?: string;
}

interface GeoCommuneRow {
  nom: string;
  code: string;
  codesPostaux: string[];
  centre: { type: string; coordinates: [number, number] };
}

function mapGeoRow(row: GeoCommuneRow): Commune {
  const [longitude, latitude] = row.centre.coordinates;
  const postalCode = row.codesPostaux[0] ?? "";
  return {
    name: row.nom,
    label: postalCode ? `${row.nom} (${postalCode})` : row.nom,
    postalCode,
    latitude,
    longitude,
    code: row.code,
  };
}

export async function searchCommunes(query: string): Promise<Commune[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url =
    `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}` +
    "&fields=nom,code,codesPostaux,centre&boost=population&limit=30";

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Impossible de charger les communes. Vérifiez votre connexion.");
  }

  const rows = (await response.json()) as GeoCommuneRow[];
  return rows.map(mapGeoRow);
}

export async function fetchCommuneByCode(code: string): Promise<Commune | null> {
  const response = await fetch(
    `https://geo.api.gouv.fr/communes/${encodeURIComponent(code)}?fields=nom,code,codesPostaux,centre`
  );
  if (!response.ok) return null;
  const row = (await response.json()) as GeoCommuneRow;
  return mapGeoRow(row);
}

export async function detectCommuneFromGps(latitude: number, longitude: number): Promise<Commune> {
  const response = await fetch(
    `https://api-adresse.data.gouv.fr/reverse/?lon=${longitude}&lat=${latitude}&limit=1`
  );
  if (!response.ok) {
    throw new Error("Impossible de détecter votre commune.");
  }

  const data = (await response.json()) as {
    features?: Array<{
      properties?: { city?: string; citycode?: string; postcode?: string };
    }>;
  };

  const props = data.features?.[0]?.properties;
  if (!props?.city) {
    throw new Error("Aucune commune trouvée à proximité.");
  }

  if (props.citycode) {
    const commune = await fetchCommuneByCode(props.citycode);
    if (commune) return commune;
  }

  return {
    name: props.city,
    label: props.postcode ? `${props.city} (${props.postcode})` : props.city,
    postalCode: props.postcode ?? "",
    latitude,
    longitude,
  };
}

export function communeFromProfile(profile: Profile | null | undefined): Commune | null {
  if (!profile?.city) return null;

  if (
    profile.latitude != null &&
    profile.longitude != null &&
    Number.isFinite(profile.latitude) &&
    Number.isFinite(profile.longitude)
  ) {
    return {
      name: profile.city,
      label: profile.postalCode ? `${profile.city} (${profile.postalCode})` : profile.city,
      postalCode: profile.postalCode ?? "",
      latitude: profile.latitude,
      longitude: profile.longitude,
    };
  }

  return findPopularCityByName(profile.city) ?? null;
}

export function findPopularCityByName(name: string): Commune | undefined {
  const normalized = name.trim().toLowerCase();
  return POPULAR_CITIES.find((city) => city.name.toLowerCase() === normalized);
}

export function getPopularCities(): Commune[] {
  return POPULAR_CITIES;
}

/** @deprecated Use Commune */
export type FrenchCity = Commune;
