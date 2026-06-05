# Étape 3.5 — Notifications push + rappels deadline 72h

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **Push Expo** | Token enregistré dans `profiles.push_token` à la connexion |
| **Envoi push** | API `/api/push/send` via Expo Push API (échanges, etc.) |
| **Rappels locaux** | Notifications planifiées J+1 (48h restantes) et J+2 (24h) sur l'appareil |
| **Cron serveur** | `/api/cron/exchange-deadlines` — rappels in-app + push + annulation auto |
| **Deep link** | Tap sur une push → écran échange ou notifications |

## Migration SQL requise

| # | Fichier |
|---|---------|
| 13 | `supabase/migrations/013_exchange_deadline_reminders.sql` |

```powershell
node --env-file=../.env.local scripts/run-single-migration.mjs 013_exchange_deadline_reminders.sql
```

## Variables d'environnement

### Racine `.env.local`

```
CRON_SECRET=une_chaine_secrete_longue
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

### Mobile `apps/mobile/.env`

```
EXPO_PUBLIC_API_URL=http://192.168.1.50:3000
EXPO_PUBLIC_EAS_PROJECT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

> `EXPO_PUBLIC_EAS_PROJECT_ID` : ID du projet Expo (dashboard expo.dev ou `eas project:info`).  
> Sans ce ID, les **rappels locaux** fonctionnent quand même ; le push distant nécessite ce ID.

## Cron deadline (production)

Planifier toutes les heures (ou toutes les 15 min) :

```powershell
node --env-file=.env.local scripts/run-deadline-cron.mjs
```

Ou en mode SQL direct (sans push) :

```powershell
node --env-file=.env.local scripts/run-deadline-cron.mjs db
```

## Fichiers ajoutés / modifiés

| Fichier | Rôle |
|---------|------|
| `apps/mobile/src/services/pushService.ts` | Permissions, token, rappels locaux, deep link |
| `src/lib/expo-push.ts` | Client Expo Push API |
| `src/app/api/push/send/route.ts` | Envoi push authentifié |
| `src/app/api/cron/exchange-deadlines/route.ts` | Job rappels + annulations |
| `scripts/run-deadline-cron.mjs` | Lance le cron manuellement |

## Test manuel

1. Appliquer migration 013
2. Redémarrer Expo + Next.js (`npm run dev` à la racine)
3. Se connecter → accepter la permission notifications
4. Valider mutuellement un échange → rappels locaux planifiés (48h / 24h avant deadline)
5. Envoyer une demande d'échange → push reçue sur l'autre téléphone (si token enregistré)
6. Tester le cron : `node --env-file=.env.local scripts/run-deadline-cron.mjs`

## Prochaine étape

Beta TestFlight / Play Store, tests E2E, ou gamification badges.
