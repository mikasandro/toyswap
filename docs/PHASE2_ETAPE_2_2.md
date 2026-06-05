# Étape 2.2 — Données réelles Supabase

> **Statut :** terminé côté code.

## Ce qui a changé

- **Mode démo supprimé** — plus de fausses annonces ni de faux classement
- **Accueil** — jouets + top échangeurs via Supabase (`fetchListings`, `fetchLeaderboard`)
- **Recherche** — filtres et recherche via Supabase
- **Leaderboard** — données réelles uniquement
- **Publication** — nécessite Supabase + compte connecté

## Sans fichier `.env`

L’app affiche un bandeau **« Backend non connecté »** et des listes vides.  
Configurez l’étape 2.1 : [`PHASE2_ETAPE_2_1.md`](./PHASE2_ETAPE_2_1.md)

## Avec Supabase configuré

1. Créez `apps/mobile/.env` (URL + anon key)
2. Appliquez les migrations SQL
3. Redémarrez Expo : `npm start -- --clear`
4. Inscrivez-vous / connectez-vous
5. Publiez une annonce → elle apparaît sur Accueil et Recherche

## Prochaine étape (2.3) — voir [PHASE2_ETAPE_2_3.md](./PHASE2_ETAPE_2_3.md)

Publication complète avec upload photos Storage.
