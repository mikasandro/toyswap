# Déplace node_modules / .expo hors OneDrive via junctions (évite les crash Metro).
# Usage: powershell -ExecutionPolicy Bypass -File scripts/offload-from-onedrive.ps1

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$CacheRoot = Join-Path $env:LOCALAPPDATA "toyswap-dev-cache"

$Links = @(
    @{
        Link = Join-Path $Root "node_modules"
        Target = Join-Path $CacheRoot "root-node_modules"
    },
    @{
        Link = Join-Path $Root "apps\mobile\node_modules"
        Target = Join-Path $CacheRoot "mobile-node_modules"
    },
    @{
        Link = Join-Path $Root "apps\mobile\.expo"
        Target = Join-Path $CacheRoot "mobile-expo"
    },
    @{
        Link = Join-Path $Root ".next"
        Target = Join-Path $CacheRoot "next-build"
    }
)

New-Item -ItemType Directory -Force -Path $CacheRoot | Out-Null

function Ensure-Junction {
    param(
        [string]$Link,
        [string]$Target
    )

    if (Test-Path $Link) {
        $item = Get-Item $Link -Force
        if ($item.LinkType -eq "Junction") {
            Write-Host "OK (deja junction): $Link"
            return
        }
        Write-Host "Deplacement: $Link -> $Target"
        if (Test-Path $Target) {
            Remove-Item $Target -Recurse -Force
        }
        Move-Item $Link $Target
    } else {
        Write-Host "Creation cible vide: $Target"
        New-Item -ItemType Directory -Force -Path $Target | Out-Null
    }

    New-Item -ItemType Junction -Path $Link -Target $Target -Force | Out-Null
    Write-Host "Junction: $Link -> $Target"
}

foreach ($entry in $Links) {
    $parent = Split-Path $entry.Link -Parent
    if (-not (Test-Path $parent)) {
        Write-Host "Ignore (dossier parent absent): $($entry.Link)"
        continue
    }
    Ensure-Junction -Link $entry.Link -Target $entry.Target
}

Write-Host ""
Write-Host "Termine. Cache local: $CacheRoot"
Write-Host "Relancez Expo: cd apps/mobile; npx expo start --lan --port 8081"
