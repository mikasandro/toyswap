$emails = @(
  "mika13daniels@gmail.com",
  "michael.winna13@gmail.com"
)
Set-Clipboard -Value ($emails -join "`n")
Write-Host "Presse-papier pret :"
$emails | ForEach-Object { Write-Host "  $_" }
