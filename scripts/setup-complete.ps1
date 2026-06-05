# TOYSWAP — Configuration complete (Supabase + Stripe + .env)
# Usage: powershell -ExecutionPolicy Bypass -File scripts/setup-complete.ps1

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$MobileEnv = Join-Path $Root "apps\mobile\.env"
$ServerEnv = Join-Path $Root ".env.local"
$SqlFile = Join-Path $Root "supabase\setup_all_migrations.sql"

$defaultIp = (
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -notmatch 'Loopback' -and $_.IPAddress -notmatch '^169\.' } |
  Select-Object -First 1 -ExpandProperty IPAddress
)
if ([string]::IsNullOrWhiteSpace($defaultIp)) { $defaultIp = "192.168.1.50" }

# Conserver les cles Stripe deja presentes
$existingPk = ""
$existingSk = ""
if (Test-Path $MobileEnv) {
  $existingPk = (Select-String -Path $MobileEnv -Pattern '^EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=(.+)$').Matches.Groups[1].Value
}
if (Test-Path $ServerEnv) {
  $existingSk = (Select-String -Path $ServerEnv -Pattern '^STRIPE_SECRET_KEY=(.+)$').Matches.Groups[1].Value
}

Write-Host ""
Write-Host "=== TOYSWAP — Configuration complete ===" -ForegroundColor Cyan
Write-Host ""

Write-Host "Etape 1/3 — Creer le projet Supabase (si pas encore fait)" -ForegroundColor Yellow
Write-Host "  Le navigateur va s'ouvrir sur supabase.com/dashboard/new"
Write-Host "  Nom suggere : toyswap | Region : EU (Frankfurt ou Paris)"
Write-Host ""
Start-Process "https://supabase.com/dashboard/new"
Read-Host "Appuyez sur Entree quand le projet est cree"

Write-Host ""
Write-Host "Etape 2/3 — Coller vos cles Supabase" -ForegroundColor Yellow
Write-Host "  Dashboard → Project Settings (engrenage) → API"
Write-Host ""
$supabaseUrl = Read-Host "Project URL (https://xxx.supabase.co)"
$supabaseAnon = Read-Host "Cle anon public (eyJ...)"
$supabaseService = Read-Host "Cle service_role (eyJ...)"

if (-not $existingPk) {
  $existingPk = Read-Host "pk_test_... (Stripe publishable key)"
}
if (-not $existingSk) {
  $existingSk = Read-Host "sk_test_... (Stripe secret key - reste locale)"
}

$lanIp = Read-Host "IP LAN de votre PC [$defaultIp]"
if ([string]::IsNullOrWhiteSpace($lanIp)) { $lanIp = $defaultIp }

$mobileContent = @"
EXPO_PUBLIC_SUPABASE_URL=$supabaseUrl
EXPO_PUBLIC_SUPABASE_ANON_KEY=$supabaseAnon
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=$existingPk
EXPO_PUBLIC_API_URL=http://${lanIp}:3000
"@

$serverContent = @"
STRIPE_SECRET_KEY=$existingSk
SUPABASE_URL=$supabaseUrl
SUPABASE_ANON_KEY=$supabaseAnon
SUPABASE_SERVICE_ROLE_KEY=$supabaseService
"@

Set-Content -Path $MobileEnv -Value $mobileContent -Encoding UTF8
Set-Content -Path $ServerEnv -Value $serverContent -Encoding UTF8

Write-Host ""
Write-Host "Fichiers crees :" -ForegroundColor Green
Write-Host "  apps/mobile/.env"
Write-Host "  .env.local"
Write-Host ""

# Extraire l'ID projet pour ouvrir le SQL Editor
$projectRef = ""
if ($supabaseUrl -match 'https://([^.]+)\.supabase\.co') {
  $projectRef = $Matches[1]
}

Write-Host "Etape 3/3 — Migrations SQL" -ForegroundColor Yellow
Write-Host "  Fichier pret : supabase/setup_all_migrations.sql"
Write-Host "  Copiez tout le contenu dans Supabase → SQL Editor → Run"
Write-Host ""

if ($projectRef) {
  $sqlUrl = "https://supabase.com/dashboard/project/$projectRef/sql/new"
  Write-Host "  Ouverture du SQL Editor..." -ForegroundColor Cyan
  Start-Process $sqlUrl
}

if (Test-Path $SqlFile) {
  try {
    Get-Content $SqlFile -Raw | Set-Clipboard
    Write-Host "  SQL copie dans le presse-papier — collez (Ctrl+V) dans l'editeur SQL" -ForegroundColor Green
  } catch {
    Write-Host "  Ouvrez manuellement : $SqlFile"
  }
}

Write-Host ""
Write-Host "Ensuite lancez :" -ForegroundColor Yellow
Write-Host "  Terminal 1 : cd $Root ; npm run dev"
Write-Host "  Terminal 2 : cd $Root\apps\mobile ; npx expo start --lan"
Write-Host ""
Write-Host "Test : Profil → S'abonner via Stripe → carte 4242 4242 4242 4242"
Write-Host ""
