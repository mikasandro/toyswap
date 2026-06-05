# Lie TOYSWAP mobile à expo.dev (EAS)
$ErrorActionPreference = "Stop"
$mobile = Join-Path $PSScriptRoot ".." "apps" "mobile" | Resolve-Path

Write-Host "=== Liaison Expo TOYSWAP ===" -ForegroundColor Cyan
Set-Location $mobile

Write-Host "`n1/3 Connexion Expo..." -ForegroundColor Yellow
Write-Host "   → Une page expo.dev va s'ouvrir (ou copie le lien affiché)." -ForegroundColor Gray
npx expo login --browser
if ($LASTEXITCODE -ne 0) {
  Write-Host "`nSi le navigateur ne s'ouvre pas, essaie :" -ForegroundColor Yellow
  Write-Host "   npx expo login -u TON_EMAIL -p TON_MOT_DE_PASSE" -ForegroundColor White
  exit 1
}

Write-Host "`n2/3 Création / liaison projet EAS..." -ForegroundColor Yellow
npx eas init --non-interactive
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n3/3 Enregistrement Project ID dans .env..." -ForegroundColor Yellow
$infoJson = npx eas project:info --json 2>$null
$projectId = ($infoJson | ConvertFrom-Json).projectId
if (-not $projectId) {
  Write-Host "Impossible de lire le Project ID." -ForegroundColor Red
  exit 1
}

$envFile = Join-Path $mobile ".env"
$content = if (Test-Path $envFile) { Get-Content $envFile -Raw } else { "" }
if ($content -match "EXPO_PUBLIC_EAS_PROJECT_ID=") {
  $content = $content -replace "EXPO_PUBLIC_EAS_PROJECT_ID=.*(\r?\n)?", "EXPO_PUBLIC_EAS_PROJECT_ID=$projectId`n"
} else {
  if ($content -and -not $content.EndsWith("`n")) { $content += "`n" }
  $content += "EXPO_PUBLIC_EAS_PROJECT_ID=$projectId`n"
}
[System.IO.File]::WriteAllText($envFile, $content.TrimEnd() + "`n")

$account = npx eas whoami 2>$null
Write-Host "`n✅ Projet Expo lié !" -ForegroundColor Green
Write-Host "   Compte     : $account"
Write-Host "   Project ID : $projectId"
Write-Host "   Dashboard  : https://expo.dev/accounts/$account/projects/toyswap"
Write-Host "`nRedémarre Expo : npx expo start -c" -ForegroundColor Cyan
