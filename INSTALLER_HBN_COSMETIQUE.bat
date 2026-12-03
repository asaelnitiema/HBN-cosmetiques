@echo off
setlocal
cd /d "%~dp0"
title Installation - HBN Cosmetique

echo ============================================================
echo         INSTALLATION DE HBN COSMETIQUE
echo ============================================================
echo.
echo Veuillez patienter pendant l'installation...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$source = (Get-Location).Path; " ^
    "$localApp = [Environment]::GetFolderPath('LocalApplicationData'); " ^
    "$targetDir = Join-Path $localApp 'HBN_Cosmetique'; " ^
    "Write-Host 'Copie des fichiers vers : ' $targetDir -ForegroundColor Yellow; " ^
    "if (Test-Path $targetDir) { " ^
    "    Get-Process -Name 'node' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ('*' + $targetDir + '*') } | Stop-Process -Force -ErrorAction SilentlyContinue; " ^
    "} " ^
    "New-Item -ItemType Directory -Path $targetDir -Force | Out-Null; " ^
    "Copy-Item (Join-Path $source 'backend') -Destination $targetDir -Recurse -Force; " ^
    "Copy-Item (Join-Path $source 'frontend') -Destination $targetDir -Recurse -Force; " ^
    "Copy-Item (Join-Path $source 'runtime') -Destination $targetDir -Recurse -Force; " ^
    "Copy-Item (Join-Path $source 'LANCER_APPLICATION.bat') -Destination $targetDir -Force; " ^
    "Copy-Item (Join-Path $source 'LANCER_APPLICATION.vbs') -Destination $targetDir -Force; " ^
    "Copy-Item (Join-Path $source 'ARRETER_APPLICATION.bat') -Destination $targetDir -Force; " ^
    "Copy-Item (Join-Path $source 'CREER_RACCOURCI_BUREAU.bat') -Destination $targetDir -Force; " ^
    "$ws = New-Object -ComObject WScript.Shell; " ^
    "$desktop = [Environment]::GetFolderPath('Desktop'); " ^
    "$scDesktop = $ws.CreateShortcut((Join-Path $desktop 'HBN Cosmetique.lnk')); " ^
    "$vbs = Join-Path $targetDir 'LANCER_APPLICATION.vbs'; " ^
    "$ico = Join-Path $targetDir 'frontend\assets\app.ico'; " ^
    "$scDesktop.TargetPath = 'wscript.exe'; " ^
    "$scDesktop.Arguments = '\"' + $vbs + '\"'; " ^
    "$scDesktop.WorkingDirectory = $targetDir; " ^
    "if (Test-Path $ico) { $scDesktop.IconLocation = $ico }; " ^
    "$scDesktop.Description = 'HBN Cosmetique - Gestion Commerciale, Stocks et Caisse'; " ^
    "$scDesktop.Save(); " ^
    "$programs = [Environment]::GetFolderPath('Programs'); " ^
    "$scMenu = $ws.CreateShortcut((Join-Path $programs 'HBN Cosmetique.lnk')); " ^
    "$scMenu.TargetPath = 'wscript.exe'; " ^
    "$scMenu.Arguments = '\"' + $vbs + '\"'; " ^
    "$scMenu.WorkingDirectory = $targetDir; " ^
    "if (Test-Path $ico) { $scMenu.IconLocation = $ico }; " ^
    "$scMenu.Description = 'HBN Cosmetique'; " ^
    "$scMenu.Save(); " ^
    "Write-Host ''; " ^
    "Write-Host '============================================================' -ForegroundColor Green; " ^
    "Write-Host '   [SUCCES] Installation terminee avec succes !' -ForegroundColor Green; " ^
    "Write-Host '   Le raccourci HBN Cosmetique est place sur le Bureau.' -ForegroundColor Green; " ^
    "Write-Host '============================================================' -ForegroundColor Green;"

echo.
echo Voulez-vous lancer HBN Cosmetique maintenant ? (O/N)
set /p CHOIX="Votre choix : "
if /i "%CHOIX%"=="O" (
    start "" wscript.exe "%LOCALAPPDATA%\HBN_Cosmetique\LANCER_APPLICATION.vbs"
)

echo.
pause

