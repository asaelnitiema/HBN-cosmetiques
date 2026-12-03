/**
 * Routeur API REST
 * Système HBN Cosmétique
 *
 * Contrôle d'accès par rôle :
 *  - Routes VENDEUR : ventes (POST), produits (GET), clients (GET), categories (GET)
 *  - Routes ADMIN   : tout le reste (achats, arrêt caisse, gestion produits, utilisateurs...)
 *  - Le header X-User-Role doit être envoyé par le frontend après connexion.
 */

const url = require('node:url');
const authController = require('../controllers/authController');
const produitController = require('../controllers/produitController');
const venteController = require('../controllers/venteController');
const achatController = require('../controllers/achatController');
const caisseController = require('../controllers/caisseController');
const clientController = require('../controllers/clientController');
const fournisseurController = require('../controllers/fournisseurController');
const rapportController = require('../controllers/rapportController');
const { db } = require('../config/database');

/**
 * Vérifie si la requête provient d'un ADMINISTRATEUR.
 * Retourne true si admin, false sinon.
 * Envoie une réponse 403 si non autorisé (sauf si skipResponse=true).
 */
function requireAdmin(req, res) {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Accès refusé : authentification requise.' }));
    return false;
  }
  const user = db.prepare('SELECT role FROM utilisateurs WHERE id = ? AND actif = 1;').get(Number(userId));
  if (!user || user.role !== 'ADMINISTRATEUR') {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, message: 'Accès refusé : réservé aux administrateurs.' }));
    return false;
  }
  return true;
}

