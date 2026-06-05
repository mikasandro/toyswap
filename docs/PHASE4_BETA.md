# Phase 4 — Beta TestFlight / Play Store

> **Prérequis :** parrainage, quota 3.7 et modération validés.

## Vue d'ensemble

| Plateforme | Canal beta | Compte requis |
|------------|------------|---------------|
| **iOS** | TestFlight | Apple Developer (99 €/an) |
| **Android** | Play Console — test interne | Google Play Console (25 € une fois) |

## ⚠️ Point bloquant : API en production

En dev, l'app utilise `EXPO_PUBLIC_API_URL=http://192.168.1.50:3000` (ton PC local).

**Les testeurs beta ne peuvent pas y accéder.** Avant le build beta, déploie l'API Next.js sur une URL **HTTPS publique** (ex. Vercel) :

- Modération IA (`/api/listings/moderate`)
- Signalements (`/api/listings/report`)
- Push (`/api/push/send`)
- Cron (`/api/cron/*`) — planifier via cron externe (Vercel Cron, GitHub Actions…)

### Déploiement Vercel (recommandé)

1. Connecte le repo GitHub à [vercel.com](https://vercel.com)
2. Root directory : racine du monorepo
3. Variables d'environnement (Settings → Environment Variables) :

```
SUPABASE_URL=https://dfmhntsehnocdzdjrmew.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
STRIPE_PRICE_ID=...
OPENAI_API_KEY=...
CRON_SECRET=...
```

4. Après déploiement, note l'URL : `https://toyswap-xxx.vercel.app`
5. Configure-la pour les builds EAS (voir ci-dessous)

---

## Étape 1 — Compte Expo + EAS

```powershell
cd apps/mobile
npm install
npx eas-cli login
npx eas init
```

`eas init` crée le projet sur expo.dev et remplit `EXPO_PUBLIC_EAS_PROJECT_ID` dans ton `.env`.

---

## Étape 2 — Secrets EAS (build cloud)

Remplace les valeurs par les tiennes :

```powershell
cd apps/mobile
npx eas secret:create --scope project --name EXPO_PUBLIC_API_URL --value "https://VOTRE-API.vercel.app"
npx eas secret:create --scope project --name EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY --value "pk_test_..."
npx eas secret:create --scope project --name EXPO_PUBLIC_EAS_PROJECT_ID --value "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

Les clés Supabase sont déjà dans `eas.json` (profils preview/production). Tu peux les migrer en secrets si tu préfères.

Vérification :

```powershell
node scripts/check-beta-ready.mjs
```

---

## Étape 3 — Build beta

### iOS → TestFlight

```powershell
cd apps/mobile
npx eas build --profile preview --platform ios
```

À la fin, soumission TestFlight :

```powershell
npx eas submit --platform ios --latest
```

Ou manuellement : Expo dashboard → Builds → Submit to App Store Connect.

### Android → APK interne (partage direct)

```powershell
npx eas build --profile preview --platform android
```

Télécharge l'APK depuis expo.dev et partage-le aux testeurs (ou passe en AAB + Play Console).

### Android → Play Store (test interne)

```powershell
npx eas build --profile production --platform android
npx eas submit --platform android --latest
```

Configure un compte de service Google Play dans `eas.json` → `submit.production.android.serviceAccountKeyPath`.

---

## Étape 4 — Apple / Google (première fois)

### Apple

1. [developer.apple.com](https://developer.apple.com) — enrolment
2. App Store Connect → **My Apps** → **+** → TOYSWAP
3. Bundle ID : `com.toyswap.app` (identique à `app.config.ts`)
4. Remplis **Privacy Policy URL** et **Support URL** (obligatoire TestFlight)
5. TestFlight → ajoute des testeurs (email)

### Google

1. [play.google.com/console](https://play.google.com/console)
2. Crée l'app TOYSWAP
3. **Test interne** → crée une release avec l'AAB EAS
4. Ajoute des testeurs (liste d'emails)

---

## Étape 5 — Cron production

Les jobs deadline + reset quota doivent tourner sans ton PC :

```powershell
# Exemple manuel (remplace URL et secret)
curl -X POST https://VOTRE-API.vercel.app/api/cron/exchange-deadlines `
  -H "Authorization: Bearer VOTRE_CRON_SECRET"

curl -X POST https://VOTRE-API.vercel.app/api/cron/monthly-reset `
  -H "Authorization: Bearer VOTRE_CRON_SECRET"
```

Planifie-les (Vercel Cron, cron-job.org, GitHub Actions).

---

## Scripts npm (apps/mobile)

| Commande | Action |
|----------|--------|
| `npm run build:preview:ios` | Build iOS beta |
| `npm run build:preview:android` | Build Android APK |
| `npm run build:production` | Build store (iOS + Android) |
| `npm run submit:ios` | Soumettre dernier build iOS |
| `npm run submit:android` | Soumettre dernier build Android |

---

## Checklist avant envoi aux testeurs

- [ ] API déployée en HTTPS (modération + push OK)
- [ ] `EXPO_PUBLIC_API_URL` = URL production dans secrets EAS
- [ ] `EXPO_PUBLIC_EAS_PROJECT_ID` configuré (push distant)
- [ ] Stripe webhook pointe vers l'URL production
- [ ] Cron deadlines actif
- [ ] Test inscription + publication + échange sur build beta
- [ ] Politique de confidentialité en ligne

---

## Prochaines itérations (après beta)

Tu peux revenir modifier l'app à tout moment : bump `version` dans `app.config.ts`, rebuild, resoumettre.

- Remplacer emojis par Ionicons
- Ajustements UX / design
- Nouvelles features
