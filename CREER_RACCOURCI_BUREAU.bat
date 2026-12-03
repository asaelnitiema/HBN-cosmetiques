@echo off
setlocal
cd /d "%~dp0"
title HBN Cosmetique - Raccourci Bureau

echo Creation du raccourci officiel HBN Cosmetique sur le Bureau...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$ws = New-Object -ComObject WScript.Shell; " ^
    "$d = [Environment]::GetFolderPath('Desktop'); " ^
    "$s = $ws.CreateShortcut((Join-Path $d 'HBN Cosmetique.lnk')); " ^
    "$vbs = (Resolve-Path 'LANCER_APPLICATION.vbs').Path; " ^
    "$ico = (Resolve-Path 'frontend\assets\app.ico').Path; " ^
    "$s.TargetPath = 'wscript.exe'; " ^
    "$s.Arguments = '\"' + $vbs + '\"'; " ^
    "$s.WorkingDirectory = (Get-Location).Path; " ^
    "if (Test-Path $ico) { $s.IconLocation = $ico }; " ^
    "$s.Description = 'HBN Cosmetique - Gestion Commerciale, Stocks et Caisse'; " ^
    "$s.Save(); " ^
    "Write-Host '[SUCCES] Le raccourci HBN Cosmetique a ete ajoute sur votre Bureau avec succes !' -ForegroundColor Green"

echo.
echo Vous pouvez desormais lancer le logiciel directement
echo depuis l'icone sur votre Bureau (sans fenetre noire de terminal).
echo.
pause
