# Étape 3.1 — Système d'échange complet

> **Statut :** terminé côté code.

## Fonctionnalités

| Feature | Détail |
|---------|--------|
| **Demande d'échange / don** | Depuis la fiche annonce → écran de demande |
| **Acceptation / refus** | Le destinataire accepte ou refuse |
| **Validation mutuelle** | Les deux parents confirment → délai 72h d'expédition |
| **Suivi colis** | Numéro Colissimo enregistré |
| **Chat intégré** | Messages + Supabase Realtime |
| **Liste échanges** | Onglet Messages |

## Parcours utilisateur

1. Ouvrir une annonce (pas la vôtre)
2. **Proposer un échange** ou **Demander ce don**
3. Choisir votre jouet + message optionnel → **Envoyer**
4. Destinataire : onglet **Messages** → **Accepter** ou **Refuser**
5. Les deux : **Valider mutuellement**
6. Expéditeur : saisir le **numéro de suivi** → **Confirmer l'envoi**
7. Chat disponible à chaque étape

## Migration SQL requise

| # | Fichier |
|---|---------|
| 6 | `supabase/migrations/006_exchanges_rls.sql` |

Active les policies RLS échanges/messages + Realtime chat.

## Abonnement (test sans Stripe)

L'échange requiert `subscription_status = 'active'`.  
En attendant l'étape 3.3 (Stripe), pour tester :

```sql
UPDATE profiles SET subscription_status = 'active' WHERE id = 'VOTRE_USER_ID';
```

## Realtime

Dans Supabase Dashboard → **Database → Replication**, vérifiez que `exchange_messages` est activé pour Realtime (ajouté par migration 006).

## Prochaine étape (3.2)

Points + leaderboard temps réel (déjà partiellement en place).

## Prochaine étape (3.3)

Stripe 5,90 €/mois — abonnement réel.
