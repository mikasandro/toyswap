#!/usr/bin/env node
/**
 * Vérifie la config EAS Submit → Google Play (test interne).
 * Usage: node scripts/setup-play-submit.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = path.join(root, "apps/mobile/google-play-service-account.json");

console.log("\n=== Loopi — Config Google Play Submit (EAS) ===\n");
console.log("Fichier attendu :");
console.log(`  ${keyPath}\n`);

console.log("Étapes Play Console (une seule fois) :\n");
console.log("Google a retiré le menu « Accès aux API ».");
console.log("Il faut inviter le compte de service comme utilisateur :\n");
console.log("1. https://play.google.com/console/users-and-permissions");
console.log("2. Inviter de nouveaux utilisateurs");
console.log("3. E-mail du compte de service (copier-coller) :");
console.log("   eas-play-submit@toyswap-play.iam.gserviceaccount.com");
console.log("4. Onglet Applications → cocher Loopi");
console.log("5. Permissions minimales :");
console.log("   • Voir les informations sur les applications");
console.log("   • Publier des versions sur les pistes de test");
console.log("6. Inviter l'utilisateur (pas de validation e-mail requise)\n");
console.log("La clé JSON est déjà dans apps/mobile/ (côté Google Cloud).\n");

if (!existsSync(keyPath)) {
  console.log("❌ Fichier JSON absent — colle-le puis relance ce script.\n");
  process.exit(1);
}

let json;
try {
  json = JSON.parse(readFileSync(keyPath, "utf8"));
} catch {
  console.log("❌ JSON invalide.\n");
  process.exit(1);
}

if (!json.client_email || !json.private_key) {
  console.log("❌ JSON incomplet (client_email / private_key manquants).\n");
  process.exit(1);
}

console.log("✅ Compte de service détecté :", json.client_email);
console.log("✅ Package Android      : com.toyswap.app");
console.log("✅ Piste EAS            : internal (test interne)\n");
console.log("Pour envoyer le .aab :\n");
console.log("  cd apps/mobile");
console.log("  npm run submit:android:aab\n");
console.log("Ou le dernier build Expo :");
console.log("  npm run submit:android\n");
