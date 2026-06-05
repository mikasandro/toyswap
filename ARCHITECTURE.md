# Loopi — Mémoire d'architecture

> Document de référence pour les développeurs et agents IA.  
> **Dernière mise à jour :** Mai 2026 · **Version app :** 0.2.0

---

## 1. Vue d'ensemble du projet

### Nom de l'application

**Loopi** — marketplace mobile d'économie circulaire pour parents.

### Objectif principal

Permettre aux parents d'**échanger ou donner des jouets** entre particuliers, **sans aucune transaction financière entre utilisateurs**. La plateforme garantit la confiance via des règles strictes (validation mutuelle, délai 72h, suivi colis, sanctions) et une gamification (points, badges, classement).

**Proposition de valeur :**
- Réduire le gaspillage et le coût des jouets pour les familles
- Créer une communauté de confiance locale
- Simplifier les échanges (chat intégré, suivi, modération IA)

**Marché cible (V1) :** Parents 28–45 ans, France métropolitaine, sensibles à l'éco-responsabilité.

### Modèle économique actuel

Deux offres coexistent (constantes dans `packages/shared/src/types.ts`) :

| Offre | Nom | Prix | Échanges / mois | Frais de service par envoi |
|-------|-----|------|-----------------|----------------------------|
| **Gratuit** | Loopi Gratuit | 0 € | **3 échanges** | 0,99 € |
| **Premium** | Loopi Illimité | **3,90 €/mois** | **Illimités** | 0,50 € |

**Ce qui reste gratuit pour tous :**
- Inscription et connexion
- Consultation du catalogue
- Publication d'annonces (jusqu'à 6 photos)
- Réception de demandes d'échange

**Règles métier clés :**
- **1 échange actif maximum** par utilisateur à la fois
- **72 heures** pour expédier après validation mutuelle
- **3 non-envois** consécutifs → suspension **14 jours**
- **Points :** +300 pts (publication), +600 pts (réception confirmée), +1000 pts (parrainage réussi)

> **Note :** Le document `docs/TOYSWAP_SPEC.md` mentionne encore l'ancien modèle (5,90 €/mois, abonnement obligatoire). Le code source fait foi : modèle freemium ci-dessus.

---

## 2. Stack technique

### Frontend mobile

| Technologie | Version / détail | Rôle |
|-------------|------------------|------|
| **Expo SDK** | 56 | Build iOS/Android/Web, OTA, notifications |
| **React Native** | 0.85 | UI native |
| **React** | 19 | Composants |
| **TypeScript** | 6 | Typage strict |
| **Expo Router** | 56 | Navigation file-based |
| **Zustand** | 5 | État global (auth, notifications) |
| **date-fns** | 4 | Dates et délais |

### Backend & infrastructure

| Service | Usage |
|---------|-------|
| **Supabase Auth** | Email/mot de passe, OAuth (Google, Apple prévu) |
| **Supabase Database** | PostgreSQL + RLS (Row Level Security) |
| **Supabase Storage** | Photos annonces (`listing-photos`), avatars |
| **Supabase Realtime** | Chat échanges, notifications in-app, leaderboard live |
| **Supabase Edge Functions** | Stripe checkout, webhooks (legacy, voir API Next.js) |

### API serveur (monorepo racine)

| Technologie | Usage |
|-------------|-------|
| **Next.js 14** | Landing web, routes API serveur |
| **Vercel** | Déploiement production recommandé |

Routes API principales (`src/app/api/`) :
- `/api/listings/moderate` — Modération IA OpenAI
- `/api/listings/report` — Signalements
- `/api/push/send` — Notifications push Expo
- `/api/stripe/*` — Checkout abonnement, frais de service, webhooks
- `/api/cron/*` — Deadlines 72h, reset quota mensuel

### Paiements

| Service | Usage |
|---------|-------|
| **Stripe Billing** | Abonnement Loopi Illimité (3,90 €/mois) |
| **Stripe Checkout** | Frais de service par envoi (0,50 € / 0,99 €) |

