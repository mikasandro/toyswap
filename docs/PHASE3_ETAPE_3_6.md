# Étape 3.6 — Badges gamification

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **5 badges** | Seuils 300, 900, 1500, 3000, 6000 pts |
| **Déblocage auto** | À chaque gain de points (`point_events`) |
| **Notification** | In-app « Badge débloqué ! » avec lien vers profil |
| **Profil** | Grille badges débloqués / verrouillés |
| **Leaderboard** | Légende badges ajoutée |

## Badges

| Emoji | Nom | Seuil |
|-------|-----|-------|
| 🌱 | Premier pas | 300 pts |
| 🔄 | Échangeur | 900 pts |
| ⭐ | Super Swappeur | 1500 pts |
| 🏆 | Champion | 3000 pts |
| 👑 | Légende TOYSWAP | 6000 pts |

## Migration SQL requise

| # | Fichier |
|---|---------|
| 14 | `supabase/migrations/014_badges_gamification.sql` |

```powershell
node --env-file=.env.local scripts/run-single-migration.mjs 014_badges_gamification.sql
```

## Fichiers ajoutés

| Fichier | Rôle |
|---------|------|
| `apps/mobile/src/services/badgeService.ts` | Fetch badges + progression |
| `apps/mobile/src/components/ui/BadgeGrid.tsx` | Grille profil |
| `supabase/migrations/014_badges_gamification.sql` | Tables, seed, sync auto |

## Test manuel

1. Appliquer migration 014
2. Redémarrer Expo
3. Profil → section **Mes badges 🏅**
4. Publier un jouet (+300 pts) → badge **Premier pas 🌱** débloqué + notification

## Prochaine étape

Beta TestFlight / Play Store, reset quota mensuel cron, ou parrainage 1000 pts.
