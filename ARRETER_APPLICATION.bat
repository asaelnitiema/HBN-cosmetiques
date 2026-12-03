@echo off
cd /d "%~dp0"
title HBN Cosmetique - Arret du serveur

echo Arret du serveur HBN Cosmetique...
taskkill /f /im node.exe >nul 2>&1

echo.
echo Le serveur a ete arrete.
timeout /t 2 >nul
exit

