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

const { rows: profiles } = await client.query("SELECT id FROM profiles LIMIT 2");
if (profiles.length < 1) {
  console.log("No profiles");
  process.exit(0);
}

await client.query("SELECT insert_notification($1, $2, $3, $4)", [
  profiles[0].id,
  "Test notification",
  "Trigger OK",
  JSON.stringify({ type: "exchange_requested", exchangeId: "00000000-0000-0000-0000-000000000001" }),
]);

const { rows } = await client.query("SELECT COUNT(*)::int AS n FROM notifications");
console.log("After test insert, count:", rows[0].n);

const { rows: ex } = await client.query(
  "SELECT id, initiator_id, recipient_id, status FROM exchanges ORDER BY created_at DESC LIMIT 1"
);
console.log("Latest exchange:", ex[0] ?? "none");

await client.end();
