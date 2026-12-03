/**
 * Contrôleur de Gestion des Produits & Stocks Cosmétiques
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * Récupère tous les produits avec filtres optionnels
 */
function getAllProduits(req, res, query = {}) {
  let sql = `
    SELECT p.*, c.libelle as categorie_nom, f.nom as fournisseur_nom
    FROM produits p
    LEFT JOIN categories c ON p.categorie_id = c.id
    LEFT JOIN fournisseurs f ON p.fournisseur_id = f.id
    WHERE p.actif = 1
  `;
  const params = [];

  if (query.search) {
    sql += ` AND (p.nom LIKE ? OR p.code_barre LIKE ? OR p.numero_lot LIKE ?)`;
    const searchParam = `%${query.search}%`;
    params.push(searchParam, searchParam, searchParam);
  }

  if (query.categorie_id) {
    sql += ` AND p.categorie_id = ?`;
    params.push(query.categorie_id);
  }

  if (query.alerte === 'true') {
    sql += ` AND p.quantite_stock <= p.seuil_alerte`;
  }

  sql += ` ORDER BY p.nom ASC;`;

  const stmt = db.prepare(sql);
  const produits = stmt.all(...params);

  return sendJson(res, 200, { success: true, count: produits.length, produits });
}

/**
 * Récupère un produit par son ID
 */
function getProduitById(req, res, id) {
  const stmt = db.prepare(`
    SELECT p.*, c.libelle as categorie_nom, f.nom as fournisseur_nom
    FROM produits p
    LEFT JOIN categories c ON p.categorie_id = c.id
    LEFT JOIN fournisseurs f ON p.fournisseur_id = f.id
    WHERE p.id = ?;
  `);
  const produit = stmt.get(id);

  if (!produit) {
    return sendJson(res, 404, { success: false, message: 'Produit introuvable.' });
  }

  return sendJson(res, 200, { success: true, produit });
}

/**
 * Recherche directe par code-barres (Pour la douchette de caisse POS)
 */
function getProduitByCodeBarre(req, res, codeBarre) {
  const stmt = db.prepare(`
    SELECT p.*, c.libelle as categorie_nom
    FROM produits p
    LEFT JOIN categories c ON p.categorie_id = c.id
    WHERE p.code_barre = ? AND p.actif = 1;
  `);
  const produit = stmt.get(codeBarre);

  if (!produit) {
    return sendJson(res, 404, { success: false, message: 'Aucun produit associé à ce code-barres.' });
  }

  return sendJson(res, 200, { success: true, produit });
}

/**
 * Création d'un nouveau produit cosmétique
 */
