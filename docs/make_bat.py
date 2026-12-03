import os

bat_path = os.path.join(os.path.dirname(__file__), '..', 'LANCER_APPLICATION.bat')

lines = [
    '@echo off',
    'cd /d "%~dp0"',
    'title HBN Cosmetique - Gestion Commerciale',
    '',
    'echo ============================================================',
    'echo    HBN COSMETIQUE - GESTION COMMERCIALE ET STOCK',
    'echo ============================================================',
    'echo.',
    'echo Demarrage du serveur local en cours...',
    'echo.',
    '',
    'where node >nul 2>nul',
    'if %errorlevel% neq 0 (',
    '    echo [ERREUR] Node.js nest pas installe.',
    '    echo Rendez-vous sur https://nodejs.org/',
    '    pause',
    '    exit /b 1',
    ')',
    '',
    'echo Ouverture automatique du navigateur...',
    'start "" http://localhost:3000',
    'echo.',
    'echo Serveur demarre. Ne fermez pas cette fenetre noire.',
    'echo Appuyez sur Ctrl+C pour arreter le serveur.',
    'echo.',
    'node backend/server.js',
    'pause',
]

content = '\r\n'.join(lines) + '\r\n'
with open(bat_path, 'wb') as f:
    f.write(content.encode('cp1252'))

print('LANCER_APPLICATION.bat ecrit correctement (CRLF, cp1252).')
print('Chemin :', os.path.abspath(bat_path))

