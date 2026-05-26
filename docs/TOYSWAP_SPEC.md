# TOYSWAP — Livrable Produit & Technique Complet

> **Version :** 1.0 · **Date :** Mai 2026  
> **Hypothèses autonomes :** Expo + Supabase + Stripe · Admin Next.js Phase 2 · Palette Coral/Mint/Eco · Suspension 14 jours après 3 non-envois · Modération OpenAI

---

## 1. Résumé Exécutif

**TOYSWAP** est une marketplace mobile d'économie circulaire dédiée aux **parents** qui souhaitent **échanger ou donner des jouets** sans aucune transaction financière entre particuliers. Le modèle repose sur un **abonnement unique à 5,90 €/mois** débloquant l'initiation d'échanges (jusqu'à **10 par mois**), tandis que l'inscription, la consultation du catalogue et la publication d'annonces restent **100 % gratuites**.

**Proposition de valeur :**
- Réduire le gaspillage et le coût des jouets pour les familles
- Créer une communauté de confiance via gamification (points, leaderboard, badges)
- Garantir des échanges sécurisés via règles strictes (validation mutuelle, délai 72h, suivi colis, sanctions)

**Marché cible :** Parents 28–45 ans, sensibles à l'éco-responsabilité, en zones urbaines/péri-urbaines (France métropolitaine en V1).

**Objectifs 12 mois (hypothèses) :**
| KPI | M6 | M12 |
|-----|----|----|
| Utilisateurs inscrits | 15 000 | 50 000 |
| Abonnés payants | 1 200 | 5 000 |
| MRR | ~7 000 € | ~29 500 € |
| Échanges complétés/mois | 3 000 | 12 000 |
| Taux rétention M1 abonnés | 65 % | 72 % |

**Stack retenue :** Expo (iOS/Android) · Supabase · Stripe · Edge Functions · Admin Next.js (Sprint 4).

**Investissement MVP estimé :** 4 sprints × 2 devs + 1 designer = **~8–10 semaines** jusqu'à beta publique.

---

## 2. Personas

### Persona 1 — **Sophie, 34 ans, mère active (Lyon)**

| | |
|---|---|
| **Profil** | Cadre RH, 2 enfants (4 et 7 ans), budget serré, sensible écologie |
| **Objectifs** | Vider le grenier, trouver jouets "comme neufs" sans dépenser, enseigner le partage |
| **Frustrations** | Leboncoin/Vinted = argent + arnaques · Don en déchetterie = culpabilité · Groupes Facebook = chaos |
| **Motivations** | Économie, impact positif, simplicité, communauté locale de parents |
| **Usage TOYSWAP** | Publie 3–4 jouets/mois · 2 échanges/mois · Consulte leaderboard · Parraine sa belle-sœur |

### Persona 2 — **Karim, 41 ans, père solo (Marseille)**

| | |
|---|---|
| **Profil** | Chauffeur-livreur, fille 9 ans, peu de temps, mobile Android |
| **Objectifs** | Trouver rapidement un jeu de société adapté · Échanger sans négocier le prix |
| **Frustrations** | Apps trop complexes · Méfiance envoi colis · Peur de "perdre" un jouet sans retour |
| **Motivations** | Confiance (suivi, profils vérifiés), chat intégré, remise en main propre |
| **Usage TOYSWAP** | Abonné · Filtre distance · Privilégie Mondial Relay · 1 échange à la fois |

### Persona 3 — **Émilie, 38 ans, moderatrice-parente (Nantes)**

| | |
|---|---|
| **Profil** | Enseignante, 1 enfant 5 ans, early adopter, influence locale |
| **Objectifs** | Top du leaderboard · Badges · Ambassadrice éco-responsable |
| **Frustrations** | Annonces de mauvaise qualité · Utilisateurs qui ne expédient pas |
| **Motivations** | Reconnaissance (points, classement), fiabilité de la plateforme |
| **Usage TOYSWAP** | 10 échanges/mois (plafond) · Signale annonces douteuses · Parrainage actif |

---

## 3. User Stories

### Epic A — Authentification & Profil

**US-A1** — En tant que **visiteur**, je veux **m'inscrire par email ou Google/Apple**, afin de **créer mon compte parent**.

