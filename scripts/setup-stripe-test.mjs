/**
 * Migration Stripe Live → Test pour Loopi (beta / testeurs Play Store).
 * Sauvegarde les clés Live dans .env.stripe-live puis configure test local + Vercel + mobile.
 *
 * Prérequis : .env.stripe-test avec STRIPE_TEST_SECRET_KEY + STRIPE_TEST_PUBLISHABLE_KEY
 * ou clés déjà présentes dans .env.local (sk_test_ / pk_test_).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envLocalPath = join(root, ".env.local");
const stripeLivePath = join(root, ".env.stripe-live");
const stripeTestPath = join(root, ".env.stripe-test");
const mobileEnvPath = join(root, "apps/mobile/.env");
const easJsonPath = join(root, "apps/mobile/eas.json");
const webhookUrl = "https://toyswap.vercel.app/api/stripe/webhook";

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

function requireTestSecret() {
  const testFile = loadEnvFile(stripeTestPath);
  const localFile = loadEnvFile(envLocalPath);
  const sk =
    testFile.STRIPE_TEST_SECRET_KEY ??
    testFile.STRIPE_SECRET_KEY ??
    localFile.STRIPE_SECRET_KEY ??
    process.env.STRIPE_TEST_SECRET_KEY ??
    process.env.STRIPE_SECRET_KEY ??
    "";
  if (!sk.startsWith("sk_test_")) {
    console.error(
      "Clé secrète Test manquante. Créez .env.stripe-test avec :\n" +
        "STRIPE_TEST_SECRET_KEY=sk_test_...\n" +
        "STRIPE_TEST_PUBLISHABLE_KEY=pk_test_...\n" +
        "Puis relancez : node scripts/setup-stripe-test.mjs"
    );
    process.exit(1);
  }
  return sk;
}

function requireTestPublishable() {
  const testFile = loadEnvFile(stripeTestPath);
  const localFile = loadEnvFile(envLocalPath);
  const mobileFile = loadEnvFile(mobileEnvPath);
  const pk =
    testFile.STRIPE_TEST_PUBLISHABLE_KEY ??
    testFile.STRIPE_PUBLISHABLE_KEY ??
    localFile.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ??
    mobileFile.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ??
    process.env.STRIPE_TEST_PUBLISHABLE_KEY ??
    "";
  if (!pk.startsWith("pk_test_")) {
    console.error("Clé publique Test manquante (pk_test_...) dans .env.stripe-test");
    process.exit(1);
  }
  return pk;
}

function backupLiveKeys() {
  const local = loadEnvFile(envLocalPath);
  const sk = local.STRIPE_SECRET_KEY ?? "";
  if (!sk.startsWith("sk_live_")) return;

  let live = existsSync(stripeLivePath) ? readFileSync(stripeLivePath, "utf8") : "";
  live = upsertEnvLine(live, "STRIPE_LIVE_SECRET_KEY", sk);
  if (local.STRIPE_PRICE_ID) live = upsertEnvLine(live, "STRIPE_LIVE_PRICE_ID", local.STRIPE_PRICE_ID);
  if (local.STRIPE_WEBHOOK_SECRET) {
    live = upsertEnvLine(live, "STRIPE_LIVE_WEBHOOK_SECRET", local.STRIPE_WEBHOOK_SECRET);
  }
  const pk = loadEnvFile(mobileEnvPath).EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";
  if (pk.startsWith("pk_live_")) live = upsertEnvLine(live, "STRIPE_LIVE_PUBLISHABLE_KEY", pk);
  writeFileSync(stripeLivePath, live, "utf8");
  console.log("Sauvegarde Live → .env.stripe-live");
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
      p.unit_amount === 299 &&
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
        unit_amount: "299",
        "recurring[interval]": "month",
      })
    );
    console.log(`Prix Test créé : ${price.id}`);
  } else {
    console.log(`Prix Test OK : ${price.id}`);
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
    console.log(`Webhook Test créé : ${endpoint.id}`);
  } else {
    const body = new URLSearchParams({ disabled: "false" });
    for (const ev of events) body.append("enabled_events[]", ev);
    endpoint = await stripeRequest(sk, `/webhook_endpoints/${endpoint.id}`, body);
    console.log(`Webhook Test mis à jour : ${endpoint.id}`);
  }
  return endpoint.secret;
}

function updateLocalEnv(sk, pk, priceId, webhookSecret) {
  let envLocal = existsSync(envLocalPath) ? readFileSync(envLocalPath, "utf8") : "";
  envLocal = upsertEnvLine(envLocal, "STRIPE_SECRET_KEY", sk);
  envLocal = upsertEnvLine(envLocal, "STRIPE_PRICE_ID", priceId);
  envLocal = upsertEnvLine(envLocal, "STRIPE_WEBHOOK_SECRET", webhookSecret);
  envLocal = upsertEnvLine(envLocal, "EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY", pk);
  envLocal = upsertEnvLine(envLocal, "EXPO_PUBLIC_API_URL", "https://toyswap.vercel.app");
  writeFileSync(envLocalPath, envLocal, "utf8");
  console.log("Mis à jour : .env.local");

  if (existsSync(easJsonPath)) {
    let eas = readFileSync(easJsonPath, "utf8");
    eas = eas.replace(
      /"EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "pk_[^"]+"/g,
      `"EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY": "${pk}"`
    );
    writeFileSync(easJsonPath, eas, "utf8");
    console.log("Mis à jour : apps/mobile/eas.json");
  }

  spawnSync("node", ["scripts/sync-mobile-env.mjs"], { cwd: root, stdio: "inherit" });
}

function updateVercelEnv(name, value) {
  spawnSync("npx", ["vercel", "env", "rm", name, "production", "--yes"], {
    cwd: root,
    shell: true,
    encoding: "utf8",
  });
  const add = spawnSync("npx", ["vercel", "env", "add", name, "production", "--force"], {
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
  const deploy = spawnSync("npx", ["vercel", "deploy", "--prod", "--yes"], {
    cwd: root,
    shell: true,
    stdio: "inherit",
  });
  if (deploy.status !== 0) process.exit(deploy.status ?? 1);
}

async function main() {
  backupLiveKeys();
  const sk = requireTestSecret();
  const pk = requireTestPublishable();

  const account = await stripeGet(sk, "/account");
  console.log("\n=== Compte Test ===");
  console.log(`ID        : ${account.id}`);
  console.log(`Paiements : ${account.charges_enabled ? "OK" : "NON"}`);

  const priceId = await ensurePrice(sk);
  await ensureCoupons(sk);
  const webhookSecret = await ensureWebhook(sk);

  updateLocalEnv(sk, pk, priceId, webhookSecret);

  console.log("\n=== Vercel (production API — clés TEST) ===");
  for (const [name, value] of [
    ["STRIPE_SECRET_KEY", sk],
    ["STRIPE_PRICE_ID", priceId],
    ["STRIPE_WEBHOOK_SECRET", webhookSecret],
  ]) {
    updateVercelEnv(name, value);
  }

  console.log("\n=== Déploiement Vercel ===");
  deployVercel();

  console.log("\n=== Terminé (mode TEST) ===");
  console.log("Carte test : 4242 4242 4242 4242 — aucun prélèvement réel.");
  console.log("Prochaine étape : rebuild EAS (pk_test_ embarqué) pour les testeurs Play Store.");
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
