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

await client.connect();
await client.query("NOTIFY pgrst, 'reload schema'");
console.log("Schema cache reload requested");
await client.end();