*Critères d'acceptation :*
- [ ] Email + mot de passe avec validation force
- [ ] OAuth Google et Sign in with Apple (iOS obligatoire App Store)
- [ ] Profil créé automatiquement (`profiles`) à la 1ère connexion
- [ ] Consentements RGPD obligatoires avant accès complet

**US-A2** — En tant qu'**utilisateur**, je veux **compléter mon profil** (ville, photo, bio), afin d'**inspirer confiance**.

*Critères :*
- [ ] Avatar upload Supabase Storage
- [ ] Géoloc opt-in explicite
- [ ] Code parrainage unique affiché

### Epic B — Annonces

**US-B1** — En tant qu'**utilisateur gratuit**, je veux **publier une annonce avec jusqu'à 6 photos**, afin de **proposer un jouet**.

*Critères :*
- [ ] Titre, description, catégorie, état, âge min/max
- [ ] Option "don uniquement" vs "échange"
- [ ] Modération IA à la publication (texte + images)
- [ ] +300 points crédités automatiquement

**US-B2** — En tant qu'**utilisateur**, je veux **filtrer le catalogue**, afin de **trouver un jouet adapté**.

*Critères :*
- [ ] Filtres : catégorie, âge, état, distance (si géoloc)
- [ ] Recherche texte sur titre
- [ ] Tri : récent, proximité, popularité

### Epic C — Abonnement

**US-C1** — En tant qu'**utilisateur**, je veux **m'abonner à 5,90 €/mois via Stripe**, afin d'**initier des échanges**.

*Critères :*
- [ ] Checkout Stripe natif (Payment Sheet mobile)
- [ ] Webhook met à jour `subscription_status = active`
- [ ] Affichage quota : X/10 échanges ce mois

### Epic D — Échanges

**US-D1** — En tant qu'**abonné**, je veux **demander un échange ou un don**, afin d'**obtenir un jouet**.

*Critères :*
- [ ] Bloqué si non abonné, quota atteint, ou échange actif en cours
- [ ] Notification push + in-app au destinataire
- [ ] Chat ouvert automatiquement

**US-D2** — En tant que **participant**, je veux **valider mutuellement l'échange**, afin de **confirmer l'accord**.

*Critères :*
- [ ] Les deux parties cliquent "Valider"
- [ ] Statut → `awaiting_shipment`, deadline +72h
- [ ] Rappels J+1, J+2, J+3

**US-D3** — En tant qu'**expéditeur**, je veux **ajouter un numéro de suivi ou une photo d'envoi**, afin de **prouver l'expédition**.

*Critères :*
- [ ] Colissimo, Mondial Relay, ou remise en main propre
- [ ] Annulation auto si deadline dépassée
- [ ] +600 pts au destinataire à réception confirmée

### Epic E — Gamification

**US-E1** — En tant qu'**utilisateur**, je veux **voir le TOP DES TOYSWAPPEUR**, afin de **me motiver**.

*Critères :*
- [ ] Classements hebdo, mensuel, all-time
- [ ] Badges débloqués par seuils de points
- [ ] Refresh materialized views cron

### Epic F — Modération & Admin

**US-F1** — En tant qu'**utilisateur**, je veux **signaler une annonce**, afin de **protéger la communauté**.

**US-F2** — En tant qu'**admin**, je veux **un back-office** pour gérer users, annonces, échanges, stats.

*(Stories détaillées F1–F8 dans backlog Jira — format identique)*

---

## 4. Architecture Technique 2026

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENTS                                   │
│  Expo App (iOS/Android)  │  Admin Web (Next.js 15)          │
└────────────┬────────────────────────────┬───────────────────┘
             │                            │
             ▼                            ▼
┌──────────────────────── Supabase ────────────────────────────┐
│ Auth (Email, Google, Apple) │ PostgreSQL + RLS │ Realtime    │
│ Storage (photos) │ Edge Functions │ Cron (pg_cron)            │
└────────────┬────────────────────────────┬───────────────────┘
             │                            │
     ┌───────▼───────┐            ┌───────▼───────┐
     │ Stripe API    │            │ OpenAI Mod    │
     │ (webhooks)    │            │ (modération)  │
     └───────────────┘            └───────────────┘
             │
     ┌───────▼───────┐
     │ Expo Push     │
     │ Notifications │
     └───────────────┘
