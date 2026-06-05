import pg from "pg";

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = process.env.SUPABASE_DB_PASSWORD;
const apiBaseUrl =
  process.env.NEXT_PUBLIC_API_URL ?? process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:3000";
const cronSecret = process.env.CRON_SECRET;

async function callApi(path, label) {
  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cronSecret}` },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`${label}: ${data.error ?? response.statusText}`);
  }
  console.log(`${label} OK:`, data);
}

async function runViaApi() {
  if (!cronSecret) {
    console.error("CRON_SECRET manquant dans .env.local");
    process.exit(1);
  }

  await callApi("/api/cron/exchange-deadlines", "Deadlines 72h");
  await callApi("/api/cron/monthly-reset", "Reset quota mensuel");
  await callApi("/api/cron/leaderboard-rewards", "Récompenses Top Loopiz");
  await callApi("/api/cron/semantic-matches", "Matchs sémantiques");
}

async function runViaDb() {
  if (!password) {
    console.error("SUPABASE_DB_PASSWORD manquant.");
    process.exit(1);
  }

  const client = new pg.Client({
    host: process.env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
    port: Number(process.env.SUPABASE_DB_PORT ?? 5432),
    user: `postgres.${projectRef}`,
    password,
    database: "postgres",
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  const deadlines = await client.query("SELECT * FROM process_exchange_shipment_deadlines()");
  const reset = await client.query("SELECT reset_monthly_exchange_quotas() AS count");
  const rewards = await client.query("SELECT process_leaderboard_monthly_rewards() AS count");
  console.log(`Deadlines: ${deadlines.rows.length} notification(s)`);
  console.log(`Reset quota: ${reset.rows[0]?.count ?? 0} profil(s)`);
  console.log(`Récompenses Top Loopiz: ${rewards.rows[0]?.count ?? 0} gagnant(s)`);
  await client.end();
}

const mode = process.argv[2] ?? "api";
if (mode === "db") {
  runViaDb().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
} else {
  runViaApi().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
