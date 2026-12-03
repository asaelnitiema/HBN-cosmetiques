/**
 * Contrôleur des Achats & Réapprovisionnement Fournisseurs
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function genererNumeroAchat() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = db.prepare(`
    SELECT COUNT(*) as count FROM achats 
    WHERE strftime('%Y%m%d', date_achat) = strftime('%Y%m%d', 'now');
  `).get().count;
  return `ACH-${dateStr}-${String(count + 1).padStart(4, '0')}`;
}

/**
 * Enregistrement d'un achat fournisseur avec incrémentation automatique du stock
 */
function creerAchat(req, res, body) {
  const { utilisateur_id, fournisseur_id, lignes = [] } = body;

  if (!utilisateur_id) {
    return sendJson(res, 400, { success: false, message: 'Identifiant utilisateur requis.' });
  }

  if (!Array.isArray(lignes) || lignes.length === 0) {
    return sendJson(res, 400, { success: false, message: 'La commande d\'achat ne contient aucun article.' });
  }

  let totalAchat = 0;
  const articlesPrepares = [];

  for (const item of lignes) {
    const { produit_id, quantite, prix_achat_unitaire } = item;
    const qte = Number(quantite);
    const prix = Number(prix_achat_unitaire);

    if (!produit_id || qte <= 0 || prix < 0) {
      return sendJson(res, 400, { success: false, message: 'Ligne d\'achat invalide.' });
    }

    const prod = db.prepare('SELECT id, nom FROM produits WHERE id = ?;').get(produit_id);
    if (!prod) {
      return sendJson(res, 404, { success: false, message: `Produit introuvable (ID: ${produit_id}).` });
    }

    const sousTotal = qte * prix;
    totalAchat += sousTotal;
    articlesPrepares.push({
      produit_id,
      quantite: qte,
      prix_achat_unitaire: prix,
      prix_total: sousTotal
    });
  }

  const numeroAchat = genererNumeroAchat();

  try {
    db.exec('BEGIN TRANSACTION;');

    const insertAchat = db.prepare(`
      INSERT INTO achats (numero_achat, utilisateur_id, fournisseur_id, montant_total, statut)
      VALUES (?, ?, ?, ?, 'VALIDE');
    `);
    const resultAchat = insertAchat.run(numeroAchat, utilisateur_id, fournisseur_id || null, totalAchat);
    const achatId = Number(resultAchat.lastInsertRowid);

    const insertLigne = db.prepare(`
      INSERT INTO lignes_achat (achat_id, produit_id, quantite, prix_achat_unitaire, prix_total)
      VALUES (?, ?, ?, ?, ?);
    `);

    // Augmentation du stock et mise à jour éventuelle du dernier prix d'achat
    const updateStock = db.prepare(`
      UPDATE produits 
      SET quantite_stock = quantite_stock + ?,
          prix_achat = ?
      WHERE id = ?;
    `);

    for (const art of articlesPrepares) {
      insertLigne.run(achatId, art.produit_id, art.quantite, art.prix_achat_unitaire, art.prix_total);
      updateStock.run(art.quantite, art.prix_achat_unitaire, art.produit_id);
    }

    db.exec('COMMIT;');
    return sendJson(res, 201, {
      success: true,
      message: 'Achat enregistré et stocks réapprovisionnés avec succès.',
      achat: {
        id: achatId,
        numero_achat: numeroAchat,
        montant_total: totalAchat,
        nombre_articles: articlesPrepares.length
      }
    });
  } catch (error) {
    db.exec('ROLLBACK;');
    return sendJson(res, 500, { success: false, message: 'Erreur lors de l\'achat : ' + error.message });
  }
}

/**
 * Liste des achats
 */
function getAllAchats(req, res) {
  const sql = `
    SELECT a.*, u.nom as utilisateur_nom, f.nom as fournisseur_nom
    FROM achats a
    LEFT JOIN utilisateurs u ON a.utilisateur_id = u.id
    LEFT JOIN fournisseurs f ON a.fournisseur_id = f.id
    ORDER BY a.date_achat DESC;
  `;
  const achats = db.prepare(sql).all();
  return sendJson(res, 200, { success: true, count: achats.length, achats });
}

function getAchatById(req, res, id) {
  const achat = db.prepare(`
    SELECT a.*, u.nom as utilisateur_nom, f.nom as fournisseur_nom
    FROM achats a
    LEFT JOIN utilisateurs u ON a.utilisateur_id = u.id
    LEFT JOIN fournisseurs f ON a.fournisseur_id = f.id
    WHERE a.id = ?;
  `).get(id);

  if (!achat) {
    return sendJson(res, 404, { success: false, message: 'Achat introuvable.' });
  }

  const lignes = db.prepare(`
    SELECT la.*, p.nom as produit_nom, p.code_barre
    FROM lignes_achat la
    LEFT JOIN produits p ON la.produit_id = p.id
    WHERE la.achat_id = ?;
  `).all(id);

  return sendJson(res, 200, { success: true, achat, lignes });
}

module.exports = {
  creerAchat,
  getAllAchats,
  getAchatById
};

