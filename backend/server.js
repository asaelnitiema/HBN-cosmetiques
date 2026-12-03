/**
 * Serveur Principal Local - HBN Cosmétique
 * 
 * Héberge à la fois l'API REST et l'interface Web locale (SPA).
 * 100% autonome, sans dépendances externes, haute performance.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { handleApiRequest } = require('./routes/router');
require('./config/database'); // Initialisation automatique de la BD SQLite

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function getLocalIpAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];

  // 1. Délégation des routes d'API
  if (urlPath.startsWith('/api/')) {
    return handleApiRequest(req, res);
  }

  // 2. Distribution des fichiers statiques du Frontend
  let filePath = path.join(FRONTEND_DIR, urlPath === '/' ? 'index.html' : urlPath);

  // Sécurité : éviter les traversées de répertoire
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    res.end('Accès interdit.');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Pour une SPA, si le fichier statique n'existe pas, renvoyer index.html
      filePath = path.join(FRONTEND_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Erreur de lecture du fichier.');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`[HBN] Le serveur est déjà actif sur le port ${PORT}.`);
    process.exit(0);
  } else {
    console.error('[HBN] Erreur serveur:', err);
    process.exit(1);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const localIps = getLocalIpAddresses();
  console.log('===========================================================');
  console.log('       LOGICIEL DE GESTION COMMERCIALE - HBN COSMÉTIQUE     ');
  console.log('===========================================================');
  console.log(` Serveur local démarré avec succès !`);
  console.log(` Accès direct sur ce PC     : http://localhost:${PORT}`);
  if (localIps.length > 0) {
    console.log(` Accès depuis le réseau local : http://${localIps[0]}:${PORT}`);
  }
  console.log('===========================================================');
  console.log(' Appuyez sur Ctrl+C pour arrêter le serveur.');
});

