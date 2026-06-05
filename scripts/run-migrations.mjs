import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const migrationsDir = join(root, "supabase", "migrations");

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const password = process.env.SUPABASE_DB_PASSWORD;

if (!password) {
  console.error("SUPABASE_DB_PASSWORD manquant.");
  console.error("Dashboard → Settings → Database → copiez le mot de passe.");
  console.error('Puis : $env:SUPABASE_DB_PASSWORD="..." ; node scripts/run-migrations.mjs');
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

const files = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

async function main() {
  await client.connect();
  console.log(`Connecté — ${files.length} migrations\n`);

  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), "utf8");
    process.stdout.write(`${file} ... `);
    try {
      await client.query(sql);
      console.log("OK");
    } catch (error) {
      console.log("ERREUR");
      console.error(error.message);
      process.exit(1);
    }
  }

  const { rows } = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log("\nTables créées :", rows.map((r) => r.tablename).join(", "));
  await client.end();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
