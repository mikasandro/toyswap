# TOYSWAP

Marketplace d'échange et de don de jouets entre parents — **zéro argent entre particuliers**.

## Hypothèses retenues (autonomes)

| Domaine | Choix |
|---------|--------|
| Mobile | **Expo SDK 56** + React Native + TypeScript |
| Backend | **Supabase** (PostgreSQL, Auth, Storage, Realtime, Edge Functions) |
| Paiement | **Stripe Billing** — 5,90 €/mois récurrent |
| Admin | **Next.js 15** (Phase 2, Sprint 4) |
| Modération IA | OpenAI Moderation API via Edge Function |
| Push | Expo Notifications + Supabase |
| Geo | lat/lng profil + filtre distance (PostGIS optionnel) |

## Structure

```
toyswap/
├── apps/mobile/          # App Expo (catalogue, échanges, leaderboard)
├── packages/shared/      # Types & constantes métier
├── supabase/
│   ├── migrations/       # Schéma PostgreSQL
│   └── functions/        # Edge Functions (cron 72h, Stripe webhook)
├── docs/TOYSWAP_SPEC.md  # Livrable produit & technique complet
└── README.md
```

## Démarrage mobile

```bash
cd apps/mobile
cp .env.example .env   # renseigner Supabase
npm start
```

## Documentation

Livrable complet (11 sections) : **[docs/TOYSWAP_SPEC.md](./docs/TOYSWAP_SPEC.md)**

## Business rules (rappel)

- Inscription & publication **gratuites**
- Seuls les **abonnés** initient échange/don (max **10/mois**)
- **1 échange actif** max par utilisateur
- **72h** pour suivi photo/tracking après validation mutuelle
- **3 non-envois** → suspension 14 jours
