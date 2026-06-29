# Migration Stripe Live — Loopi
# Usage: powershell -ExecutionPolicy Bypass -File scripts/setup-stripe-live.ps1

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$StripeLiveEnv = Join-Path $Root ".env.stripe-live"

Write-Host ""
Write-Host "=== Migration Stripe Live ===" -ForegroundColor Cyan
Write-Host "Dashboard : https://dashboard.stripe.com/acct_1Tjxt4DiS7DS0vKr/apikeys"
Write-Host ""

if (-not (Test-Path $StripeLiveEnv)) {
  Write-Host "Fichier .env.stripe-live introuvable." -ForegroundColor Yellow
  $pk = Read-Host "pk_live_... (cle publique Live)"
  $sk = Read-Host "sk_live_... (cle secrete Live - reste locale)"
  @"
STRIPE_LIVE_PUBLISHABLE_KEY=$pk
STRIPE_LIVE_SECRET_KEY=$sk
"@ | Set-Content -Path $StripeLiveEnv -Encoding UTF8
  Write-Host "Cree : .env.stripe-live" -ForegroundColor Green
}

Set-Location $Root
node scripts/setup-stripe-live.mjs
