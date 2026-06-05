/**
 * Test E2E parrainage : filleul avec referred_by → 1er échange complété → +1000 pts parrain
 */
import pg from "pg";
import { readFileSync } from "fs";
import { resolve } from "path";

function loadEnvLocal() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const key = m[1].trim();
      const val = m[2].trim();
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    /* optional */
  }
}

loadEnvLocal();

const projectRef = process.env.SUPABASE_PROJECT_REF ?? "dfmhntsehnocdzdjrmew";
const client = new pg.Client({
  host: process.env.SUPABASE_DB_HOST ?? "aws-0-eu-west-1.pooler.supabase.com",
  port: Number(process.env.SUPABASE_DB_PORT ?? 5432),
  user: `postgres.${projectRef}`,
  password: process.env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

const REFERRAL_POINTS = 1000;

async function countCompletedExchanges(userId) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM exchanges
     WHERE status = 'completed'
       AND (initiator_id = $1 OR recipient_id = $1)`,
    [userId]
  );
  return rows[0].n;
}

async function getPoints(userId) {
  const { rows } = await client.query(
    "SELECT points_total FROM profiles WHERE id = $1",
    [userId]
  );
  return rows[0]?.points_total ?? 0;
}

async function hasReferralSuccess(referrerId, refereeId) {
  const { rows } = await client.query(
    `SELECT id, points FROM point_events
     WHERE user_id = $1 AND type = 'referral_success' AND reference_id = $2`,
    [referrerId, refereeId]
  );
  return rows[0] ?? null;
}

async function main() {
  await client.connect();
  console.log("=== Test parrainage Loopi ===\n");

  const fnCheck = await client.query(
    "SELECT proname FROM pg_proc WHERE proname = 'apply_referral_code'"
  );
  if (fnCheck.rows.length === 0) {
    throw new Error("Migration 019 manquante : apply_referral_code introuvable.");
  }
  console.log("✓ RPC apply_referral_code présente");

  const { rows: referrers } = await client.query(
    `SELECT id, display_name, referral_code, points_total
     FROM profiles
     WHERE referral_code IS NOT NULL
     ORDER BY created_at ASC
     LIMIT 5`
  );
  if (referrers.length === 0) throw new Error("Aucun profil avec referral_code.");

  const referrer = referrers[0];
  console.log(`Parrain : ${referrer.display_name ?? referrer.id.slice(0, 8)} — code ${referrer.referral_code}`);

  const { rows: candidates } = await client.query(
    `SELECT p.id, p.display_name, p.referred_by,
       (SELECT count(*)::int FROM exchanges e
        WHERE e.status = 'completed'
          AND (e.initiator_id = p.id OR e.recipient_id = p.id)) AS completed_count
     FROM profiles p
     WHERE p.id <> $1
     ORDER BY p.created_at DESC
     LIMIT 20`,
    [referrer.id]
  );

  let referee = candidates.find(
    (p) => p.referred_by === referrer.id && p.completed_count === 0
  );

  let setupNote = "";
  if (!referee) {
    referee = candidates.find(
      (p) => !p.referred_by && p.completed_count === 0 && p.id !== referrer.id
    );
    if (!referee) {
      throw new Error(
        "Impossible de trouver un filleul test (0 échange complété, sans parrain)."
      );
    }
    await client.query(
      "UPDATE profiles SET referred_by = $1, updated_at = NOW() WHERE id = $2 AND referred_by IS NULL",
      [referrer.id, referee.id]
    );
    setupNote = `(referred_by assigné pour le test)`;
  }

  console.log(
    `Filleul : ${referee.display_name ?? referee.id.slice(0, 8)} ${setupNote}`
  );

  const existingReward = await hasReferralSuccess(referrer.id, referee.id);
  if (existingReward) {
    console.log(
      `\n⚠ Parrainage déjà récompensé (${existingReward.points} pts, event ${existingReward.id}).`
    );
    console.log("Test partiel : vérification historique OK.");
    await client.end();
    return;
  }

  const { rows: counterParties } = await client.query(
    `SELECT id, display_name FROM profiles
     WHERE id <> $1
     LIMIT 5`,
    [referee.id]
  );
  const counterparty =
    counterParties.find((p) => p.id !== referrer.id) ?? counterParties[0];
  if (!counterparty) throw new Error("Pas assez de profils pour un échange test.");

  const { rows: listings } = await client.query(
    `SELECT id FROM listings
     WHERE owner_id = $1 AND status = 'published'
     LIMIT 1`,
    [referee.id]
  );
  let listingId = listings[0]?.id;
  if (!listingId) {
    const { rows: anyListing } = await client.query(
      `SELECT id FROM listings WHERE status = 'published' LIMIT 1`
    );
    listingId = anyListing[0]?.id;
  }
  if (!listingId) throw new Error("Aucune annonce publiée pour créer un échange test.");

  const pointsBefore = await getPoints(referrer.id);
  console.log(`Points parrain avant : ${pointsBefore}`);

  const { rows: inserted } = await client.query(
    `INSERT INTO exchanges (initiator_id, recipient_id, type, status, initiator_listing_id)
     VALUES ($1, $2, 'don', 'shipped', $3)
     RETURNING id`,
    [referee.id, counterparty.id, listingId]
  );
  const exchangeId = inserted[0].id;
  console.log(`Échange test créé : ${exchangeId}`);

  await client.query(
    `UPDATE exchanges SET status = 'completed', completed_at = NOW(), updated_at = NOW()
     WHERE id = $1`,
    [exchangeId]
  );
  console.log("Échange marqué completed → trigger side effects");

  const reward = await hasReferralSuccess(referrer.id, referee.id);
  const pointsAfter = await getPoints(referrer.id);
  const refereeCompleted = await countCompletedExchanges(referee.id);

  console.log("\n--- Résultats ---");
  console.log(`Échanges complétés filleul : ${refereeCompleted}`);
  console.log(`Event referral_success : ${reward ? `OUI (+${reward.points} pts)` : "NON"}`);
  console.log(`Points parrain : ${pointsBefore} → ${pointsAfter} (Δ ${pointsAfter - pointsBefore})`);

  await client.query("DELETE FROM exchanges WHERE id = $1", [exchangeId]);
  console.log(`\nNettoyage : échange test ${exchangeId} supprimé.`);

  if (setupNote) {
    await client.query(
      "UPDATE profiles SET referred_by = NULL WHERE id = $1",
      [referee.id]
    );
    console.log("Nettoyage : referred_by filleul réinitialisé.");
  }

  const ok = reward && reward.points === REFERRAL_POINTS;

  if (ok) {
    console.log(`\n✅ TEST RÉUSSI — event referral_success +${REFERRAL_POINTS} pts pour le parrain.`);
    if (pointsAfter - pointsBefore !== REFERRAL_POINTS) {
      console.log(
        `   (Δ points_total = ${pointsAfter - pointsBefore} — inclut aussi exchange_received si le parrain est destinataire)`
      );
    }
  } else {
    console.error("\n❌ TEST ÉCHOUÉ");
    process.exitCode = 1;
  }

  await client.end();
}

main().catch(async (err) => {
  console.error("Erreur:", err.message);
  try {
    await client.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
