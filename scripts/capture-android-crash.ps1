# Capture les logs de crash Loopi (com.toyswap.app) via adb.
# Usage: .\scripts\capture-android-crash.ps1

$Package = "com.toyswap.app"
$OutDir = Join-Path $PSScriptRoot "..\apps\mobile\build\logs"
$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$LogFile = Join-Path $OutDir "loopi-crash-$Timestamp.log"

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

Write-Host "`n=== Loopi — capture logs Android ===`n"

$devices = adb devices | Select-String "device$"
if (-not $devices) {
    Write-Host "Aucun appareil adb detecte." -ForegroundColor Red
    Write-Host @"

Sur le telephone (Huawei) :
  1. Parametres → A propos → toucher 7x « Numero de build »
  2. Parametres → Systeme → Options pour les developpeurs
  3. Activer « Depannage USB » (debogage USB)
  4. Cable USB : mode « Transfert de fichiers » (pas charge seule)
  5. Accepter « Autoriser le debogage USB » sur le telephone
  6. Relancer ce script

"@ 
    exit 1
}

Write-Host "Appareil detecte. Effacement du buffer logcat..."
adb logcat -c | Out-Null

Write-Host "Lancement de Loopi ($Package)..."
adb shell monkey -p $Package -c android.intent.category.LAUNCHER 1 2>&1 | Out-Null
Start-Sleep -Seconds 3

Write-Host "Enregistrement des logs (15 s)..."
adb logcat -d -v time `
    AndroidRuntime:E `
    ReactNativeJS:E `
    ReactNative:E `
    ExpoModulesCore:E `
    *:S `
    | Out-File -FilePath $LogFile -Encoding utf8

# Fallback : tout ce qui mentionne l'app
$Fallback = Join-Path $OutDir "loopi-full-$Timestamp.log"
adb logcat -d -v time | Select-String -Pattern "toyswap|loopi|ReactNative|AndroidRuntime|FATAL" | Out-File -FilePath $Fallback -Encoding utf8

Write-Host "`nLogs enregistres :"
Write-Host "  $LogFile"
Write-Host "  $Fallback"
Write-Host "`nOuvrez loopi-crash-*.log et cherchez FATAL EXCEPTION ou ReactNativeJS.`n"
