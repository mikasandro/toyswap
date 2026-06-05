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

  const tables = await client.query(`
    SELECT
      to_regclass('public.badges') AS badges,
      to_regclass('public.user_badges') AS user_badges
  `);
  console.log("tables:", tables.rows[0]);

  try {
    const counts = await client.query(`
      SELECT
        (SELECT count(*)::int FROM badges) AS badges,
        (SELECT count(*)::int FROM user_badges) AS user_badges
    `);
    console.log("counts:", counts.rows[0]);

    const badges = await client.query(
      "SELECT slug, threshold_points FROM badges ORDER BY threshold_points"
    );
    console.log("badge seed:", badges.rows);

    const profiles = await client.query(
      "SELECT id, display_name, points_total FROM profiles ORDER BY points_total DESC LIMIT 5"
    );
    console.log("profiles:", profiles.rows);

    const earned = await client.query(`
      SELECT p.display_name, b.slug, ub.earned_at
      FROM user_badges ub
      JOIN profiles p ON p.id = ub.user_id
      JOIN badges b ON b.id = ub.badge_id
      ORDER BY ub.earned_at DESC
      LIMIT 10
    `);
    console.log("earned:", earned.rows);

    const fn = await client.query(
      "SELECT proname FROM pg_proc WHERE proname IN ('sync_user_badges', 'sync_profile_points')"
    );
    console.log("functions:", fn.rows.map((r) => r.proname).join(", "));
  } catch (error) {
    console.error("query error:", error instanceof Error ? error.message : error);
  }

  await client.end();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
