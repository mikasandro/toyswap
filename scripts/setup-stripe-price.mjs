import Stripe from "stripe";
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env.local");

const env = readFileSync(envPath, "utf8");
const keyMatch = env.match(/^STRIPE_SECRET_KEY=(.+)$/m);
if (!keyMatch) {
  console.error("STRIPE_SECRET_KEY manquante dans .env.local");
  process.exit(1);
}

const stripe = new Stripe(keyMatch[1].trim(), { apiVersion: "2024-11-20.acacia" });

async function main() {
  const existing = await stripe.prices.list({
    active: true,
    limit: 100,
    expand: ["data.product"],
  });

  let price = existing.data.find(
    (p) =>
      p.recurring?.interval === "month" &&
      p.unit_amount === 390 &&
      typeof p.product === "object" &&
      p.product &&
      !("deleted" in p.product && p.product.deleted) &&
      p.product.name === "Loopi Illimité"
  );

  if (!price) {
    const product = await stripe.products.create({
      name: "Loopi Illimité",
      description: "Échanges illimités · frais de service réduits",
    });
    price = await stripe.prices.create({
      product: product.id,
      currency: "eur",
      unit_amount: 390,
      recurring: { interval: "month" },
    });
    console.log(`Produit créé : ${product.id}`);
  } else {
    console.log(`Prix existant réutilisé : ${price.id}`);
  }

  const lines = env.split(/\r?\n/).filter((line) => !line.startsWith("STRIPE_PRICE_ID="));
  lines.push(`STRIPE_PRICE_ID=${price.id}`);
  writeFileSync(envPath, `${lines.join("\n")}\n`, "utf8");
  console.log(`OK — STRIPE_PRICE_ID=${price.id} enregistré dans .env.local`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
