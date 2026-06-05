#!/usr/bin/env node
/**
 * Guide visuel : autoriser l'import auto OU upload manuel Play Console.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const email = "eas-play-submit@toyswap-play.iam.gserviceaccount.com";
const aab = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
  "apps/mobile/build/Loopi-v0.2.0-code2.aab"
);

const ps = `
$email = '${email}'
Set-Clipboard -Value $email
Add-Type -AssemblyName Microsoft.VisualBasic
$msg = @"
Loopi — 2 minutes (obligatoire une fois)

Page ouverte : Inviter un utilisateur

1. Coller l'e-mail (deja dans presse-papier)
2. Applications : cocher Loopi
3. Cocher :
   - Voir les infos app
   - Publier sur pistes de test
4. Inviter l'utilisateur

Clique OK → import automatique du AAB.

Fichier AAB :
${aab.replace(/\\\\/g, '\\\\\\\\')}
"@
[void][Microsoft.VisualBasic.Interaction]::MsgBox($msg, [Microsoft.VisualBasic.MsgBoxStyle]::Information, 'Loopi')
`;

spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit", shell: true });
