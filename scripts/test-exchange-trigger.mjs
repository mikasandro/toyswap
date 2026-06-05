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

const before = await client.query("SELECT COUNT(*)::int AS n FROM notifications");

const profiles = await client.query("SELECT id FROM profiles LIMIT 2");
const listings = await client.query(
  "SELECT id, owner_id FROM listings WHERE status = 'published' LIMIT 2"
);

console.log("Profiles:", profiles.rows.length, "Listings:", listings.rows.length);

if (profiles.rows.length >= 2 && listings.rows.length >= 1) {
  const initiator = profiles.rows[0].id;
  const recipient = profiles.rows[1].id;
  const listing = listings.rows[0].id;

  const ins = await client.query(
    `INSERT INTO exchanges (initiator_id, recipient_id, type, status, initiator_listing_id, recipient_listing_id)
     VALUES ($1, $2, 'don', 'requested', $3, $3)
     RETURNING id`,
    [initiator, recipient, listing]
  );
  console.log("Inserted exchange:", ins.rows[0].id);
}

const after = await client.query(
  "SELECT id, title, user_id FROM notifications ORDER BY created_at DESC LIMIT 3"
);
console.log("Notifications after:", after.rows);
console.log("Count delta:", after.rows.length - before.rows[0].n);

await client.end();
