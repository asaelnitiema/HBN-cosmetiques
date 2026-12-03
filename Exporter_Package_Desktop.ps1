# Script d'exportation de l'application HBN Cosmetique en archive ZIP portable
$ErrorActionPreference = "Stop"

$source = (Get-Location).Path
$destZip = Join-Path $source "HBN_Cosmetique_Application_Desktop.zip"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "   HBN COSMETIQUE - EXPORTATION DU DOSSIER PORTABLE" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Preparation du dossier portable..." -ForegroundColor Yellow

$tempDir = Join-Path $source "temp_export_build"
if (Test-Path $tempDir) { Remove-Item $tempDir -Recurse -Force }
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
$appDir = Join-Path $tempDir "HBN Cosmetique"
New-Item -ItemType Directory -Path $appDir -Force | Out-Null

# Copier les fichiers essentiels
Copy-Item (Join-Path $source "LANCER_APPLICATION.bat") -Destination $appDir -Force
Copy-Item (Join-Path $source "LANCER_APPLICATION.vbs") -Destination $appDir -Force
Copy-Item (Join-Path $source "ARRETER_APPLICATION.bat") -Destination $appDir -Force
Copy-Item (Join-Path $source "CREER_RACCOURCI_BUREAU.bat") -Destination $appDir -Force
Copy-Item (Join-Path $source "LISEZMOI_INSTALLATION_AUTRE_PC.txt") -Destination $appDir -Force
Copy-Item (Join-Path $source "backend") -Destination $appDir -Recurse -Force
Copy-Item (Join-Path $source "frontend") -Destination $appDir -Recurse -Force
Copy-Item (Join-Path $source "runtime") -Destination $appDir -Recurse -Force

# Supprimer l'ancienne archive si existante
if (Test-Path $destZip) {
    Remove-Item $destZip -Force
}

Write-Host "Compression dans l'archive ZIP : $destZip ..." -ForegroundColor Yellow
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($appDir, $destZip)

# Nettoyer le dossier temporaire
Remove-Item $tempDir -Recurse -Force

if (Test-Path $destZip) {
    $sizeMB = [math]::Round((Get-Item $destZip).Length / 1MB, 2)
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Green
    Write-Host "   [SUCCES] Archive portable prete !" -ForegroundColor Green
    Write-Host "   Fichier : $destZip" -ForegroundColor Green
    Write-Host "   Taille  : $sizeMB Mo" -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Green
} else {
    Write-Host "[ERREUR] Echec de la creation du fichier ZIP." -ForegroundColor Red
}
