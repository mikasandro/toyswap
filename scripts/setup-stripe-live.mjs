/**
 * Migration Stripe Test → Live pour Loopi.
 * Prérequis : STRIPE_SECRET_KEY=sk_live_... (dans .env.local ou .env.stripe-live)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envLocalPath = join(root, ".env.local");
const stripeLivePath = join(root, ".env.stripe-live");
const mobileEnvPath = join(root, "apps/mobile/.env");
const easJsonPath = join(root, "apps/mobile/eas.json");
const webhookUrl = "https://toyswap.vercel.app/api/stripe/webhook";
const SUBSCRIPTION_PRICE_CENTS = 299;

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const m = t.match(/^([^=]+)=(.*)$/);
    if (m) out[m[1].trim()] = m[2].trim();
  }
  return out;
}

function upsertEnvLine(content, key, value) {
  const lines = content.split(/\r?\n/).filter((line) => !line.startsWith(`${key}=`));
  lines.push(`${key}=${value}`);
  return `${lines.join("\n").replace(/\n+$/, "")}\n`;
}

function requireLiveSecret() {
  const liveFile = loadEnvFile(stripeLivePath);
  const localFile = loadEnvFile(envLocalPath);
  const sk =
    liveFile.STRIPE_LIVE_SECRET_KEY ??
    liveFile.STRIPE_SECRET_KEY ??
    localFile.STRIPE_SECRET_KEY ??
    process.env.STRIPE_SECRET_KEY ??
    "";
  if (!sk.startsWith("sk_live_")) {
    console.error(
      "Clé secrète Live manquante. Créez .env.stripe-live avec :\n" +
        "STRIPE_LIVE_SECRET_KEY=sk_live_...\n" +
        "STRIPE_LIVE_PUBLISHABLE_KEY=pk_live_...\n" +
        "Puis relancez : node scripts/setup-stripe-live.mjs"
    );
    process.exit(1);
  }
  return sk;
}

function requireLivePublishable() {
  const liveFile = loadEnvFile(stripeLivePath);
  const mobileFile = loadEnvFile(mobileEnvPath);
  const pk =
    liveFile.STRIPE_LIVE_PUBLISHABLE_KEY ??
    liveFile.STRIPE_PUBLISHABLE_KEY ??
    mobileFile.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ??
    process.env.STRIPE_LIVE_PUBLISHABLE_KEY ??
    "";
  if (!pk.startsWith("pk_live_")) {
    console.error("Clé publique Live manquante (pk_live_...) dans .env.stripe-live");
    process.exit(1);
  }
  return pk;
}

async function stripeRequest(sk, path, body) {
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${sk}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json;
}

async function stripeGet(sk, path) {
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    headers: { Authorization: `Bearer ${sk}` },
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json;
}

async function ensureCoupons(sk) {
  for (const c of [
    { id: "loopi_premier_mois_195", amount_off: 195, name: "Premier mois à 1,95 €" },
    { id: "loopi_retention_290", amount_off: 100, name: "Offre rétention — 1 mois à 2,90 €" },
  ]) {
    try {
      await stripeGet(sk, `/coupons/${c.id}`);
      console.log(`Coupon OK : ${c.id}`);
    } catch {
      await stripeRequest(
        sk,
        "/coupons",
        new URLSearchParams({
          id: c.id,
          amount_off: String(c.amount_off),
          currency: "eur",
          duration: "once",
          name: c.name,
        })
      );
      console.log(`Coupon créé : ${c.id}`);
    }
  }
}

async function ensurePrice(sk) {
  const list = await stripeGet(sk, "/prices?active=true&limit=100&expand[]=data.product");
  let price = list.data.find(
    (p) =>
      p.recurring?.interval === "month" &&
      p.unit_amount === SUBSCRIPTION_PRICE_CENTS &&
      typeof p.product === "object" &&
      p.product?.name === "Loopi Illimité"
  );
  if (!price) {
    const product = await stripeRequest(
      sk,
      "/products",
      new URLSearchParams({
        name: "Loopi Illimité",
        description: "Échanges illimités · frais de service réduits",
      })
    );
    price = await stripeRequest(
      sk,
      "/prices",
      new URLSearchParams({
        product: product.id,
        currency: "eur",
        unit_amount: String(SUBSCRIPTION_PRICE_CENTS),
        "recurring[interval]": "month",
      })
    );
    console.log(`Prix Live créé : ${price.id} (${SUBSCRIPTION_PRICE_CENTS / 100} EUR/mois)`);
  } else {
    console.log(`Prix Live OK : ${price.id} (${price.unit_amount / 100} EUR/mois)`);
  }
  return price.id;
}

async function ensureWebhook(sk) {
  const list = await stripeGet(sk, "/webhook_endpoints?limit=20");
  let endpoint = list.data.find((e) => e.url === webhookUrl);
  const events = [
    "checkout.session.completed",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ];
  if (!endpoint) {
    const body = new URLSearchParams({ url: webhookUrl });
    for (const ev of events) body.append("enabled_events[]", ev);
    endpoint = await stripeRequest(sk, "/webhook_endpoints", body);
    console.log(`Webhook créé : ${endpoint.id}`);
  } else {
    const body = new URLSearchParams({ disabled: "false" });
    for (const ev of events) body.append("enabled_events[]", ev);
    endpoint = await stripeRequest(sk, `/webhook_endpoints/${endpoint.id}`, body);
    console.log(`Webhook mis à jour : ${endpoint.id}`);
  }
  return endpoint.secret;
}

function updateLocalEnv(sk, pk, priceId, webhookSecret) {
  let envLocal = existsSync(envLocalPath) ? readFileSync(envLocalPath, "utf8") : "";
  envLocal = upsertEnvLine(envLocal, "STRIPE_SECRET_KEY", sk);
  envLocal = upsertEnvLine(envLocal, "STRIPE_PRICE_ID", priceId);
  envLocal = upsertEnvLine(envLocal, "STRIPE_WEBHOOK_SECRET", webhookSecret);
  writeFileSync(envLocalPath, envLocal, "utf8");
  console.log("Mis à jour : .env.local");

  let mobileEnv = existsSync(mobileEnvPath) ? readFileSync(mobileEnvPath, "utf8") : "";
  mobileEnv = upsertEnvLine(mobileEnv, "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY", pk);
  if (!mobileEnv.includes("EXPO_PUBLIC_API_URL=")) {
    mobileEnv = upsertEnvLine(mobileEnv, "EXPO_PUBLIC_API_URL", "https://toyswap.vercel.app");
  }
  writeFileSync(mobileEnvPath, mobileEnv, "utf8");
  console.log("Mis à jour : apps/mobile/.env");

  if (existsSync(easJsonPath)) {
    let eas = readFileSync(easJsonPath, "utf8");
    eas = eas.replace(/"EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "pk_[^"]+"/g, `"EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "${pk}"`);
    writeFileSync(easJsonPath, eas, "utf8");
    console.log("Mis à jour : apps/mobile/eas.json");
  }
}

function updateVercelEnv(name, value) {
  const rm = spawnSync("vercel", ["env", "rm", name, "production", "--yes"], {
    cwd: root,
    shell: true,
    encoding: "utf8",
  });
  if (rm.status !== 0 && !String(rm.stderr).includes("not found")) {
    console.warn(`vercel env rm ${name}:`, rm.stderr || rm.stdout);
  }
  const add = spawnSync("vercel", ["env", "add", name, "production"], {
    cwd: root,
    shell: true,
    encoding: "utf8",
    input: value,
  });
  if (add.status !== 0) {
    throw new Error(`vercel env add ${name} failed: ${add.stderr || add.stdout}`);
  }
  console.log(`Vercel OK : ${name}`);
}

function deployVercel() {
  const deploy = spawnSync("vercel", ["--prod", "--yes"], {
    cwd: root,
    shell: true,
    encoding: "utf8",
    stdio: "inherit",
  });
  if (deploy.status !== 0) process.exit(deploy.status ?? 1);
}

async function main() {
  const sk = requireLiveSecret();
  const pk = requireLivePublishable();

  const account = await stripeGet(sk, "/account");
  console.log("\n=== Compte Live ===");
  console.log(`Paiements : ${account.charges_enabled ? "OK" : "NON"}`);
  console.log(`Virements : ${account.payouts_enabled ? "OK" : "NON"}`);
  console.log(`Détails   : ${account.details_submitted ? "OK" : "NON"}`);
  if (!account.charges_enabled || !account.details_submitted) {
    throw new Error("Terminez l'onboarding Live dans le Dashboard Stripe.");
  }

  const priceId = await ensurePrice(sk);
  await ensureCoupons(sk);
  const webhookSecret = await ensureWebhook(sk);

  updateLocalEnv(sk, pk, priceId, webhookSecret);

  console.log("\n=== Vercel ===");
  for (const [name, value] of [
    ["STRIPE_SECRET_KEY", sk],
    ["STRIPE_PRICE_ID", priceId],
    ["STRIPE_WEBHOOK_SECRET", webhookSecret],
  ]) {
    updateVercelEnv(name, value);
  }

  console.log("\n=== Déploiement ===");
  deployVercel();

  console.log("\n=== Terminé ===");
  console.log("Prochaine étape : relancer Expo (-c) et tester S'abonner via Stripe avec une vraie carte.");
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