### Autres intégrations

| Service | Usage |
|---------|-------|
| **OpenAI Moderation API** | Modération texte (+ images via route dédiée) |
| **Expo Notifications** | Push locales (rappels 48h/24h) + push distantes |
| **Expo Location** | Géolocalisation opt-in, filtre distance |
| **EAS Build** | Builds TestFlight / Play Store |

### Palette design

| Token | Hex | Usage |
|-------|-----|-------|
| Coral | `#FF6B6B` | CTA, logo |
| Mint | `#4ECDC4` | Headers, confiance |
| Sunshine | `#FFE66D` | Badges, highlights |
| Eco Green | `#95E1A3` | Messages positifs |
| Deep | `#2D3436` | Texte |
| Cloud | `#F7F9FC` | Fond |

Typographie : **Nunito** (titres) — définie dans `apps/mobile/src/theme/`.

---

## 3. Structure des dossiers

```
toyswap/
├── apps/
│   └── mobile/                         # Application Expo (cœur du produit)
│       ├── app/                        # Écrans Expo Router
│       │   ├── (auth)/                 # login.tsx, register.tsx, _layout.tsx
│       │   ├── (tabs)/                 # Navigation principale (4 onglets)
│       │   │   ├── index.tsx           # Accueil
│       │   │   ├── search.tsx          # Recherche
│       │   │   ├── exchanges.tsx       # Messages / échanges
│       │   │   ├── profile.tsx         # Profil
│       │   │   └── _layout.tsx         # Config tabs + CustomTabBar
│       │   ├── exchange/               # Flow échange
│       │   │   ├── request.tsx
│       │   │   ├── [id].tsx
│       │   │   └── shipment-fee-success.tsx
│       │   ├── listing/                # Annonces
│       │   │   ├── create.tsx
│       │   │   └── [id].tsx
│       │   ├── profile/                # Sous-écrans profil
│       │   │   ├── edit.tsx
│       │   │   ├── listings.tsx
│       │   │   └── referral.tsx
│       │   ├── subscription/           # Abonnement Stripe
│       │   │   ├── index.tsx
│       │   │   ├── success.tsx
│       │   │   └── cancel.tsx
│       │   ├── leaderboard/            # Classement (hors tabs)
│       │   │   └── index.tsx
│       │   ├── notifications/
│       │   │   └── index.tsx
│       │   ├── _layout.tsx               # Stack racine
│       │   ├── index.tsx                 # Redirect → /(tabs)
│       │   └── +html.tsx                 # Config PWA web
│       ├── src/
│       │   ├── components/             # Composants métier
│       │   │   ├── ListingCard.tsx
│       │   │   ├── FilterChips.tsx
│       │   │   └── ui/                 # Composants UI réutilisables
│       │   ├── data/
│       │   │   └── frenchCities.ts     # Villes françaises
│       │   ├── lib/
│       │   │   ├── supabase.ts         # Client Supabase
│       │   │   └── storage.ts          # Helpers upload Storage
│       │   ├── services/               # ⭐ Couche métier (OBLIGATOIRE)
│       │   ├── stores/
│       │   │   ├── authStore.ts
│       │   │   └── notificationStore.ts
│       │   └── theme/
│       │       ├── colors.ts
│       │       └── typography.ts
│       ├── assets/                     # Icônes, splash, hero
│       ├── app.config.ts
│       ├── eas.json
│       ├── package.json
│       └── .env.example
│
├── packages/
│   └── shared/                         # Types & constantes partagés mobile + API
│       └── src/
│           ├── index.ts
│           └── types.ts                # FREE_PLAN_NAME, POINTS, types métier
│
├── src/                                # Next.js — landing + API serveur
│   ├── app/
│   │   ├── api/
│   │   │   ├── cron/
│   │   │   ├── listings/
│   │   │   ├── push/
│   │   │   └── stripe/
│   │   ├── page.tsx                    # Landing marketing
│   │   ├── privacy/page.tsx
│   │   └── layout.tsx
│   └── lib/
│       ├── cron-auth.ts
│       ├── moderation.ts
│       ├── pricing.ts
│       ├── stripe-server.ts
│       └── expo-push.ts
│
├── supabase/
│   ├── migrations/                     # 001 → 019 (schéma PostgreSQL)
│   ├── functions/                      # Edge Functions (Stripe legacy)
│   │   ├── create-checkout-session/
│   │   ├── sync-checkout-session/
│   │   └── stripe-webhook/
│   └── config.toml
│
├── scripts/                            # Utilitaires dev, migrations, déploiement
├── docs/                               # Spécifications et guides par phase
├── package.json                        # Workspace npm (racine)
├── README.md
└── ARCHITECTURE.md                     # ← Ce fichier
```

