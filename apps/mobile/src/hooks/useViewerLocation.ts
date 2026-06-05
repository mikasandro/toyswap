import { useMemo } from "react";
import type { Profile } from "@loopi/shared";
import { getViewerLocation, type ViewerLocation } from "../services/locationService";

export function useViewerLocation(profile: Profile | null | undefined): ViewerLocation | undefined {
  return useMemo(
    () => getViewerLocation(profile),
    [profile?.geolocationEnabled, profile?.latitude, profile?.longitude]
  );
}
