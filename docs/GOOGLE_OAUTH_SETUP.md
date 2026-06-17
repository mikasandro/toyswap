# Configuration Google OAuth — Loopi (projet dfmhntsehnocdzdjrmew)

> Vérifier l'état actuel : `npm run oauth:verify-google` (depuis la racine du repo)

## Configuration automatique (recommandé)

1. Créer le client OAuth **Web** dans Google Cloud (étape 1 ci-dessous)
2. Ajouter dans `.env.local` (racine) :

```env
SUPABASE_ACCESS_TOKEN=sbp_...
GOOGLE_OAUTH_CLIENT_ID=....apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=GOCSPX-...
```

3. Lancer :

```bash
npm run oauth:setup-google
```

Le script active Google sur Supabase + configure les redirect URLs, puis vérifie la connexion.

## 1. Google Cloud Console

1. [Credentials](https://console.cloud.google.com/apis/credentials)
2. **Create credentials → OAuth client ID → Web application**
3. **Authorized redirect URIs** :

```
https://dfmhntsehnocdzdjrmew.supabase.co/auth/v1/callback
```

4. Copier **Client ID** et **Client Secret**

## 2. Supabase Dashboard

Projet : [dfmhntsehnocdzdjrmew](https://supabase.com/dashboard/project/dfmhntsehnocdzdjrmew)

### Providers → Google

1. **Authentication → Providers → Google**
2. Activer **Enable Sign in with Google**
3. Coller Client ID + Client Secret
4. **Save**

### URL Configuration

**Authentication → URL Configuration** :

| Champ | Valeur |
|-------|--------|
| Site URL | `loopi://` |
| Redirect URLs | `loopi://**` |
| | `loopi://auth/callback` |
| | `exp://**` |

## 3. Vérifier

```bash
npm run oauth:verify-google
```

Attendu : `✅ Google OAuth activé`

Puis dans l'app :

```bash
cd apps/mobile
npm start -- --clear
```

**Connexion → Continuer avec Google**

## Erreurs courantes

| Message | Action |
|---------|--------|
| Fournisseur non pris en charge | Étape 2 Providers → Google (Save obligatoire) |
| Redirect URL non autorisée | Ajouter `exp://**` et `loopi://**` |
| Connexion annulée | Terminer le flux dans le navigateur |
