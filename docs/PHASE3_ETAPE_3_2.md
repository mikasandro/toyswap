# Étape 3.2 — Points + Leaderboard temps réel

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **Classement live** | Vues SQL `leaderboard_weekly` / `leaderboard_monthly` (plus de materialized views figées) |
| **Tout temps** | Classement via `profiles.points_total` |
| **Temps réel** | Supabase Realtime sur `point_events` + `profiles` → refresh auto |
| **+600 pts échange** | Trigger DB à la complétion + bouton « Confirmer la réception » |
| **Historique points** | `fetchMyPointEvents()` dans `pointsService.ts` |

## Parcours utilisateur

1. **Publier un jouet** → +300 pts (déjà en place)
2. **Échange** : expédition → le **destinataire** clique **Confirmer la réception (+600 pts)**
3. **Classement** : onglet 🏆 — semaine / mois / tout temps, mis à jour en direct
4. **Accueil** : bandeau « Top échangeurs du mois » se rafraîchit aussi

## Migration SQL requise

| # | Fichier |
|---|---------|
| 8 | `supabase/migrations/008_points_leaderboard.sql` |

```powershell
$env:SUPABASE_DB_PASSWORD = "VOTRE_MDP"
node scripts/run-single-migration.mjs 008_points_leaderboard.sql
```

## Fichiers modifiés

| Fichier | Rôle |
|---------|------|
| `apps/mobile/src/services/pointsService.ts` | Historique + abonnement Realtime |
| `apps/mobile/src/services/leaderboardService.ts` | Fetch classement |
| `apps/mobile/src/services/exchangeService.ts` | `confirmReceipt()` |
| `apps/mobile/app/(tabs)/leaderboard.tsx` | UI + live refresh |
| `apps/mobile/app/(tabs)/index.tsx` | Top échangeurs live |
| `apps/mobile/app/exchange/[id].tsx` | Bouton réception |

## Test manuel

1. Appliquer la migration 008
2. Publier une annonce → vérifier +300 pts sur le profil
3. Terminer un échange (expédition + réception) → +600 pts destinataire
4. Ouvrir le classement sur 2 appareils → le score se met à jour sans pull-to-refresh

## Prochaine étape

**3.4** — Notifications push / rappels échange (ou badges gamification selon backlog).
