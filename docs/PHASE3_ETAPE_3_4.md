# Étape 3.4 — Notifications in-app

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **Centre de notifications** | Écran `/notifications` + lien profil + cloche accueil |
| **Temps réel** | Supabase Realtime sur la table `notifications` |
| **Badge non-lu** | Compteur sur la cloche 🔔 de l'accueil |
| **Triggers automatiques** | Demandes, acceptation, validation, expédition 72h, colis expédié, échange terminé, annulation |
| **Limite gratuite** | Alerte quand les **3 échanges/mois** sont utilisés |

## Types de notifications

| Type | Déclencheur |
|------|-------------|
| `exchange_requested` | Nouvelle demande reçue |
| `exchange_accepted` | Destinataire accepte |
| `exchange_validation_pending` | L'autre parent a validé |
| `exchange_awaiting_shipment` | Validation mutuelle → deadline 72h |
| `exchange_shipped` | Colis expédié |
| `exchange_completed` | +600 pts destinataire |
| `exchange_cancelled` | Échange annulé |
| `free_limit_reached` | 3/3 échanges gratuits ce mois |

## Migration SQL requise

| # | Fichier |
|---|---------|
| 10 | `supabase/migrations/010_notifications.sql` |

```powershell
$env:SUPABASE_DB_PASSWORD = "VOTRE_MDP"
node scripts/run-single-migration.mjs 010_notifications.sql
```

## Fichiers ajoutés

| Fichier | Rôle |
|---------|------|
| `apps/mobile/src/services/notificationService.ts` | Fetch, lire, Realtime |
| `apps/mobile/src/stores/notificationStore.ts` | Compteur non-lu |
| `apps/mobile/app/notifications/index.tsx` | Liste notifications |
| `apps/mobile/src/components/ui/NotificationRow.tsx` | Ligne notification |

## Test manuel

1. Appliquer migration 010
2. Depuis un 2e compte, envoyer une demande d'échange → notification chez le destinataire
3. Accepter / valider → notifications chez l'autre parent
4. Terminer 3 échanges en gratuit → alerte **Limite gratuite atteinte**

## Prochaine étape

Push notifications Expo (`expo-notifications`) + rappels cron deadline 72h (J+1, J+2).
