import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/run-single-migration.mjs 008_points_leaderboard.sql");
  process.exit(1);
}

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = process.env.SUPABASE_DB_PASSWORD;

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

const sql = readFileSync(join(root, "supabase", "migrations", file), "utf8");

async function main() {
  await client.connect();
  process.stdout.write(`${file} ... `);
  await client.query(sql);
  console.log("OK");
  await client.end();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
