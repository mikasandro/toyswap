# Étape 3.3 — Abonnement Stripe (5,90 €/mois)

> **Statut :** code prêt. Il reste à coller vos clés (5 min).

## Méthode simple (recommandée) — API Next.js locale

Pas besoin de déployer Supabase Edge Functions pour tester.

### 1. Clés Stripe (mode Test)

Dashboard → **Developers → API keys** :
- `pk_test_...`
- `sk_test_...`

### 2. Configuration automatique

```powershell
cd toyswap
powershell -ExecutionPolicy Bypass -File scripts/setup-stripe.ps1
```

Le script crée :
- `apps/mobile/.env`
- `.env.local` (serveur Next.js)

### 3. Migration SQL

Exécutez dans Supabase SQL Editor :
`supabase/migrations/007_subscriptions_rls.sql`

### 4. Lancer les 2 serveurs

**Terminal 1 — API Stripe :**
```bash
cd toyswap
npm run dev
```

**Terminal 2 — App mobile :**
```bash
cd apps/mobile
npx expo start --lan
```

### 5. Tester

1. Connecte-toi dans l'app
2. **Profil → S'abonner via Stripe**
3. Carte test : `4242 4242 4242 4242`
4. → **Abonné ✓** → échanges débloqués

---

## Configuration manuelle

**`apps/mobile/.env`**
```env
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_API_URL=http://192.168.1.50:3000
```
⚠️ Utilisez l'**IP LAN** de votre PC, pas `localhost`.

**`.env.local`** (racine)
```env
STRIPE_SECRET_KEY=sk_test_...
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

---

## Webhook (production)

URL : `https://votre-domaine.com/api/stripe/webhook`

Événements : `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`

En dev, la sync au retour app (`sync-checkout-session`) suffit.

---

## Alternative : Supabase Edge Functions

Voir dossier `supabase/functions/` si vous préférez déployer sur Supabase cloud.

---

## Cartes test

| Numéro | Résultat |
|--------|----------|
| 4242 4242 4242 4242 | OK |
| 4000 0000 0000 9995 | Refusé |
