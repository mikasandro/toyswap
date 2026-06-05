import pg from "pg";

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = process.env.SUPABASE_DB_PASSWORD;

if (!password) {
  console.error("SUPABASE_DB_PASSWORD manquant");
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

const checks = {
  column_leaderboard_premium_until: (
    await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'profiles'
         AND column_name = 'leaderboard_premium_until'`
    )
  ).rowCount > 0,
  function_process_leaderboard_monthly_rewards: (
    await client.query(
      `SELECT 1 FROM information_schema.routines
       WHERE routine_schema = 'public'
         AND routine_name = 'process_leaderboard_monthly_rewards'`
    )
  ).rowCount > 0,
  table_leaderboard_reward_grants: (
    await client.query(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'leaderboard_reward_grants'`
    )
  ).rowCount > 0,
};

let latestMigrations = [];
try {
  const { rows } = await client.query(
    `SELECT version FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 5`
  );
  latestMigrations = rows.map((r) => r.version);
} catch {
  latestMigrations = ["table supabase_migrations.schema_migrations inaccessible"];
}

const applied =
  checks.column_leaderboard_premium_until &&
  checks.function_process_leaderboard_monthly_rewards &&
  checks.table_leaderboard_reward_grants;

console.log(JSON.stringify({ migration038_applied: applied, checks, latestMigrations }, null, 2));

await client.end();
process.exit(applied ? 0 : 1);
