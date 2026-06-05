import pg from "pg";
const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = process.env.SUPABASE_DB_PASSWORD;
const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:3000";
const cronSecret = process.env.CRON_SECRET;

async function runViaApi() {
  if (!cronSecret) {
    console.error("CRON_SECRET manquant dans .env.local");
    process.exit(1);
  }

  const response = await fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/cron/exchange-deadlines`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cronSecret}` },
  });
  const data = await response.json();
  if (!response.ok) {
    console.error(data.error ?? response.statusText);
    process.exit(1);
  }
  console.log("Cron OK:", data);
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
  const { rows } = await client.query("SELECT * FROM process_exchange_shipment_deadlines()");
  console.log(`Traité: ${rows.length} notification(s) in-app`);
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
