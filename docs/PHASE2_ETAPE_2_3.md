# Étape 2.3 — Publication de jouet + Storage

> **Statut :** terminé côté code.

## Fonctionnalités

| Champ | Détail |
|-------|--------|
| **Photos** | 1 à 6 photos · galerie ou appareil photo |
| **Titre** | 3–80 caractères |
| **Description** | 20+ caractères |
| **Catégorie** | Toutes les rubriques TOYSWAP |
| **État** | 5 niveaux (ConditionPicker) |
| **Âge** | Tranche min–max |
| **Type** | Échange ou don uniquement |

## Flux technique

1. Connexion obligatoire (Supabase + session)
2. Insertion dans `listings` (status `published`)
3. Upload photos → bucket **`listing-photos`** (`{userId}/{listingId}/{index}.jpg`)
4. Insertion dans **`listing_photos`**
5. **+300 pts** via `point_events` (trigger → `profiles.points_total`)
6. Redirection vers la fiche annonce

## Upload mobile (React Native)

Les photos sont lues via **`expo-file-system`** (base64 → ArrayBuffer), compatible Android/iOS.  
En cas d’échec upload, l’annonce est **annulée** (rollback Storage + DB).

## Migration SQL requise

Exécutez aussi :

| # | Fichier |
|---|---------|
| 5 | `supabase/migrations/005_storage_upload_policies.sql` |

Policies Storage **UPDATE/DELETE** pour le propriétaire (rollback + remplacement).

## Tester

1. `.env` configuré + migrations 001–005 appliquées
2. Compte créé / connecté
3. Bouton **+** → Publier un jouet
4. Ajouter ≥ 1 photo, remplir le formulaire → **Publier l'annonce**
5. Vérifier : fiche annonce, Accueil, Recherche, +300 pts au profil

## Prochaine étape (3.1)

Système d’échange complet (demande, chat, validation mutuelle).