### Services mobile (`apps/mobile/src/services/`)

| Fichier | Responsabilité |
|---------|----------------|
| `authService.ts` | Inscription, connexion, session, OAuth |
| `profileService.ts` | Profil utilisateur, avatar, ville |
| `listingService.ts` | Catalogue, création annonce, upload photos |
| `exchangeService.ts` | Cycle de vie échange, validation, suivi, quotas |
| `leaderboardService.ts` | Classements hebdo / mensuel / all-time |
| `pointsService.ts` | Historique points, Realtime |
| `badgeService.ts` | Badges gamification |
| `stripeService.ts` | Checkout abonnement + frais de service |
| `notificationService.ts` | Notifications in-app, Realtime |
| `pushService.ts` | Token Expo, push distantes, rappels locaux 72h |
| `moderationService.ts` | Appel API modération IA |
| `referralService.ts` | Code parrainage, application filleul |
| `locationService.ts` | Géolocalisation, distance |
| `communeService.ts` | Recherche communes françaises |

---

## 4. Architecture des écrans principaux

### Navigation principale (Bottom Tabs)

4 onglets + bouton central **Publier** (FAB dans `CustomTabBar`) :

| Onglet | Route | Fichier | Description |
|--------|-------|---------|-------------|
| 🏠 Accueil | `/(tabs)/` | `app/(tabs)/index.tsx` | Hero, catégories, jouets récents, top échangeurs |
| 🔍 Recherche | `/(tabs)/search` | `app/(tabs)/search.tsx` | Filtres, recherche texte, tri |
| 💬 Messages | `/(tabs)/exchanges` | `app/(tabs)/exchanges.tsx` | Liste des échanges en cours / historique |
| 👤 Profil | `/(tabs)/profile` | `app/(tabs)/profile.tsx` | Points, abo, badges, liens paramètres |

### Écrans Stack (hors tabs)

| Écran | Route | Fichier(s) | Services / composants clés |
|-------|-------|------------|------------------------------|
| **Connexion** | `/(auth)/login` | `app/(auth)/login.tsx` | `authService`, `authStore` |
| **Inscription** | `/(auth)/register` | `app/(auth)/register.tsx` | `authService` |
| **Publier un jouet** | `/listing/create` | `app/listing/create.tsx` | `listingService`, `ConditionPicker`, `PhotoUploader` |
| **Détail annonce** | `/listing/[id]` | `app/listing/[id].tsx` | `listingService`, `ListingCard` |
| **Demande d'échange** | `/exchange/request` | `app/exchange/request.tsx` | `exchangeService.canInitiateExchange()` |
| **Échange en cours** | `/exchange/[id]` | `app/exchange/[id].tsx` | `exchangeService`, `ExchangeChat`, timeline statut |
| **Classement** | `/leaderboard` | `app/leaderboard/index.tsx` | `leaderboardService`, `Podium`, `LeaderboardRow` |
| **Notifications** | `/notifications` | `app/notifications/index.tsx` | `notificationService`, `notificationStore` |
| **Abonnement** | `/subscription` | `app/subscription/index.tsx` | `stripeService`, `ExchangeQuotaCard` |
| **Éditer profil** | `/profile/edit` | `app/profile/edit.tsx` | `profileService`, `CityPicker` |
| **Mes annonces** | `/profile/listings` | `app/profile/listings.tsx` | `listingService` |
| **Parrainage** | `/profile/referral` | `app/profile/referral.tsx` | `referralService` |
| **Frais de service OK** | `/exchange/shipment-fee-success` | `app/exchange/shipment-fee-success.tsx` | Retour Stripe frais envoi |

