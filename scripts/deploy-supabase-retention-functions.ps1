param(
  [string]$ProjectRef = "dfmhntsehnocdzdjrmew"
)

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$EnvFile = Join-Path $Root ".env.local"

if (Test-Path $EnvFile) {
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*([^#=]+?)=(.*)$') {
      Set-Item -Path "env:$($matches[1].Trim())" -Value $matches[2].Trim().Trim('"')
    }
  }
}

if (-not $env:SUPABASE_ACCESS_TOKEN) {
  Write-Host "SUPABASE_ACCESS_TOKEN manquant." -ForegroundColor Red
  Write-Host "1. https://supabase.com/dashboard/account/tokens" -ForegroundColor Yellow
  Write-Host "2. Creer un token, ajouter dans .env.local :" -ForegroundColor Yellow
  Write-Host '   SUPABASE_ACCESS_TOKEN=sbp_...' -ForegroundColor Yellow
  Write-Host "3. Relancer: npm run supabase:deploy-retention" -ForegroundColor Yellow
  exit 1
}

Write-Host "Auth Supabase CLI..." -ForegroundColor Cyan
npx supabase login --token $env:SUPABASE_ACCESS_TOKEN --yes
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Deploy apply-retention-offer..." -ForegroundColor Cyan
npx supabase functions deploy apply-retention-offer --project-ref $ProjectRef --use-api --yes
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Deploy cancel-subscription..." -ForegroundColor Cyan
npx supabase functions deploy cancel-subscription --project-ref $ProjectRef --use-api --yes
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "OK - Edge Functions rétention déployées." -ForegroundColor Green