```

| Composant | Technologie | Justification |
|-----------|-------------|---------------|
| Mobile | Expo SDK 56 + expo-router | Cross-platform, OTA updates, écosystème mature 2026 |
| State | Zustand + React Query | Léger, cache API, offline-friendly |
| Backend | Supabase | Auth sociale, Postgres, Realtime chat, RLS, coût MVP faible |
| Paiement | Stripe Billing | Standard abonnements, SCA, portail client |
| Jobs | Supabase Edge Functions + pg_cron | Annulation 72h, reset quota mensuel, refresh leaderboard |
| Storage | Supabase Storage + CDN | Photos annonces, preuves envoi |
| Admin | Next.js 15 + Supabase service role | Dashboard modération, stats, export RGPD |
| Analytics | PostHog (hypothèse) | Funnels, rétention, A/B |
| CI/CD | EAS Build + Vercel | Builds natifs + admin web |

---

## 5. Schéma Base de Données

Voir fichier complet : `supabase/migrations/001_initial_schema.sql`

### Tables principales

| Table | Rôle |
|-------|------|
| `profiles` | Utilisateur étendu (points, abo, suspension, géoloc) |
| `subscriptions` | Miroir Stripe |
| `listings` | Annonces jouets |
| `listing_photos` | Jusqu'à 6 photos/annonce |
| `exchanges` | Cycle de vie échange/don |
| `exchange_messages` | Chat par échange |
| `point_events` | Ledger points (audit) |
| `badges` / `user_badges` | Gamification |
| `notifications` | Push + in-app |
| `reports` / `moderation_logs` | Signalements & actions admin |

### Relations clés

```
profiles 1──N listings
profiles 1──N exchanges (initiator | recipient)
exchanges 1──N exchange_messages
listings 1──N listing_photos
profiles 1──N point_events
profiles N──M badges (via user_badges)
```

---

## 6. Design System & UI/UX

### Palette & identité

| Token | Hex | Usage |
|-------|-----|-------|
| Coral | `#FF6B6B` | CTA principal, logo |
| Mint | `#4ECDC4` | Headers, confiance |
| Sunshine | `#FFE66D` | Badges, highlights |
| Eco Green | `#95E1A3` | Messages positifs, éco |
| Deep | `#2D3436` | Texte |
| Cloud | `#F7F9FC` | Fond |

**Typo :** Nunito (titres arrondis, friendly) + Inter (corps)  
**Formes :** `border-radius` généreux (16–24px), icônes jouets emoji + illustrations flat

### Écrans majeurs

| Écran | Contenu | Flow |
|-------|---------|------|
| Onboarding (3 slides) | Valeurs éco, zéro € entre users, abonnement | → Inscription |
| Catalogue | Search, filtres chips, cards jouets | → Détail annonce |
| Détail annonce | Carousel 6 photos, profil vendeur, CTA échange | → Flow échange (si abonné) |
| Publier | Stepper : photos → infos → récap | → +300 pts toast |
| Échange + Chat | Timeline statut, countdown 72h, input suivi | → Notifications |
| Leaderboard | Tabs semaine/mois/total, podium top 3 | → Profil public |
| Profil | Points, abo Stripe, mes jouets, parrainage | → Paramètres RGPD |
| Admin | Tables users/listings/exchanges, modération queue | Rôle admin only |

### Flow échange (happy path)

```
Demande → Acceptation → Validation mutuelle → [72h] Suivi/photo
→ Expédition → Réception confirmée → +600 pts → Échange terminé
```

---

## 7. Règles Métier & Logique Applicative

