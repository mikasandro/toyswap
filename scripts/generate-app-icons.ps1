# Genere les icones TOYSWAP (iOS AppIcon + Android mipmap) depuis icon-1024.png
param(
  [string]$Source = "",
  [string]$MobileRoot = "$PSScriptRoot\..\apps\mobile"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

if (-not $Source) {
  $Source = Join-Path $MobileRoot "assets\icon-1024.png"
}

if (-not (Test-Path $Source)) {
  Write-Error "Source introuvable: $Source"
}

function Save-Resize($srcPath, $destPath, $size) {
  $dir = Split-Path $destPath -Parent
  if ($dir -and -not (Test-Path $dir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
  }
  $src = [System.Drawing.Image]::FromFile($srcPath)
  $out = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.DrawImage($src, 0, 0, $size, $size)
  $out.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $out.Dispose(); $src.Dispose()
}

function Save-AdaptiveForeground($srcPath, $destPath, $size) {
  # Icône plein cadre (dégradé Loopi) : pas de réduction — le masque Android rogne les bords seul.
  Save-Resize $srcPath $destPath $size
}

function Save-SolidBackground($destPath, $size, $color) {
  $dir = Split-Path $destPath -Parent
  if ($dir -and -not (Test-Path $dir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
  }
  $out = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.Clear($color)
  $out.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $out.Dispose()
}

$assets = Join-Path $MobileRoot "assets"
$nativeRoot = Join-Path $MobileRoot "generated-native-icons"
$bgColor = [System.Drawing.Color]::FromArgb(255, 232, 200, 255)

$dest1024 = Join-Path $assets "icon-1024.png"
$androidFg = Join-Path $assets "android-icon-foreground.png"
$androidBg = Join-Path $assets "android-icon-background.png"

if ((Resolve-Path $Source).Path -ne (Resolve-Path $dest1024).Path) {
  Copy-Item $Source $dest1024 -Force
}
Copy-Item $Source (Join-Path $assets "icon.png") -Force
Copy-Item $Source (Join-Path $assets "icon-source-user.png") -Force

Save-Resize $Source (Join-Path $assets "favicon.png") 48
Save-Resize $Source (Join-Path $assets "splash-icon.png") 512
if (-not (Test-Path $androidFg)) {
  Save-AdaptiveForeground $Source $androidFg 1024
}
if (-not (Test-Path $androidBg)) {
  Save-SolidBackground $androidBg 1024 $bgColor
}
Save-Resize $Source (Join-Path $assets "android-icon-monochrome.png") 432

$pwaDir = Join-Path $MobileRoot "public\assets"
Save-Resize $Source (Join-Path $pwaDir "icon.png") 512

$playDir = Join-Path $MobileRoot "play-store"
if (Test-Path $playDir) {
  Save-Resize $Source (Join-Path $playDir "icone-512.png") 512
}

# Android mipmap (legacy + round)
$androidSizes = @{
  "mipmap-mdpi"    = 48
  "mipmap-hdpi"    = 72
  "mipmap-xhdpi"   = 96
  "mipmap-xxhdpi"  = 144
  "mipmap-xxxhdpi" = 192
}

foreach ($folder in $androidSizes.Keys) {
  $px = $androidSizes[$folder]
  $base = Join-Path $nativeRoot "android\app\src\main\res\$folder"
  Save-Resize $Source (Join-Path $base "ic_launcher.png") $px
  Save-Resize $Source (Join-Path $base "ic_launcher_round.png") $px
}

# Android adaptive foreground/background par densite
$adaptiveSizes = @{
  "mipmap-mdpi"    = 108
  "mipmap-hdpi"    = 162
  "mipmap-xhdpi"   = 216
  "mipmap-xxhdpi"  = 324
  "mipmap-xxxhdpi" = 432
}

foreach ($folder in $adaptiveSizes.Keys) {
  $px = $adaptiveSizes[$folder]
  $base = Join-Path $nativeRoot "android\app\src\main\res\$folder"
  Save-AdaptiveForeground $androidFg (Join-Path $base "ic_launcher_foreground.png") $px
  Save-Resize $androidBg (Join-Path $base "ic_launcher_background.png") $px
}

# iOS AppIcon.appiconset
$iosDir = Join-Path $nativeRoot "ios\AppIcon.appiconset"
$iosIcons = @(
  @{ name = "icon-20@2x.png"; size = 40 },
  @{ name = "icon-20@3x.png"; size = 60 },
  @{ name = "icon-29@2x.png"; size = 58 },
  @{ name = "icon-29@3x.png"; size = 87 },
  @{ name = "icon-40@2x.png"; size = 80 },
  @{ name = "icon-40@3x.png"; size = 120 },
  @{ name = "icon-60@2x.png"; size = 120 },
  @{ name = "icon-60@3x.png"; size = 180 },
  @{ name = "icon-1024.png"; size = 1024 }
)

foreach ($item in $iosIcons) {
  Save-Resize $Source (Join-Path $iosDir $item.name) $item.size
}

$contents = @'
{
  "images": [
    { "filename": "icon-20@2x.png", "idiom": "iphone", "scale": "2x", "size": "20x20" },
    { "filename": "icon-20@3x.png", "idiom": "iphone", "scale": "3x", "size": "20x20" },
    { "filename": "icon-29@2x.png", "idiom": "iphone", "scale": "2x", "size": "29x29" },
    { "filename": "icon-29@3x.png", "idiom": "iphone", "scale": "3x", "size": "29x29" },
    { "filename": "icon-40@2x.png", "idiom": "iphone", "scale": "2x", "size": "40x40" },
    { "filename": "icon-40@3x.png", "idiom": "iphone", "scale": "3x", "size": "40x40" },
    { "filename": "icon-60@2x.png", "idiom": "iphone", "scale": "2x", "size": "60x60" },
    { "filename": "icon-60@3x.png", "idiom": "iphone", "scale": "3x", "size": "60x60" },
    { "filename": "icon-1024.png", "idiom": "ios-marketing", "scale": "1x", "size": "1024x1024" }
  ],
  "info": { "author": "xcode", "version": 1 }
}
'@
Set-Content -Path (Join-Path $iosDir "Contents.json") -Value $contents -Encoding UTF8

# Site web Next.js
$siteIcon = Join-Path $MobileRoot "..\..\src\app\icon.png"
$sitePublic = Join-Path $MobileRoot "..\..\public\icon.png"
foreach ($p in @($siteIcon, $sitePublic)) {
  $full = [System.IO.Path]::GetFullPath($p)
  $dir = Split-Path $full -Parent
  if (Test-Path $dir) {
    Save-Resize $Source $full 512
  }
}

Write-Output "Icones generees dans $assets et $nativeRoot"
