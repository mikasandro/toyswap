import pg from "pg";

const client = new pg.Client({
  host: "aws-0-eu-west-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.dfmhntsehnocdzdjrmew",
  password: process.env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

await client.connect();
const policies = await client.query(
  "SELECT policyname, tablename FROM pg_policies WHERE schemaname='public' AND tablename='notifications'"
);
console.log("Policies:", policies.rows);
const triggers = await client.query(`
  SELECT t.tgname FROM pg_trigger t
  JOIN pg_class c ON t.tgrelid = c.oid
  WHERE c.relname IN ('exchanges', 'profiles') AND NOT t.tgisinternal
`);
console.log("Triggers:", triggers.rows.map((r) => r.tgname));
const count = await client.query("SELECT COUNT(*)::int AS n FROM notifications");
console.log("Count:", count.rows[0].n);
const sample = await client.query(
  "SELECT id, user_id, title, read_at FROM notifications ORDER BY created_at DESC LIMIT 3"
);
console.log("Sample:", sample.rows);
await client.end();