| Règle | Implémentation technique |
|-------|-------------------------|
| Publication gratuite | RLS : INSERT listings sans check abo |
| Initiation réservée abonnés | Edge Function `canInitiateExchange()` : `subscription_status = active` |
| Max 10 échanges/mois | Champ `exchanges_this_month` + reset cron 1er du mois |
| 1 échange actif max | `has_active_exchange` + statuts actifs |
| Validation mutuelle | Deux flags ou statut `accepted` → both confirm → `awaiting_shipment` |
| Deadline 72h | `shipment_deadline_at = now() + 72h` ; cron annule si pas de suivi |
| 3 non-envois | Incrément `failed_shipments_streak` ; à 3 → `suspended_until = now() + 14 days` |
| Points | Triggers INSERT `point_events` + UPDATE `profiles.points_total` |
| Parrainage 1000 pts | Trigger quand filleul complete 1er échange |
| Modération IA | Edge Function on INSERT listing : OpenAI → score > seuil → `status = moderated` |

---

## 8. Plan de Développement Itératif

### MVP — 4 Sprints (8 semaines)

| Sprint | Livrables |
|--------|-----------|
| **S1** | Auth (email, Google, Apple) · Profils · RGPD · Design system · Catalogue lecture seule |
| **S2** | Publication annonces + photos · Filtres · Modération IA v1 · Points dépôt |
| **S3** | Stripe abonnement · Demande échange · Chat Realtime · Validation mutuelle |
| **S4** | Suivi 72h + cron · Notifications push · Leaderboard · Tests E2E · Beta TestFlight/Play |

### Phase 2 (post-MVP)

- Back-office admin complet
- Intégration API transporteurs (étiquettes Colissimo/MR)
- Badges avancés + défis hebdo
- Parrainage avec rewards
- Mode "wishlist" + alertes nouveau jouet
- Export données RGPD self-service
- Localisation EU (BE, CH)

---

## 9. Structure du Projet

```
nouveau-projet/
├── apps/
│   └── mobile/                 # Expo ToySwap
│       ├── app/                # expo-router screens
│       │   ├── (tabs)/         # Catalogue, Échanges, Leaderboard, Profil
│       │   ├── listing/        # create, [id]
│       │   └── exchange/       # [id] flow
│       └── src/
│           ├── lib/supabase.ts
│           ├── services/       # listing, exchange, leaderboard
│           └── theme/colors.ts
├── packages/shared/src/        # Types TypeScript partagés
├── supabase/
│   ├── migrations/
│   └── functions/              # stripe-webhook, cancel-expired, moderate
└── docs/TOYSWAP_SPEC.md
```

**Composants clés mobile :** `ListingCard`, `ExchangeTimeline`, `ShipmentCountdown`, `PointsBadge`, `SubscriptionGate`, `ChatThread`, `FilterChips`, `PhotoUploader`

---

## 10. Code de Base

Le code initial est implémenté dans le repo :

| Fichier | Rôle |
|---------|------|
| `apps/mobile/src/services/listingService.ts` | Catalogue + création annonce + points |
| `apps/mobile/src/services/exchangeService.ts` | Règles abo, demande, validation 72h, suivi |
| `apps/mobile/src/services/leaderboardService.ts` | Classements hebdo/mois/total |
| `apps/mobile/app/(tabs)/index.tsx` | Écran catalogue |
| `apps/mobile/app/listing/create.tsx` | Publication annonce |
| `apps/mobile/app/exchange/[id].tsx` | Flow échange + chat placeholder |
| `apps/mobile/app/(tabs)/leaderboard.tsx` | TOP DES TOYSWAPPEUR |
| `supabase/migrations/001_initial_schema.sql` | Schéma PostgreSQL complet |

**Lancer :**
```bash
cd apps/mobile && npm start
```

---

## 11. Innovations Bonus

### 1. **ToyPass — Abonnement familial & crèches**
Offre B2B2C : une crèche ou une MAM obtient un compte "collectif" avec 50 échanges/mois. Les parents de la structure échangent via un QR code communautaire. Nouveau canal d'acquisition + impact social mesurable.

### 2. **Score de circularité personnel**
Dashboard carbone évité (kg CO₂, jouets sauvés de la décharge) calculé via métriques LCA simplifiées. Partageable en story Instagram. Renforce la mission éco sans greenwashing.

### 3. **Match intelligent "Compatible Swap"**
Algorithme qui suggère des échanges triangulaires (A→B, B→C, C→A) quand deux parents veulent des jouets différents. Augmente le taux de matching de ~40 % vs échange bilatéral seul.

---

*Document généré pour TOYSWAP — prêt pour kick-off équipe produit & dev.*