function createProduit(req, res, body) {
  const {
    code_barre,
    nom,
    categorie_id,
    fournisseur_id,
    prix_achat = 0,
    prix_vente,
    quantite_stock = 0,
    seuil_alerte = 5,
    numero_lot = '',
    date_peremption = null
  } = body;

  if (!nom || prix_vente === undefined) {
    return sendJson(res, 400, { success: false, message: 'Le nom et le prix de vente sont obligatoires.' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO produits (
        code_barre, nom, categorie_id, fournisseur_id,
        prix_achat, prix_vente, quantite_stock, seuil_alerte,
        numero_lot, date_peremption, actif
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1);
    `);

    const result = stmt.run(
      code_barre ? code_barre.trim() : null,
      nom.trim(),
      categorie_id || null,
      fournisseur_id || null,
      Number(prix_achat) || 0,
      Number(prix_vente),
      Number(quantite_stock) || 0,
      Number(seuil_alerte) || 5,
      numero_lot ? numero_lot.trim() : null,
      date_peremption || null
    );

    return sendJson(res, 201, {
      success: true,
      message: 'Produit ajouté avec succès.',
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    return sendJson(res, 400, {
      success: false,
      message: 'Erreur lors de la création (le code-barres existe peut-être déjà).'
    });
  }
}

/**
 * Mise à jour d'un produit
 */
function updateProduit(req, res, body, id) {
  const current = db.prepare('SELECT * FROM produits WHERE id = ?;').get(id);
  if (!current) {
    return sendJson(res, 404, { success: false, message: 'Produit introuvable.' });
  }

  try {
    const stmt = db.prepare(`
      UPDATE produits SET
        code_barre = ?,
        nom = ?,
        categorie_id = ?,
        fournisseur_id = ?,
        prix_achat = ?,
        prix_vente = ?,
        quantite_stock = ?,
        seuil_alerte = ?,
        numero_lot = ?,
        date_peremption = ?
      WHERE id = ?;
    `);

    stmt.run(
      body.code_barre !== undefined ? body.code_barre : current.code_barre,
      body.nom ? body.nom.trim() : current.nom,
      body.categorie_id !== undefined ? body.categorie_id : current.categorie_id,
      body.fournisseur_id !== undefined ? body.fournisseur_id : current.fournisseur_id,
      body.prix_achat !== undefined ? Number(body.prix_achat) : current.prix_achat,
      body.prix_vente !== undefined ? Number(body.prix_vente) : current.prix_vente,
      body.quantite_stock !== undefined ? Number(body.quantite_stock) : current.quantite_stock,
      body.seuil_alerte !== undefined ? Number(body.seuil_alerte) : current.seuil_alerte,
      body.numero_lot !== undefined ? body.numero_lot : current.numero_lot,
      body.date_peremption !== undefined ? body.date_peremption : current.date_peremption,
      id
    );

    return sendJson(res, 200, { success: true, message: 'Produit mis à jour avec succès.' });
  } catch (error) {
    return sendJson(res, 400, { success: false, message: 'Erreur lors de la mise à jour.' });
  }
}

/**
 * Suppression douce d'un produit (actif = 0)
 */
function deleteProduit(req, res, id) {
  const stmt = db.prepare('UPDATE produits SET actif = 0 WHERE id = ?;');
  const result = stmt.run(id);

  if (result.changes === 0) {
    return sendJson(res, 404, { success: false, message: 'Produit introuvable.' });
  }

  return sendJson(res, 200, { success: true, message: 'Produit retiré du catalogue.' });
}

/**
 * Liste des alertes de stock (ruptures ou stocks faibles)
 */
function getAlertesStock(req, res) {
  const stmt = db.prepare(`
    SELECT p.id, p.code_barre, p.nom, p.quantite_stock, p.seuil_alerte, p.prix_vente, c.libelle as categorie_nom
    FROM produits p
    LEFT JOIN categories c ON p.categorie_id = c.id
    WHERE p.actif = 1 AND p.quantite_stock <= p.seuil_alerte
    ORDER BY p.quantite_stock ASC;
  `);
  const alertes = stmt.all();

  return sendJson(res, 200, { success: true, count: alertes.length, alertes });
}

/**
 * Gestion des Catégories
 */
function getCategories(req, res) {
  const stmt = db.prepare(`
    SELECT c.*, COUNT(p.id) as nombre_produits
    FROM categories c
    LEFT JOIN produits p ON p.categorie_id = c.id AND p.actif = 1
    GROUP BY c.id
    ORDER BY c.libelle ASC;
  `);
  const categories = stmt.all();
  return sendJson(res, 200, { success: true, categories });
}

function createCategorie(req, res, body) {
  const { libelle, description = '' } = body;
  if (!libelle) {
    return sendJson(res, 400, { success: false, message: 'Le libellé de la catégorie est obligatoire.' });
  }

  try {
    const stmt = db.prepare('INSERT INTO categories (libelle, description) VALUES (?, ?);');
    const result = stmt.run(libelle.trim(), description.trim());
    return sendJson(res, 201, { success: true, message: 'Catégorie créée.', id: Number(result.lastInsertRowid) });
  } catch (error) {
    return sendJson(res, 400, { success: false, message: 'Cette catégorie existe déjà.' });
  }
}

module.exports = {
  getAllProduits,
  getProduitById,
  getProduitByCodeBarre,
  createProduit,
  updateProduit,
  deleteProduit,
  getAlertesStock,
  getCategories,
  createCategorie
};

