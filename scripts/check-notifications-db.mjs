import pg from "pg";

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const client = new pg.Client({
  host: process.env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(process.env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${projectRef}`,
  password: process.env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

async function main() {
  await client.connect();
  const table = await client.query("SELECT to_regclass('public.notifications') AS tbl");
  const triggers = await client.query(
    "SELECT tgname FROM pg_trigger WHERE tgname IN ('on_exchange_notify', 'on_profile_free_limit')"
  );
  const functions = await client.query(
    "SELECT proname FROM pg_proc WHERE proname IN ('notify_exchange_user', 'insert_notification')"
  );
  console.log("table:", table.rows[0].tbl);
  console.log("triggers:", triggers.rows.map((r) => r.tgname).join(", ") || "none");
  console.log("functions:", functions.rows.map((r) => r.proname).join(", ") || "none");
  await client.end();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
