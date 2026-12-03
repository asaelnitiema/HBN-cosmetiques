/**
 * Contrôleur des Rapports, États Décisionnels & Statistiques
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function getDashboardStats(req, res) {
  const aujourdhui = new Date().toISOString().slice(0, 10);

  // 1. Ventes du jour
  const statsVentesJour = db.prepare(`
    SELECT 
      COUNT(*) as nb_ventes,
      COALESCE(SUM(montant_total), 0) as total_ventes,
      COALESCE(SUM(CASE WHEN type_vente = 'COMPTANT' THEN montant_total ELSE 0 END), 0) as total_comptant,
      COALESCE(SUM(CASE WHEN type_vente = 'CREDIT' THEN montant_total ELSE 0 END), 0) as total_credit
    FROM ventes
    WHERE date(date_vente) = date(?) AND statut = 'VALIDEE';
  `).get(aujourdhui);

  // 2. Nombre d'alertes de stock
  const nbAlertes = db.prepare(`
    SELECT COUNT(*) as count 
    FROM produits 
    WHERE actif = 1 AND quantite_stock <= seuil_alerte;
  `).get().count;

  // 3. Valorisation globale du stock
  const valoStock = db.prepare(`
    SELECT 
      COALESCE(SUM(quantite_stock), 0) as total_unites,
      COALESCE(SUM(quantite_stock * prix_vente), 0) as valeur_vente,
      COALESCE(SUM(quantite_stock * prix_achat), 0) as valeur_achat
    FROM produits
    WHERE actif = 1;
  `).get();

  // 4. Nombre total de produits et clients
  const totalProduits = db.prepare('SELECT COUNT(*) as count FROM produits WHERE actif = 1;').get().count;
  const totalClients = db.prepare('SELECT COUNT(*) as count FROM clients;').get().count;
  const totalCreditsClients = db.prepare('SELECT COALESCE(SUM(solde_credit), 0) as total FROM clients;').get().total;

  // 5. Top 5 des produits les plus vendus
  const topProduits = db.prepare(`
    SELECT p.nom, SUM(lv.quantite) as quantite_vendue, SUM(lv.prix_total) as chiffre_affaires
    FROM lignes_vente lv
    JOIN produits p ON lv.produit_id = p.id
    JOIN ventes v ON lv.vente_id = v.id
    WHERE v.statut = 'VALIDEE'
    GROUP BY p.id
    ORDER BY quantite_vendue DESC
    LIMIT 5;
  `).all();

  // 6. Historique des 7 derniers jours
  const historique7Jours = db.prepare(`
    SELECT 
      date(date_vente) as jour,
      COUNT(id) as nb_ventes,
      COALESCE(SUM(montant_total), 0) as total
    FROM ventes
    WHERE date(date_vente) >= date('now', '-7 days') AND statut = 'VALIDEE'
    GROUP BY date(date_vente)
    ORDER BY jour ASC;
  `).all();

  // 7. Dernières ventes du jour
  const dernieresVentes = db.prepare(`
    SELECT v.id, v.numero_vente, v.date_vente, v.type_vente, v.montant_total,
           u.nom as vendeur_nom, c.nom as client_nom
    FROM ventes v
    LEFT JOIN utilisateurs u ON v.utilisateur_id = u.id
    LEFT JOIN clients c ON v.client_id = c.id
    WHERE date(v.date_vente) = date(?) AND v.statut = 'VALIDEE'
    ORDER BY v.date_vente DESC
    LIMIT 8;
  `).all(aujourdhui);

  // 8. Produits en rupture ou alerte de stock
  const produitsEnAlerte = db.prepare(`
    SELECT id, nom, code_barre, quantite_stock, seuil_alerte, prix_vente
    FROM produits
    WHERE actif = 1 AND quantite_stock <= seuil_alerte
    ORDER BY quantite_stock ASC
    LIMIT 6;
  `).all();

  return sendJson(res, 200, {
    success: true,
    stats: {
      ventesAujourdhui: statsVentesJour,
      alertesStock: nbAlertes,
      valorisationStock: valoStock,
      totalProduits,
      totalClients,
      totalCreditsClients,
      topProduits,
      historique7Jours,
      dernieresVentes,
      produitsEnAlerte
    }
  });
}

module.exports = {
  getDashboardStats
};

