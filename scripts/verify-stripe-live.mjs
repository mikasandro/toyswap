import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

function loadEnv() {
  const env = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

const env = loadEnv();
const sk = env.STRIPE_SECRET_KEY;
if (!sk) {
  console.error("STRIPE_SECRET_KEY manquante dans .env.local");
  process.exit(1);
}

const mode = sk.startsWith("sk_live_") ? "live" : sk.startsWith("sk_test_") ? "test" : "unknown";
console.log(`Mode Stripe détecté : ${mode}`);

const accountRes = await fetch("https://api.stripe.com/v1/account", {
  headers: { Authorization: `Bearer ${sk}` },
});
const account = await accountRes.json();
if (account.error) {
  console.error(account.error.message);
  process.exit(1);
}

console.log("\n=== Compte Stripe ===");
console.log(`ID          : ${account.id}`);
console.log(`Nom         : ${account.business_profile?.name ?? "—"}`);
console.log(`Paiements   : ${account.charges_enabled ? "activés" : "NON activés"}`);
console.log(`Virements   : ${account.payouts_enabled ? "activés" : "NON activés"}`);
console.log(`Détails OK  : ${account.details_submitted ? "oui" : "non"}`);

const due = account.requirements?.currently_due ?? [];
const pastDue = account.requirements?.past_due ?? [];
if (due.length || pastDue.length) {
  console.log("\nExigences en attente :");
  for (const item of [...due, ...pastDue]) console.log(`  - ${item}`);
} else {
  console.log("\nAucune exigence bloquante.");
}

const priceId = env.STRIPE_PRICE_ID;
if (priceId) {
  const priceRes = await fetch(`https://api.stripe.com/v1/prices/${priceId}?expand[]=product`, {
    headers: { Authorization: `Bearer ${sk}` },
  });
  const price = await priceRes.json();
  if (!price.error) {
    console.log("\n=== Prix abonnement ===");
    console.log(`ID          : ${price.id}`);
    console.log(`Montant     : ${(price.unit_amount / 100).toFixed(2)} ${price.currency.toUpperCase()}`);
    console.log(`Récurrent   : ${price.recurring ? `${price.recurring.interval} (${price.type})` : "NON — paiement unique !"}`);
    console.log(`Produit     : ${typeof price.product === "object" ? price.product.name : price.product}`);
  }
}

const whRes = await fetch("https://api.stripe.com/v1/webhook_endpoints?limit=10", {
  headers: { Authorization: `Bearer ${sk}` },
});
const wh = await whRes.json();
const target = "https://toyswap.vercel.app/api/stripe/webhook";
const endpoint = wh.data?.find((e) => e.url === target);
console.log("\n=== Webhook production ===");
if (endpoint) {
  console.log(`URL         : ${endpoint.url}`);
  console.log(`Statut      : ${endpoint.status}`);
  console.log(`Événements  : ${endpoint.enabled_events.join(", ")}`);
} else {
  console.log(`Aucun endpoint trouvé pour ${target}`);
}

if (!account.charges_enabled || !account.details_submitted) {
  process.exit(2);
}