### Flow échange (happy path)

```
Catalogue → Détail annonce → Demande échange/don
    → Acceptation destinataire → Validation mutuelle
    → [72h] Paiement frais service + suivi colis
    → Expédition → Réception confirmée (+600 pts) → Terminé
```

---

## 5. Base de données Supabase

Schéma complet : `supabase/migrations/001_initial_schema.sql` + migrations 002–019.

### Tables principales

| Table | Rôle | Champs clés |
|-------|------|-------------|
| `auth.users` | Comptes Supabase Auth | email, providers |
| `profiles` | Profil public étendu | `points_total`, `subscription_status`, `exchanges_this_month`, `has_active_exchange`, `referral_code`, `suspended_until`, `push_token` |
| `subscriptions` | Miroir Stripe | `stripe_subscription_id`, `status`, `current_period_end` |
| `listings` | Annonces jouets | `title`, `category`, `condition`, `status`, `is_donation_only` |
| `listing_photos` | Photos (max 6) | `storage_path`, `sort_order` |
| `exchanges` | Cycle de vie échange | `status`, `shipment_deadline_at`, `tracking_number`, `service_fee_paid_at` |
| `exchange_messages` | Chat par échange | `body`, `is_system`, `read_at` |
| `point_events` | Ledger points (audit) | `type`, `points`, `reference_id` |
| `badges` | Définition badges | `slug`, `threshold_points` |
| `user_badges` | Badges débloqués | `user_id`, `badge_id`, `earned_at` |
| `notifications` | In-app + push | `title`, `body`, `data`, `read_at` |
| `reports` | Signalements | `target_type`, `target_id`, `status` |
| `moderation_logs` | Actions admin | `action`, `target_type` |

### Vues SQL (leaderboard)

| Vue | Période |
|-----|---------|
| `leaderboard_weekly` | Semaine en cours |
| `leaderboard_monthly` | Mois en cours |
| *(all-time via `profiles.points_total`)* | Total cumulé |

### Relations importantes

```
auth.users 1──1 profiles
profiles 1──N listings
profiles 1──N exchanges (initiator_id | recipient_id)
listings 1──N listing_photos
exchanges 1──N exchange_messages
profiles 1──N point_events
profiles N──M badges (via user_badges)
profiles 1──N subscriptions
profiles 1──N notifications
profiles 1──N reports (reporter)
profiles.referred_by → profiles (parrainage)
```

### Enums principaux

| Enum | Valeurs |
|------|---------|
| `subscription_status` | `none`, `active`, `past_due`, `canceled`, `trialing` |
| `listing_status` | `draft`, `published`, `reserved`, `exchanged`, `archived`, `moderated` |
| `exchange_status` | `requested` → `accepted` → `mutually_validated` → `awaiting_shipment` → `shipped` → `received` → `completed` (+ `cancelled`, `disputed`) |
| `toy_category` | `peluches`, `jeux_construction`, `cartes`, … (16 catégories) |
| `point_event_type` | `listing_created`, `exchange_received`, `referral_success`, `bonus`, `penalty` |

### Migrations (ordre d'application)

