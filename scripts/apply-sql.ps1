param(
  [Parameter(Mandatory = $true)]
  [string]$DbPassword
)

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$env:SUPABASE_DB_PASSWORD = $DbPassword
$env:SUPABASE_PROJECT_REF = "dfmhntsehnocdzdjrmew"
$env:SUPABASE_DB_HOST = "aws-0-eu-west-1.pooler.supabase.com"
$env:SUPABASE_DB_PORT = "5432"

Write-Host "Application des migrations TOYSWAP..." -ForegroundColor Cyan
node (Join-Path $Root "scripts\run-migrations.mjs")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "OK - base TOYSWAP prete." -ForegroundColor Green
