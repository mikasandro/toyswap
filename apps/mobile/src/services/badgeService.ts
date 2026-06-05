import type { LoopiBadge } from "@loopi/shared";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const CATALOG: Omit<LoopiBadge, "id" | "earnedAt" | "unlocked">[] = [
  {
    slug: "premier_pas",
    name: "Premier Loop",
    description: "Tu as publié ton premier jouet sur Loopi.",
    emoji: "🌱",
    thresholdPoints: 300,
  },
  {
    slug: "echangeur",
    name: "Mini Explorateur",
    description: "900 pts — tu fais tourner les jouets entre parents.",
    emoji: "🔄",
    thresholdPoints: 900,
  },
  {
    slug: "super_swappeur",
    name: "Super Échangeur",
    description: "1500 pts d'impact éco-responsable.",
    emoji: "⭐",
    thresholdPoints: 1500,
  },
  {
    slug: "champion",
    name: "Champion",
    description: "3000 pts — tu es un pilier de la communauté.",
    emoji: "🥇",
    thresholdPoints: 3000,
  },
  {
    slug: "grand_maitre",
    name: "Grand Maître",
    description: "4500 pts — maîtrise exemplaire des échanges.",
    emoji: "🏆",
    thresholdPoints: 4500,
  },
  {
    slug: "legende",
    name: "Légende du Loop",
    description: "6000 pts — respect total des Loopieurs.",
    emoji: "👑",
    thresholdPoints: 6000,
  },
];

function buildBadges(
  catalog: Array<{
    id?: string;
    slug: string;
    name: string;
    description: string;
    emoji: string;
    thresholdPoints?: number;
  }>,
  pointsTotal: number,
  earnedAtBySlug: Map<string, string> = new Map()
): LoopiBadge[] {
  return catalog.map((item) => {
    const earnedAt = earnedAtBySlug.get(item.slug);
    const unlocked =
      Boolean(earnedAt) ||
      (item.thresholdPoints != null && pointsTotal >= item.thresholdPoints);

    return {
      id: item.id ?? item.slug,
      slug: item.slug,
      name: item.name,
      description: item.description,
      emoji: item.emoji,
      thresholdPoints: item.thresholdPoints,
      earnedAt,
      unlocked,
    };
  });
}

/** Affichage immédiat à partir des points du profil (sans appel réseau). */
export function getBadgesForPoints(pointsTotal: number): LoopiBadge[] {
  return buildBadges(CATALOG, pointsTotal);
}

export async function syncMyBadges(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.rpc("sync_my_badges");
  if (error) {
    console.warn("Sync badges:", error.message);
  }
}

export async function fetchUserBadges(
  userId: string,
  pointsTotal: number
): Promise<LoopiBadge[]> {
  if (!isSupabaseConfigured || !supabase) {
    return getBadgesForPoints(pointsTotal);
  }

  try {
    const [{ data: badges, error: badgesError }, { data: earned, error: earnedError }] =
      await Promise.all([
        supabase
          .from("badges")
          .select("id, slug, name, description, icon_url, threshold_points")
          .order("threshold_points", { ascending: true }),
        supabase.from("user_badges").select("badge_id, earned_at").eq("user_id", userId),
      ]);

    if (badgesError) throw badgesError;
    if (earnedError) throw earnedError;

    const idToSlug = new Map(
      (badges ?? []).map((row) => [row.id as string, row.slug as string])
    );
    const earnedAtBySlug = new Map<string, string>();
    for (const row of earned ?? []) {
      const slug = idToSlug.get(row.badge_id as string);
      if (slug) {
        earnedAtBySlug.set(slug, row.earned_at as string);
      }
    }

    const catalog = (badges ?? []).map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      description: row.description as string,
      emoji: (row.icon_url as string | null) ?? "🏅",
      thresholdPoints: (row.threshold_points as number | null) ?? undefined,
    }));

    if (catalog.length === 0) {
      return buildBadges(CATALOG, pointsTotal, earnedAtBySlug);
    }

    return buildBadges(catalog, pointsTotal, earnedAtBySlug);
  } catch {
    return getBadgesForPoints(pointsTotal);
  }
}

export function getTopBadgeEmoji(badges: LoopiBadge[]): string | null {
  const unlocked = badges.filter((badge) => badge.unlocked);
  if (unlocked.length === 0) return null;
  return unlocked[unlocked.length - 1]?.emoji ?? null;
}
