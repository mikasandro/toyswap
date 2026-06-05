# Déploiement Vercel — API TOYSWAP

> **Objectif :** remplacer `http://192.168.1.50:3000` par une URL HTTPS publique pour l'app mobile.

## Prérequis

- Compte [vercel.com](https://vercel.com) (gratuit)
- Repo GitHub : `https://github.com/mikasandro/toyswap`
- Build local OK : `npm run build`

---

## Étape 1 — Pousser le code sur GitHub

Vercel se connecte à GitHub. Commit + push les derniers changements si ce n'est pas déjà fait.

---

## Étape 2 — Importer le projet sur Vercel

1. [vercel.com/new](https://vercel.com/new) → **Import Git Repository**
2. Choisir **toyswap**
3. **Root Directory** : laisser la racine (`.` ) — Next.js est à la racine
4. **Framework** : Next.js (auto-détecté)
5. Ne pas déployer tout de suite — configurer les variables d'environnement d'abord

---

## Étape 3 — Variables d'environnement

Dans **Settings → Environment Variables**, ajouter pour **Production** (et Preview si tu veux) :

| Variable | Source |
|----------|--------|
| `SUPABASE_URL` | `.env.local` |
| `SUPABASE_ANON_KEY` | `.env.local` |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` |
| `STRIPE_SECRET_KEY` | `.env.local` |
| `STRIPE_PRICE_ID` | `.env.local` |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard (après étape 5) |
| `OPENAI_API_KEY` | `.env.local` |
| `CRON_SECRET` | générer (voir ci-dessous) |

### Générer `CRON_SECRET`

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copie la valeur dans Vercel **et** dans ton `.env.local` local.

Liste rapide depuis ton `.env.local` :

```powershell
node scripts/print-vercel-env.mjs
```

---

## Étape 4 — Déployer

**Option A — Dashboard Vercel** : Deploy

**Option B — CLI**

```powershell
npm i -g vercel
vercel login
vercel --prod
```

URL obtenue : `https://toyswap-xxxxx.vercel.app`

---

## Étape 5 — Stripe webhook (production)

1. [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/test/webhooks)
2. **Add endpoint** : `https://VOTRE-URL.vercel.app/api/stripe/webhook`
3. Événements : `checkout.session.completed`, `customer.subscription.*`, etc.
4. Copier le **Signing secret** (`whsec_...`) → variable `STRIPE_WEBHOOK_SECRET` sur Vercel
5. **Redeploy** le projet Vercel

---

## Étape 6 — Mettre à jour l'app mobile

Dans `apps/mobile/.env` :

```
EXPO_PUBLIC_API_URL=https://VOTRE-URL.vercel.app
```

Redémarre Expo (`npx expo start -c`).

Pour les builds EAS, ajoute aussi le secret :

```powershell
cd apps/mobile
npx eas secret:create --scope project --name EXPO_PUBLIC_API_URL --value "https://VOTRE-URL.vercel.app"
```

---

## Étape 7 — Cron automatiques

Le fichier `vercel.json` configure :

| Job | Fréquence |
|-----|-----------|
| `/api/cron/exchange-deadlines` | 1×/jour à 08:00 UTC (limite plan Hobby) |
| `/api/cron/monthly-reset` | 1er du mois à 05:00 UTC |

Vercel envoie automatiquement `Authorization: Bearer CRON_SECRET` si `CRON_SECRET` est défini.

> **Rappels 72h plus fréquents ?** Utilise [cron-job.org](https://cron-job.org) (gratuit) en **POST** toutes les heures :
> `https://VOTRE-URL.vercel.app/api/cron/exchange-deadlines`  
> Header : `Authorization: Bearer VOTRE_CRON_SECRET`

Test manuel :

```powershell
curl -X POST https://VOTRE-URL.vercel.app/api/cron/exchange-deadlines `
  -H "Authorization: Bearer VOTRE_CRON_SECRET"
```

---

## Vérification

```powershell
npm run beta:check
```

Puis depuis l'app mobile : publier une annonce (modération IA) → doit passer via l'URL Vercel.

---

## Dépannage

| Problème | Solution |
|----------|----------|
| Modération renvoie HTML | `EXPO_PUBLIC_API_URL` incorrect ou deploy raté |
| 401 sur cron | `CRON_SECRET` manquant ou différent entre Vercel et ta requête |
| Stripe webhook 400 | `STRIPE_WEBHOOK_SECRET` incorrect pour l'endpoint production |
| Build Vercel échoue | Vérifier `npm run build` en local |
