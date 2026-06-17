import * as Location from "expo-location";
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

interface BanProperties {
  city?: string;
  municipality?: string;
  citycode?: string;
  postcode?: string;
  context?: string;
}

function mapGeoRow(
  row: GeoCommuneRow,
  latitude: number,
  longitude: number,
  postalCodeOverride?: string
): Commune {
  const postalCode = pickPostalCode(row.codesPostaux, postalCodeOverride);
  return {
    name: row.nom,
    label: postalCode ? `${row.nom} (${postalCode})` : row.nom,
    postalCode,
    latitude,
    longitude,
    code: row.code,
  };
}

function pickPostalCode(codesPostaux: string[], preferred?: string): string {
  const normalized = preferred?.trim();
  if (normalized && codesPostaux.includes(normalized)) {
    return normalized;
  }
  return codesPostaux[0] ?? normalized ?? "";
}

function expandGeoRows(rows: GeoCommuneRow[], latitude?: number, longitude?: number): Commune[] {
  const communes: Commune[] = [];
  for (const row of rows) {
    const [rowLon, rowLat] = row.centre.coordinates;
    const lat = latitude ?? rowLat;
    const lon = longitude ?? rowLon;
    if (row.codesPostaux.length <= 1) {
      communes.push(mapGeoRow(row, lat, lon));
      continue;
    }
    for (const postalCode of row.codesPostaux) {
      communes.push(mapGeoRow(row, lat, lon, postalCode));
    }
  }
  return communes;
}

async function fetchGeoCommunes(url: string): Promise<Commune[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Impossible de charger les communes. Vérifiez votre connexion.");
  }
  const rows = (await response.json()) as GeoCommuneRow[];
  return expandGeoRows(rows);
}

async function fetchGeoCommuneAtCoordinates(
  latitude: number,
  longitude: number
): Promise<GeoCommuneRow | null> {
  const url =
    `https://geo.api.gouv.fr/communes?lat=${latitude}&lon=${longitude}` +
    "&fields=nom,code,codesPostaux,centre&limit=1";
  const response = await fetch(url);
  if (!response.ok) return null;
  const rows = (await response.json()) as GeoCommuneRow[];
  return rows[0] ?? null;
}

async function fetchBanReverseProperties(
  latitude: number,
  longitude: number
): Promise<BanProperties | null> {
  const response = await fetch(
    `https://api-adresse.data.gouv.fr/reverse/?lon=${longitude}&lat=${latitude}&limit=1`
  );
  if (!response.ok) return null;

  const data = (await response.json()) as {
    features?: Array<{ properties?: BanProperties }>;
  };
  return data.features?.[0]?.properties ?? null;
}

function parseBanCityName(props: BanProperties): string | undefined {
  const direct = props.city?.trim() || props.municipality?.trim();
  if (direct) return direct;

  const context = props.context?.trim();
  if (!context) return undefined;

  const segment = context.split(",").map((part) => part.trim())[0];
  return segment || undefined;
}

async function fetchCommuneFromExpoReverseGeocode(
  latitude: number,
  longitude: number
): Promise<Commune | null> {
  const results = await Location.reverseGeocodeAsync({ latitude, longitude });
  const first = results[0];
  if (!first?.city && !first?.subregion) return null;

  const name = first.city ?? first.subregion ?? "";
  const postalCode = first.postalCode ?? "";
  return {
    name,
    label: postalCode ? `${name} (${postalCode})` : name,
    postalCode,
    latitude,
    longitude,
  };
}

export async function searchCommunes(query: string): Promise<Commune[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const fields = "nom,code,codesPostaux,centre&boost=population&limit=30";
  const url = /^\d{5}$/.test(q)
    ? `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(q)}&fields=${fields}`
    : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&fields=${fields}`;

  return fetchGeoCommunes(url);
}

export async function fetchCommuneByCode(code: string): Promise<Commune | null> {
  const response = await fetch(
    `https://geo.api.gouv.fr/communes/${encodeURIComponent(code)}?fields=nom,code,codesPostaux,centre`
  );
  if (!response.ok) return null;
  const row = (await response.json()) as GeoCommuneRow;
  const [longitude, latitude] = row.centre.coordinates;
  return mapGeoRow(row, latitude, longitude);
}

export async function detectCommuneFromGps(latitude: number, longitude: number): Promise<Commune> {
  const banProps = await fetchBanReverseProperties(latitude, longitude);
  const detectedPostcode = banProps?.postcode?.trim();

  const geoRow = await fetchGeoCommuneAtCoordinates(latitude, longitude);
  if (geoRow) {
    return mapGeoRow(geoRow, latitude, longitude, detectedPostcode);
  }

  if (banProps) {
    const cityName = parseBanCityName(banProps);
    if (cityName) {
      if (banProps.citycode) {
        const commune = await fetchCommuneByCode(banProps.citycode);
        if (commune) {
          return {
            ...commune,
            postalCode: detectedPostcode || commune.postalCode,
            label: detectedPostcode
              ? `${commune.name} (${detectedPostcode})`
              : commune.label,
            latitude,
            longitude,
          };
        }
      }

      return {
        name: cityName,
        label: detectedPostcode ? `${cityName} (${detectedPostcode})` : cityName,
        postalCode: detectedPostcode ?? "",
        latitude,
        longitude,
      };
    }
  }

  const expoCommune = await fetchCommuneFromExpoReverseGeocode(latitude, longitude);
  if (expoCommune) return expoCommune;

  throw new Error("Aucune commune trouvée à proximité.");
}

export function communeFromProfile(profile: Profile | null | undefined): Commune | null {
  if (!profile?.city?.trim()) return null;

  const city = profile.city.trim();
  const postalCode = profile.postalCode?.trim() ?? "";
  const hasCoords =
    profile.latitude != null &&
    profile.longitude != null &&
    Number.isFinite(profile.latitude) &&
    Number.isFinite(profile.longitude);

  if (hasCoords) {
    return {
      name: city,
      label: postalCode ? `${city} (${postalCode})` : city,
      postalCode,
      latitude: profile.latitude!,
      longitude: profile.longitude!,
    };
  }

  const popular = findPopularCityByName(city);
  if (popular) {
    return {
      ...popular,
      postalCode: postalCode || popular.postalCode,
      label: postalCode ? `${city} (${postalCode})` : popular.label,
    };
  }

  return {
    name: city,
    label: postalCode ? `${city} (${postalCode})` : city,
    postalCode,
    latitude: 0,
    longitude: 0,
  };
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
