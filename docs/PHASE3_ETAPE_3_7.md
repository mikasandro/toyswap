# Étape 3.7 — Reset quota mensuel + sanctions non-envoi

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **Reset quota gratuit** | `exchanges_this_month` remis à 0 le 1er du mois |
| **Reset auto client** | À chaque tentative d'échange (`ensure_my_monthly_quota_reset`) |
| **3 strikes** | +1 `failed_shipments_streak` si deadline 72h dépassée |
| **Suspension 14 jours** | À 3 envois manqués → `suspended_until` |
| **Blocage échange** | `canInitiateExchange` refuse si suspendu |
| **Profil** | Bandeau suspension ou avertissement X/3 |
| **Notifications** | `shipment_warning`, `account_suspended` |

## Migration SQL requise

| # | Fichier |
|---|---------|
| 16 | `supabase/migrations/016_quota_reset_sanctions.sql` |

```powershell
node --env-file=.env.local scripts/run-single-migration.mjs 016_quota_reset_sanctions.sql
```

## Cron (production)

Tous les jobs (deadlines 72h + reset mensuel) :

```powershell
node --env-file=.env.local scripts/run-cron-jobs.mjs
```

Planifier **1×/jour** (deadlines) et **1×/mois** ou quotidien (reset idempotent).

Endpoints :
- `POST /api/cron/exchange-deadlines` — rappels + annulations + sanctions
- `POST /api/cron/monthly-reset` — reset `exchanges_this_month`

Header : `Authorization: Bearer CRON_SECRET`

## Test manuel

1. Appliquer migration 016
2. Profil → pas d'avertissement si streak = 0
3. Simuler deadline dépassée via cron → notification avertissement 1/3
4. Tenter une demande d'échange suspendu → message d'erreur

## Prochaine étape

Parrainage 1000 pts, Beta TestFlight / Play Store, ou modération signalements.
