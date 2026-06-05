import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

try {
  const env = readFileSync(join(root, ".env.local"), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {
  // ignore
}

const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error("SUPABASE_DB_PASSWORD manquant dans .env.local");
  process.exit(1);
}

const client = new pg.Client({
  host: process.env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(process.env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew"}`,
  password,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

async function q(label, sql) {
  const { rows } = await client.query(sql);
  console.log(`\n=== ${label} ===`);
  console.table(rows);
}

await client.connect();
await q("profiles (points_total)", `
  SELECT display_name, email, points_total
  FROM profiles
  ORDER BY points_total DESC
  LIMIT 10
`);
await q("point_events récents", `
  SELECT pe.type, pe.points, pe.created_at, p.display_name
  FROM point_events pe
  JOIN profiles p ON p.id = pe.user_id
  ORDER BY pe.created_at DESC
  LIMIT 10
`);
await q("annonces publiées sans +300 pts", `
  SELECT l.id, l.title, p.display_name, l.published_at
  FROM listings l
  JOIN profiles p ON p.id = l.owner_id
  WHERE l.status = 'published'
    AND NOT EXISTS (
      SELECT 1 FROM point_events pe
      WHERE pe.reference_id = l.id AND pe.type = 'listing_created'
    )
  ORDER BY l.published_at DESC
`);
await q("leaderboard_monthly (vue SQL)", `
  SELECT user_id, points, rank FROM leaderboard_monthly ORDER BY rank LIMIT 10
`);
await q("RLS point_events", `
  SELECT pol.polname, pol.polcmd::text,
         pg_get_expr(pol.polqual, pol.polrelid) AS qual,
         pg_get_expr(pol.polwithcheck, pol.polrelid) AS with_check
  FROM pg_policy pol
  JOIN pg_class cls ON cls.oid = pol.polrelid
  WHERE cls.relname = 'point_events'
`);
await client.end();
