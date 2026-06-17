# Configuration expédition / bordereaux Loopi

## Modèle économique retenu (option B)

Le checkout Stripe **Frais de service** inclut le **frais de port** lorsqu'un devis a été obtenu via `POST /api/shipping/quote`. L'utilisateur peut aussi acheter son bordereau hors app (Phase 1) et saisir le suivi manuellement.

## Fournisseur transporteur

| Variable | Description |
|----------|-------------|
| `SHIPPING_PROVIDER` | `mock` (défaut), `sendcloud` ou `boxtal` |
| `SENDCLOUD_PUBLIC_KEY` | Clé publique Sendcloud |
| `SENDCLOUD_SECRET_KEY` | Clé secrète Sendcloud |
| `BOXTAL_ACCESS_KEY` | Clé Boxtal (Phase ultérieure) |
| `BOXTAL_SECRET_KEY` | Secret Boxtal |

Sans clés, l'app utilise le **mode mock** : devis fictifs et PDF placeholder — idéal pour développement et tests.

## Compte Sendcloud (production)

1. Créer un compte sur [sendcloud.com](https://www.sendcloud.com/)
2. Activer Colissimo, Mondial Relay et Chronopost dans le panel
3. Récupérer les clés API (Settings → Integrations → API)
4. Définir `SHIPPING_PROVIDER=sendcloud` sur le serveur Next.js / Supabase Edge Functions
5. Appliquer les migrations `044`, `047`, `048`

## Migrations Supabase

```bash
supabase db push
# ou appliquer manuellement :
# 044_chronopost_delivery.sql
# 047_hand_delivery_cron_messages.sql
# 048_shipping_labels.sql
```

## Flux utilisateur

1. Validation mutuelle → statut `awaiting_shipment`
2. Paiement frais de service (+ port si devis)
3. Adresse d'expédition → devis → **Générer mon bordereau**
4. Télécharger le PDF, coller l'étiquette, confirmer l'envoi (suivi pré-rempli)

Remise en main propre : pas de bordereau, confirmation directe via le chat.

## Vérifier le schéma adresses

```bash
npm run shipping:verify-schema
```

Attendu : `✅ Table shipping_addresses disponible.`

## Dépannage

| Message | Cause | Action |
|---------|-------|--------|
| `JSON Parse error` / `Unexpected character` | Réponse Supabase non-JSON (table absente, réseau) | `npm run shipping:verify-schema` puis appliquer migration 048 |
| `Table adresses non activée` | Migration 048/050 non appliquée | `supabase db push` ou SQL Editor |
| `Permission refusée` | Session expirée | Se reconnecter |