function handleApiRequest(req, res) {
  // CORS Headers pour le réseau local
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-User-Id, X-User-Role');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const method = req.method;

  // Récupération du corps de requête (JSON) pour POST et PUT
  let bodyBuffer = '';
  req.on('data', chunk => {
    bodyBuffer += chunk;
  });

  req.on('end', () => {
    let body = {};
    if (bodyBuffer) {
      try {
        body = JSON.parse(bodyBuffer);
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'JSON invalide.' }));
        return;
      }
    }

    try {
      // ── 1. Authentification & Utilisateurs (routes publiques) ──────────
      if (pathname === '/api/auth/login' && method === 'POST') {
        return authController.login(req, res, body);
      }
      if (pathname === '/api/auth/register' && method === 'POST') {
        return authController.register(req, res, body);
      }
      // Liste des utilisateurs : accessible à tous (pour la suggestion login)
      if (pathname === '/api/utilisateurs' && method === 'GET') {
        return authController.getAllUsers(req, res);
      }
      // Créer/modifier un utilisateur : ADMIN seulement
      if (pathname === '/api/utilisateurs' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return authController.createUser(req, res, body);
      }
      if (pathname.startsWith('/api/utilisateurs/') && method === 'PUT') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return authController.updateUser(req, res, body, id);
      }
      // Supprimer un utilisateur : ADMIN seulement
      if (pathname.startsWith('/api/utilisateurs/') && method === 'DELETE') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return authController.deleteUser(req, res, id);
      }

      // ── 2. Produits & Stocks ───────────────────────────────────────────
      // Lecture produits : autorisée (le vendeur en a besoin pour le POS)
      if (pathname === '/api/produits' && method === 'GET') {
        return produitController.getAllProduits(req, res, query);
      }
      if (pathname === '/api/produits/alertes' && method === 'GET') {
        return produitController.getAlertesStock(req, res);
      }
      if (pathname.startsWith('/api/produits/codebarre/') && method === 'GET') {
        const codeBarre = pathname.split('/')[4];
        return produitController.getProduitByCodeBarre(req, res, codeBarre);
      }
      if (pathname.startsWith('/api/produits/') && method === 'GET') {
        const id = pathname.split('/')[3];
        return produitController.getProduitById(req, res, id);
      }
      // Créer / modifier / supprimer produit : ADMIN seulement
      if (pathname === '/api/produits' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return produitController.createProduit(req, res, body);
      }
      if (pathname.startsWith('/api/produits/') && method === 'PUT') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return produitController.updateProduit(req, res, body, id);
      }
      if (pathname.startsWith('/api/produits/') && method === 'DELETE') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return produitController.deleteProduit(req, res, id);
      }

      // ── 3. Catégories ─────────────────────────────────────────────────
      if (pathname === '/api/categories' && method === 'GET') {
        return produitController.getCategories(req, res);
      }
      // Créer catégorie : ADMIN seulement
      if (pathname === '/api/categories' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return produitController.createCategorie(req, res, body);
      }

      // ── 4. Ventes (POS / Caisse) — autorisé vendeur ───────────────────
      if (pathname === '/api/ventes' && method === 'GET') {
        return venteController.getAllVentes(req, res, query);
      }
      if (pathname === '/api/ventes' && method === 'POST') {
        return venteController.creerVente(req, res, body);
      }
      if (pathname.startsWith('/api/ventes/') && pathname.endsWith('/annuler') && method === 'POST') {
        // Annuler une vente : ADMIN seulement
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return venteController.annulerVente(req, res, id);
      }
      if (pathname.startsWith('/api/ventes/') && method === 'GET') {
        const id = pathname.split('/')[3];
        return venteController.getVenteById(req, res, id);
      }

      // ── 5. Caisse & Arrêt des Caisses — ADMIN seulement ──────────────
      if (pathname.startsWith('/api/caisse/session/') && method === 'GET') {
        const userId = pathname.split('/')[4];
        return caisseController.getSessionActive(req, res, userId);
      }
      if (pathname === '/api/caisse/arret' && method === 'GET') {
        if (!requireAdmin(req, res)) return;
        return caisseController.getRapportArretCaisse(req, res, query);
      }
      if (pathname === '/api/caisse/mouvements' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return caisseController.ajouterMouvementCaisse(req, res, body);
      }
      if (pathname === '/api/caisse/cloturer' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return caisseController.cloturerSessionCaisse(req, res, body);
      }

      // ── 6. Achats — ADMIN seulement ───────────────────────────────────
      if (pathname === '/api/achats' && method === 'GET') {
        if (!requireAdmin(req, res)) return;
        return achatController.getAllAchats(req, res);
      }
      if (pathname === '/api/achats' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return achatController.creerAchat(req, res, body);
      }
      if (pathname.startsWith('/api/achats/') && method === 'GET') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return achatController.getAchatById(req, res, id);
      }

      // ── 7. Clients — lecture autorisée, écriture ADMIN ────────────────
      if (pathname === '/api/clients' && method === 'GET') {
        return clientController.getAllClients(req, res);
      }
      if (pathname === '/api/clients' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return clientController.createClient(req, res, body);
      }
      if (pathname.startsWith('/api/clients/') && method === 'PUT') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return clientController.updateClient(req, res, body, id);
      }

      // ── 8. Fournisseurs — ADMIN seulement ─────────────────────────────
      if (pathname === '/api/fournisseurs' && method === 'GET') {
        if (!requireAdmin(req, res)) return;
        return fournisseurController.getAllFournisseurs(req, res);
      }
      if (pathname === '/api/fournisseurs' && method === 'POST') {
        if (!requireAdmin(req, res)) return;
        return fournisseurController.createFournisseur(req, res, body);
      }
      if (pathname.startsWith('/api/fournisseurs/') && method === 'PUT') {
        if (!requireAdmin(req, res)) return;
        const id = pathname.split('/')[3];
        return fournisseurController.updateFournisseur(req, res, body, id);
      }

      // ── 9. Rapports & Tableau de bord ─────────────────────────────────
      if (pathname === '/api/rapports/dashboard' && method === 'GET') {
        return rapportController.getDashboardStats(req, res);
      }

      // Route introuvable
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: `Route introuvable : ${method} ${pathname}` }));

    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Erreur interne serveur : ' + err.message }));
    }
  });
}

module.exports = {
  handleApiRequest
};