| # | Fichier | Contenu |
|---|---------|---------|
| 001 | `initial_schema.sql` | Schéma complet |
| 002 | `auth_profile_rls.sql` | RLS profils |
| 003 | `points_rls.sql` | RLS points |
| 004 | `toy_categories.sql` | Catégories jouets |
| 005 | `storage_upload_policies.sql` | Policies Storage |
| 006 | `exchanges_rls.sql` | RLS échanges + Realtime chat |
| 007 | `subscriptions_rls.sql` | RLS abonnements |
| 008 | `points_leaderboard.sql` | Vues leaderboard live |
| 009 | `service_fee.sql` | Frais de service par envoi |
| 010–012 | `notifications*.sql` | Système notifications |
| 013 | `exchange_deadline_reminders.sql` | Rappels 48h/24h |
| 014–015 | `badges*.sql` | Gamification badges |
| 016 | `quota_reset_sanctions.sql` | Reset quota + sanctions 3 strikes |
| 017 | `add_cartes_category.sql` | Catégorie cartes |
| 018 | `reports_rls.sql` | Signalements |
| 019 | `referral_system.sql` | Parrainage 1000 pts |

### Storage buckets

| Bucket | Usage | Chemin |
|--------|-------|--------|
| `listing-photos` | Photos annonces | `{userId}/{listingId}/{index}.jpg` |
| *(avatars)* | Photo profil | Via `profiles.avatar_url` |

---

## 6. Navigation

### Type de navigation

- **Expo Router** (file-based routing)
- **Stack** à la racine (`app/_layout.tsx`)
- **Bottom Tabs** pour les 4 écrans principaux (`app/(tabs)/_layout.tsx`)
- **CustomTabBar** avec FAB central « Publier » → `/listing/create`

### Structure des routes

```
/                           → Redirect vers /(tabs)
/(tabs)/                    → Accueil
/(tabs)/search              → Recherche
/(tabs)/exchanges           → Messages
/(tabs)/profile             → Profil
/(auth)/login               → Connexion
/(auth)/register            → Inscription
/listing/create             → Publier
/listing/[id]               → Détail annonce
/exchange/request           → Nouvelle demande
/exchange/[id]              → Échange + chat
/exchange/shipment-fee-success
/leaderboard                → Classement
/notifications              → Centre notifications
/subscription               → Abonnement Stripe
/subscription/success
/subscription/cancel
/profile/edit
/profile/listings
/profile/referral
```

### Deep links & push

- Schéma : `toyswap://`
- Les notifications push redirigent vers l'échange ou `/notifications` (configuré dans `pushService.ts` + `_layout.tsx`)

---

## 7. État actuel du projet

### ✅ Terminé (code livré)

| Phase | Fonctionnalité |
|-------|----------------|
| **2.1** | Connexion Supabase, schéma DB, RLS de base |
| **2.2** | Données réelles (fin du mode démo) |
| **2.3** | Publication annonces + upload Storage (1–6 photos) |
| **3.1** | Système d'échange complet (demande → chat → suivi) |
| **3.2** | Points + leaderboard temps réel |
| **3.3** | Abonnement Stripe ToySwap Illimité |
| **3.4** | Notifications in-app + Realtime |
| **3.5** | Push Expo + rappels deadline 72h |
| **3.6** | Badges gamification (5 seuils) |
| **3.7** | Reset quota mensuel + sanctions 3 strikes |
| **—** | Parrainage (migration 019) |
| **—** | Frais de service par envoi (Stripe) |
| **—** | Modération IA (route API Next.js) |
| **—** | Signalements (migration 018) |
| **—** | Landing web + page privacy |

### 🔄 En cours / à finaliser

| Item | Détail |
|------|--------|
| **Beta TestFlight / Play Store** | Builds EAS prêts, voir `docs/PHASE4_BETA.md` |
| **Déploiement API production** | `EXPO_PUBLIC_API_URL` doit pointer vers Vercel HTTPS (pas localhost) |
| **Cron production** | `/api/cron/exchange-deadlines` et `/api/cron/monthly-reset` à planifier |
| **Webhook Stripe production** | Pointer vers URL Vercel |
| **OAuth Google / Apple** | Prévu spec, à valider en prod |
| **Back-office admin Next.js** | Phase 2 post-MVP (spec uniquement) |

