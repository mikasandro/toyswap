/**
 * Renomme le branding Stripe ToySwap → Loopi (compte + produit d'abonnement).
 * Usage: node scripts/rename-stripe-branding.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

const env = readFileSync(envPath, "utf8");
const keyMatch = env.match(/^STRIPE_SECRET_KEY=(.+)$/m);
const priceIdMatch = env.match(/^STRIPE_PRICE_ID=(.+)$/m);

if (!keyMatch) {
  console.error("STRIPE_SECRET_KEY manquante dans .env.local");
  process.exit(1);
}

const STRIPE_SECRET_KEY = keyMatch[1].trim();
const SUBSCRIPTION_NAME = "Loopi Illimité";
const BUSINESS_NAME = "Loopi";
const STATEMENT_DESCRIPTOR = "LOOPI";

async function stripeRequest(path, method = "GET", body) {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message ?? `Stripe HTTP ${response.status}`);
  }
  return data;
}

function encodeParams(params, prefix = "") {
  const parts = [];
  for (const [key, value] of Object.entries(params)) {
    const fullKey = prefix ? `${prefix}[${key}]` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      parts.push(encodeParams(value, fullKey));
    } else if (value !== undefined && value !== null) {
      parts.push(`${encodeURIComponent(fullKey)}=${encodeURIComponent(String(value))}`);
    }
  }
  return parts.filter(Boolean).join("&");
}

async function updateAccountBranding() {
  const account = await stripeRequest("/account");
  const currentName = account.business_profile?.name ?? account.settings?.branding?.display_name ?? "(inconnu)";

  try {
    await stripeRequest(
      "/account",
      "POST",
      encodeParams({
        business_profile: { name: BUSINESS_NAME },
        settings: {
          branding: { display_name: BUSINESS_NAME },
          payments: { statement_descriptor: STATEMENT_DESCRIPTOR },
        },
      })
    );
    console.log(`Compte Stripe : "${currentName}" → "${BUSINESS_NAME}"`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("on your own account")) {
      console.warn(
        `Nom public non modifiable via API (compte standard). Actuel : "${currentName}".\n` +
          `→ Dashboard : https://dashboard.stripe.com/test/settings/business-details\n` +
          `  Renommer le nom public en "${BUSINESS_NAME}" manuellement.`
      );
      return false;
    }
    throw error;
  }
  return true;
}

async function renameProductIfNeeded(product) {
  if (!product?.id) {
    console.warn("Produit introuvable.");
    return null;
  }

  const oldName = product.name;
  if (oldName === SUBSCRIPTION_NAME) {
    console.log(`Produit ${product.id} déjà nommé "${SUBSCRIPTION_NAME}"`);
    return product.id;
  }

  await stripeRequest(
    `/products/${product.id}`,
    "POST",
    encodeParams({
      name: SUBSCRIPTION_NAME,
      description: "Échanges illimités · frais de service réduits à 0,50 €/envoi",
    })
  );

  console.log(`Produit ${product.id} : "${oldName}" → "${SUBSCRIPTION_NAME}"`);
  return product.id;
}

async function renameProductByPriceId(priceId) {
  const price = await stripeRequest(`/prices/${priceId}?expand[]=product`);
  return renameProductIfNeeded(price.product);
}

async function renameLegacyToySwapProducts() {
  const products = await stripeRequest("/products?active=true&limit=100");
  let renamed = 0;

  for (const product of products.data) {
    if (/toyswap/i.test(product.name) && product.name !== SUBSCRIPTION_NAME) {
      await stripeRequest(
        `/products/${product.id}`,
        "POST",
        encodeParams({
          name: SUBSCRIPTION_NAME,
          description: "Échanges illimités · frais de service réduits à 0,50 €/envoi",
        })
      );
      console.log(`Produit legacy ${product.id} : "${product.name}" → "${SUBSCRIPTION_NAME}"`);
      renamed += 1;
    }
  }

  if (renamed === 0) {
    console.log("Aucun produit legacy ToySwap à renommer.");
  }
}

async function main() {
  await updateAccountBranding();

  const priceId = priceIdMatch?.[1]?.trim();
  if (priceId) {
    await renameProductByPriceId(priceId);
  } else {
    console.warn("STRIPE_PRICE_ID absent — renommage des produits legacy uniquement.");
  }

  await renameLegacyToySwapProducts();

  const account = await stripeRequest("/account");
  let productName = "(n/a)";

  if (priceId) {
    const price = await stripeRequest(`/prices/${priceId}?expand[]=product`);
    productName = price.product?.name ?? productName;
  }

  console.log("\n--- Vérification ---");
  console.log(`Nom public entreprise : ${account.business_profile?.name ?? account.settings?.branding?.display_name}`);
  console.log(`Produit abonnement (${priceId ?? "?"}): ${productName}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
