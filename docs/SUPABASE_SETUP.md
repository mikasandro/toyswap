# Configuration Supabase — TOYSWAP

> Guide détaillé Phase 2 : **[PHASE2_ETAPE_2_1.md](./PHASE2_ETAPE_2_1.md)**

## 1. Créer le projet

1. Allez sur [supabase.com](https://supabase.com) → **New project**
2. Notez l’**URL** et la clé **anon public**

## 2. Appliquer les migrations

Dans le **SQL Editor** Supabase, exécutez dans l’ordre :

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_auth_profile_rls.sql`
3. `supabase/migrations/003_points_rls.sql`
4. `supabase/migrations/004_toy_categories.sql` *(si projet créé avant la mise à jour des catégories)*

## 3. Configurer l’app mobile

```bash
cd apps/mobile
cp .env.example .env
```

Renseignez :

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

## 4. Auth email (Supabase Dashboard)

**Authentication → Providers → Email** : activé par défaut.

Pour le dev, désactivez **Confirm email** dans *Authentication → Settings* afin de tester sans validation mail.

## 5. Lancer l’app

```bash
cd apps/mobile
npm start
```

- **Sans `.env`** → mode démo (3 annonces fictives)
- **Avec `.env`** → inscription/connexion réelles, catalogue Supabase

## 6. Vérifications

| Test | Attendu |
|------|---------|
| Inscription | Profil créé dans `profiles` |
| Catalogue | Annonces `published` visibles |
| Publication | +300 pts dans `point_events` |
| Déconnexion | Retour écran login sur profil |

## 7. PWA (web installable)

```bash
cd apps/mobile
npm run web          # dev local → http://localhost:8081
npm run export:web   # build statique pour hébergement
```

Déployez le dossier `dist/` sur Vercel, Netlify ou GitHub Pages.  
Sur mobile : **Ajouter à l'écran d'accueil** depuis Chrome/Safari.