### 🐛 Points connus / limitations

| Problème | Impact | Contournement |
|----------|--------|---------------|
| **API locale en dev** | Les testeurs beta ne peuvent pas accéder à `http://192.168.x.x:3000` | Déployer sur Vercel avant build EAS |
| **Spec produit obsolète** | `TOYSWAP_SPEC.md` cite 5,90 €/mois et abo obligatoire | Se référer à `packages/shared/src/types.ts` |
| **Emojis dans la tab bar** | Remplacement par Ionicons prévu post-beta | Cosmétique |
| **OneDrive sync** | Peut ralentir les builds locaux | Script `scripts/offload-from-onedrive.ps1` |
| **Migrations manuelles** | Chaque migration SQL doit être appliquée sur Supabase cloud | `scripts/run-single-migration.mjs` |

---

## 8. Règles importantes à respecter

### Architecture & code

1. **Toujours passer par `/services`** — Ne jamais appeler Supabase directement depuis un écran. Toute logique métier vit dans `apps/mobile/src/services/`.
2. **Types partagés** — Importer depuis `@toyswap/shared` (constantes, types, helpers pricing).
3. **Pas de clés API en dur** — Utiliser les variables d'environnement :
   - Mobile : `EXPO_PUBLIC_*` dans `apps/mobile/.env`
   - Serveur : `.env.local` à la racine (jamais commité)
4. **Expo SDK 56** — Consulter la doc versionnée avant d'écrire du code Expo : https://docs.expo.dev/versions/v56.0.0/
5. **RLS Supabase** — Toute nouvelle table user-facing doit avoir RLS activé + policies testées.

### Variables d'environnement requises

**Mobile (`apps/mobile/.env`) :**
```env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=
EXPO_PUBLIC_API_URL=          # IP LAN en dev, HTTPS Vercel en prod
EXPO_PUBLIC_EAS_PROJECT_ID=
```

**Serveur (`.env.local` racine) :**
```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_ID=
OPENAI_API_KEY=
CRON_SECRET=
```

### Règles métier (ne pas contourner)

| Règle | Où c'est appliqué |
|-------|-------------------|
| Max 3 échanges/mois (gratuit) | `exchangeService.canInitiateExchange()` + DB `exchanges_this_month` |
| 1 échange actif max | `profiles.has_active_exchange` |
| Deadline 72h | `shipment_deadline_at` + cron `process_exchange_shipment_deadlines()` |
| Suspension 14 jours (3 strikes) | `penalize_failed_shipment()` migration 016 |
| Modération avant publication | `moderationService` → `/api/listings/moderate` |
| Rollback si échec upload photo | `listingService.createListing()` |

### Conventions Git & déploiement

- Ne **pas committer** `.env`, `.env.local`, clés Stripe/OpenAI
- Builds beta : `cd apps/mobile && npm run build:preview:ios|android`
- Vérification pré-beta : `node scripts/check-beta-ready.mjs`
- Documentation détaillée par phase : dossier `docs/`

---

## 9. Références

| Document | Contenu |
|----------|---------|
| [README.md](./README.md) | Démarrage rapide |
| [docs/TOYSWAP_SPEC.md](./docs/TOYSWAP_SPEC.md) | Spec produit complète (partiellement obsolète sur pricing) |
| [docs/PHASE4_BETA.md](./docs/PHASE4_BETA.md) | Guide beta TestFlight / Play Store |
| [docs/SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md) | Setup Supabase legacy |
| [apps/mobile/AGENTS.md](./apps/mobile/AGENTS.md) | Rappel Expo SDK 56 pour agents IA |
| [packages/shared/src/types.ts](./packages/shared/src/types.ts) | **Source de vérité** pricing & constantes |

---

*Document maintenu pour l'équipe TOYSWAP — mettre à jour lors de changements d'architecture significatifs.*
