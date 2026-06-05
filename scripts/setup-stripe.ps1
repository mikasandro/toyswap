# Configuration Stripe TOYSWAP — script interactif
# Usage: powershell -ExecutionPolicy Bypass -File scripts/setup-stripe.ps1

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$MobileEnv = Join-Path $Root "apps\mobile\.env"
$ServerEnv = Join-Path $Root ".env.local"

$defaultIp = (
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -notmatch 'Loopback' -and $_.IPAddress -notmatch '^169\.' } |
  Select-Object -First 1 -ExpandProperty IPAddress
)
if ([string]::IsNullOrWhiteSpace($defaultIp)) { $defaultIp = "192.168.1.50" }

Write-Host ""
Write-Host "=== Configuration Stripe TOYSWAP ===" -ForegroundColor Cyan
Write-Host "Recuperez vos cles sur https://dashboard.stripe.com/test/apikeys"
Write-Host ""

$pk = Read-Host "pk_test_... (cle publique Stripe)"
$sk = Read-Host "sk_test_... (cle secrete Stripe - reste locale)"
$supabaseUrl = Read-Host "URL Supabase (https://xxx.supabase.co)"
$supabaseAnon = Read-Host "Cle anon Supabase"
$supabaseService = Read-Host "Cle service_role Supabase (Settings > API)"
$lanIp = Read-Host "IP LAN de votre PC [$defaultIp]"
if ([string]::IsNullOrWhiteSpace($lanIp)) { $lanIp = $defaultIp }

$mobileContent = @"
EXPO_PUBLIC_SUPABASE_URL=$supabaseUrl
EXPO_PUBLIC_SUPABASE_ANON_KEY=$supabaseAnon
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=$pk
EXPO_PUBLIC_API_URL=http://${lanIp}:3000
"@

$serverContent = @"
STRIPE_SECRET_KEY=$sk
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
Write-Host "Prochaines etapes :" -ForegroundColor Yellow
Write-Host "  1. Executez la migration 007 dans Supabase SQL Editor"
Write-Host "  2. Terminal 1 : cd $Root ; npm run dev"
Write-Host "  3. Terminal 2 : cd apps/mobile ; npx expo start --lan"
Write-Host "  4. Profil > S'abonner via Stripe"
Write-Host "  5. Carte test : 4242 4242 4242 4242"
Write-Host ""
