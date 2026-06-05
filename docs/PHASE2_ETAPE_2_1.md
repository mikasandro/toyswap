# Étape 2.1 — Connecter Supabase

> **Statut :** prêt côté code. Il vous reste à créer le projet cloud et coller vos clés.

## Correspondance des tables

| Plan produit | Table Supabase | Rôle |
|--------------|----------------|------|
| **users** | `auth.users` + `profiles` | Compte + profil public (points, abo, ville…) |
| **toys** | `listings` + `listing_photos` | Annonces jouets + photos Storage |
| **exchanges** | `exchanges` + `exchange_messages` | Échanges / dons + chat |
| **points_history** | `point_events` | Historique des points (+ trigger sur `profiles.points_total`) |
| **subscriptions** | `subscriptions` | Miroir Stripe (Phase 3.3) |

## 1. Créer le projet Supabase

1. Allez sur [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
2. Choisissez un nom (ex. `toyswap-prod`), mot de passe DB, région **EU (Frankfurt)** recommandée
3. Une fois créé, ouvrez **Project Settings → API**
4. Copiez :
   - **Project URL** → `EXPO_PUBLIC_SUPABASE_URL`
   - **anon public** key → `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 2. Configurer l’app mobile

```bash
cd apps/mobile
cp .env.example .env
```

Collez vos clés dans `.env` :

```env
EXPO_PUBLIC_SUPABASE_URL=https://VOTRE_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Redémarrez Expo :

```bash
npm start -- --clear
```

## 3. Appliquer les migrations SQL

Dans **Supabase → SQL Editor**, exécutez **dans l’ordre** :

| # | Fichier |
|---|---------|
| 1 | `supabase/migrations/001_initial_schema.sql` |
| 2 | `supabase/migrations/002_auth_profile_rls.sql` |
| 3 | `supabase/migrations/003_points_rls.sql` |
| 4 | `supabase/migrations/004_toy_categories.sql` *(uniquement si le projet existait avant — sinon déjà inclus dans 001)* |
| 5 | `supabase/migrations/005_storage_upload_policies.sql` |

Chaque script doit se terminer sans erreur.

## 4. Authentification

### Email (activé par défaut)

**Authentication → Providers → Email** : laisser activé.

Pour le développement : **Authentication → Settings** → désactiver **Confirm email**.

L’app gère déjà :
- Inscription (`register.tsx`) avec consentement RGPD
- Connexion email/mot de passe (`login.tsx`)
- Création auto du profil via trigger `handle_new_user`

### Google

1. [Google Cloud Console](https://console.cloud.google.com/) → OAuth 2.0 Client ID (Web)
2. **Authorized redirect URI** : `https://VOTRE_PROJECT_ID.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → Providers → Google** : activer, coller Client ID + Secret

### Apple

1. [Apple Developer](https://developer.apple.com/) → Identifiers → Services ID
2. Redirect URL : `https://VOTRE_PROJECT_ID.supabase.co/auth/v1/callback`
3. Supabase → **Authentication → Providers → Apple** : activer avec Team ID, Key ID, Secret

### Redirect mobile (Expo)

Dans **Authentication → URL Configuration** :

- **Site URL** : `toyswap://`
- **Redirect URLs** :
  - `toyswap://**`
  - `exp://**` *(Expo Go en dev)*

Le scheme `toyswap` est déjà défini dans `apps/mobile/app.json`.

## 5. Storage (photos)

Créé par la migration `002_auth_profile_rls.sql` :

| Bucket | Usage |
|--------|--------|
| `listing-photos` | Photos des annonces (public read) |
| `avatars` | Photos de profil |

## 6. Vérifier la connexion

| Test | Attendu |
|------|---------|
| App sans `.env` | Bandeau « Mode démo » sur l’Accueil |
| App avec `.env` | Bandeau disparaît |
| Inscription | Ligne dans `auth.users` + `profiles` |
| Connexion | Accès écran Profil |
| SQL `select count(*) from listings` | `0` (normal au départ) |

## 7. Sécurité

- Ne commitez **jamais** le fichier `.env`
- La clé **anon** est publique (OK côté client) ; la RLS protège les données
- Ne partagez pas la clé **service_role** dans l’app mobile

---

**Prochaine étape (2.2)** — après votre validation : brancher Accueil + Recherche sur Supabase et retirer le mode démo.
