# Colle tes 3 cles Supabase — met a jour les .env automatiquement
# Usage: powershell -ExecutionPolicy Bypass -File scripts/paste-supabase-keys.ps1

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$MobileEnv = Join-Path $Root "apps\mobile\.env"
$ServerEnv = Join-Path $Root ".env.local"

Write-Host ""
Write-Host "=== Coller les cles Supabase (projet toyswap) ===" -ForegroundColor Cyan
Write-Host "Dashboard → Project Settings → API"
Write-Host ""

$url = Read-Host "Project URL"
$anon = Read-Host "Cle anon public"
$service = Read-Host "Cle service_role"

$pk = ""
$sk = ""
if (Test-Path $MobileEnv) {
  $m = Select-String -Path $MobileEnv -Pattern '^EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=(.+)$'
  if ($m) { $pk = $m.Matches.Groups[1].Value }
}
if (Test-Path $ServerEnv) {
  $s = Select-String -Path $ServerEnv -Pattern '^STRIPE_SECRET_KEY=(.+)$'
  if ($s) { $sk = $s.Matches.Groups[1].Value }
}

$ip = (
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.InterfaceAlias -notmatch 'Loopback' -and $_.IPAddress -notmatch '^169\.' } |
  Select-Object -First 1 -ExpandProperty IPAddress
)
if ([string]::IsNullOrWhiteSpace($ip)) { $ip = "192.168.1.50" }

Set-Content -Path $MobileEnv -Encoding UTF8 -Value @"
EXPO_PUBLIC_SUPABASE_URL=$url
EXPO_PUBLIC_SUPABASE_ANON_KEY=$anon
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=$pk
EXPO_PUBLIC_API_URL=http://${ip}:3000
"@

Set-Content -Path $ServerEnv -Encoding UTF8 -Value @"
STRIPE_SECRET_KEY=$sk
SUPABASE_URL=$url
SUPABASE_ANON_KEY=$anon
SUPABASE_SERVICE_ROLE_KEY=$service
"@

Write-Host ""
Write-Host "OK — .env mis a jour" -ForegroundColor Green

if ($url -match 'https://([^.]+)\.supabase\.co') {
  Start-Process "https://supabase.com/dashboard/project/$($Matches[1])/sql/new"
  Write-Host "SQL Editor ouvert — Ctrl+V puis Run (SQL deja dans le presse-papier)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Puis : npm run dev  +  npx expo start --lan"
