/**
 * Contrôleur des Ventes & Encaissement Caisse POS
 * Système HBN Cosmétique
 * 
 * Implémente rigoureusement le Diagramme de Séquence :
 * - Vérification de stock pour chaque article
 * - Transaction atomique ACID (Enregistrement vente + lignes + mise à jour des stocks)
 * - Rapprochement monnaie & impression ticket
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * Génère un numéro de vente unique chronologique (ex: VNT-20261101-0001)
 */
function genererNumeroVente() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = db.prepare(`
    SELECT COUNT(*) as count FROM ventes 
    WHERE strftime('%Y%m%d', date_vente) = strftime('%Y%m%d', 'now');
  `).get().count;

  const sequence = String(count + 1).padStart(4, '0');
  return `VNT-${dateStr}-${sequence}`;
}

/**
 * Enregistrement d'une nouvelle vente (Transaction Atomique ACID)
 */
function creerVente(req, res, body) {
  const {
    utilisateur_id,
    client_id,
    session_caisse_id,
    type_vente = 'COMPTANT', // 'COMPTANT' ou 'CREDIT'
    montant_remis = 0,
    lignes = [] // [{ produit_id, quantite, remise }]
  } = body;

  if (!utilisateur_id) {
    return sendJson(res, 400, { success: false, message: 'Identifiant du vendeur/utilisateur requis.' });
  }

  if (!Array.isArray(lignes) || lignes.length === 0) {
    return sendJson(res, 400, { success: false, message: 'Le panier de vente est vide.' });
  }

  // 1. Phase de vérification préalable des stocks (Diagramme de séquence: [quantité demandée <= quantiteStock])
  const articlesPrepares = [];
  let totalCalcule = 0;

  for (const item of lignes) {
    const { produit_id, quantite, remise = 0 } = item;
    const qte = Number(quantite);

    if (!produit_id || qte <= 0) {
      return sendJson(res, 400, { success: false, message: 'Ligne de vente invalide.' });
    }

    const produit = db.prepare('SELECT id, nom, prix_vente, quantite_stock, code_barre FROM produits WHERE id = ? AND actif = 1;').get(produit_id);
    if (!produit) {
      return sendJson(res, 404, { success: false, message: `Produit introuvable (ID: ${produit_id}).` });
    }

    // Vérification de stock (Diagramme de séquence: alt [stock insuffisant])
    if (qte > produit.quantite_stock) {
      return sendJson(res, 400, {
        success: false,
        message: `Stock insuffisant pour "${produit.nom}". Demandé: ${qte}, Disponible: ${produit.quantite_stock}.`,
        produit_id: produit.id,
        stock_disponible: produit.quantite_stock
      });
    }

    const prixUnitaire = Number(produit.prix_vente);
    const remiseLigne = Number(remise) || 0;
    const prixLigne = Math.max(0, (prixUnitaire * qte) - remiseLigne);

    totalCalcule += prixLigne;
    articlesPrepares.push({
      produit_id: produit.id,
      nom: produit.nom,
      code_barre: produit.code_barre,
      quantite: qte,
      prix_unitaire: prixUnitaire,
      remise: remiseLigne,
      prix_total: prixLigne
    });
  }

  // Calcul du rendu de monnaie si paiement au comptant
  const remis = Number(montant_remis) || 0;
  let monnaieRendue = 0;
  if (type_vente === 'COMPTANT') {
    if (remis > 0 && remis < totalCalcule) {
      return sendJson(res, 400, {
        success: false,
        message: `Montant remis insuffisant (${remis} F < ${totalCalcule} F).`
      });
    }
    monnaieRendue = remis > 0 ? (remis - totalCalcule) : 0;
  }

  const numeroVente = genererNumeroVente();

  // 2. Transaction Atomique ACID (Diagramme de séquence: "les écritures se font dans une seule transaction")
  try {
    db.exec('BEGIN TRANSACTION;');

    // Insertion de l'en-tête de vente
    const insertVenteStmt = db.prepare(`
      INSERT INTO ventes (
        numero_vente, utilisateur_id, client_id, session_caisse_id,
        type_vente, montant_total, montant_remis, monnaie_rendue, statut
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'VALIDEE');
    `);

    const resultVente = insertVenteStmt.run(
      numeroVente,
      utilisateur_id,
      client_id || null,
      session_caisse_id || null,
      type_vente,
      totalCalcule,
      remis,
      monnaieRendue
    );

    const venteId = Number(resultVente.lastInsertRowid);

    // Insertion des lignes et décrémentation des stocks
    const insertLigneStmt = db.prepare(`
      INSERT INTO lignes_vente (
        vente_id, produit_id, quantite, prix_unitaire, remise, prix_total
      ) VALUES (?, ?, ?, ?, ?, ?);
    `);

    const updateStockStmt = db.prepare(`
      UPDATE produits 
      SET quantite_stock = quantite_stock - ?
      WHERE id = ?;
    `);

    for (const art of articlesPrepares) {
      insertLigneStmt.run(
        venteId,
        art.produit_id,
        art.quantite,
        art.prix_unitaire,
        art.remise,
        art.prix_total
      );

      updateStockStmt.run(art.quantite, art.produit_id);
    }

    // Si vente à crédit, mise à jour de la dette du client
    if (type_vente === 'CREDIT' && client_id) {
      db.prepare(`
        UPDATE clients 
        SET solde_credit = solde_credit + ?
        WHERE id = ?;
      `).run(totalCalcule, client_id);
    }

    db.exec('COMMIT;');

    return sendJson(res, 201, {
      success: true,
      message: 'Vente validée et stock ajusté avec succès.',
      vente: {
        id: venteId,
        numero_vente: numeroVente,
        date_vente: new Date().toISOString(),
        type_vente,
        montant_total: totalCalcule,
        montant_remis: remis,
        monnaie_rendue: monnaieRendue,
        articles: articlesPrepares
      }
    });

  } catch (error) {
    db.exec('ROLLBACK;');
    return sendJson(res, 500, {
      success: false,
      message: 'Erreur lors de l\'enregistrement de la vente : ' + error.message
    });
  }
}

/**
 * Consultation de l'historique des ventes avec filtres
 */
function getAllVentes(req, res, query = {}) {
  let sql = `
    SELECT v.*, u.nom as vendeur_nom, c.nom as client_nom
    FROM ventes v
    LEFT JOIN utilisateurs u ON v.utilisateur_id = u.id
    LEFT JOIN clients c ON v.client_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (query.date_debut) {
    sql += ` AND date(v.date_vente) >= date(?)`;
    params.push(query.date_debut);
  }

  if (query.date_fin) {
    sql += ` AND date(v.date_vente) <= date(?)`;
    params.push(query.date_fin);
  }

  if (query.vendeur_id) {
    sql += ` AND v.utilisateur_id = ?`;
    params.push(query.vendeur_id);
  }

  if (query.type_vente) {
    sql += ` AND v.type_vente = ?`;
    params.push(query.type_vente);
  }

  sql += ` ORDER BY v.date_vente DESC;`;

  const ventes = db.prepare(sql).all(...params);
  return sendJson(res, 200, { success: true, count: ventes.length, ventes });
}

/**
 * Détail complet d'une vente avec ses lignes (Pour ticket ou réimpression)
 */
function getVenteById(req, res, id) {
  const vente = db.prepare(`
    SELECT v.*, u.nom as vendeur_nom, c.nom as client_nom, c.telephone as client_telephone
    FROM ventes v
    LEFT JOIN utilisateurs u ON v.utilisateur_id = u.id
    LEFT JOIN clients c ON v.client_id = c.id
    WHERE v.id = ?;
  `).get(id);

  if (!vente) {
    return sendJson(res, 404, { success: false, message: 'Vente introuvable.' });
  }

  const lignes = db.prepare(`
    SELECT lv.*, p.nom as produit_nom, p.code_barre
    FROM lignes_vente lv
    LEFT JOIN produits p ON lv.produit_id = p.id
    WHERE lv.vente_id = ?;
  `).all(id);

  return sendJson(res, 200, { success: true, vente, lignes });
}

/**
 * Annulation d'une vente (Restauration automatique des stocks)
 */
function annulerVente(req, res, id) {
  const vente = db.prepare('SELECT * FROM ventes WHERE id = ?;').get(id);
  if (!vente) {
    return sendJson(res, 404, { success: false, message: 'Vente introuvable.' });
  }

  if (vente.statut === 'ANNULEE') {
    return sendJson(res, 400, { success: false, message: 'Cette vente est déjà annulée.' });
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    // 1. Marquer la vente comme annulée
    db.prepare("UPDATE ventes SET statut = 'ANNULEE' WHERE id = ?;").run(id);

    // 2. Remettre les quantités en stock
    const lignes = db.prepare('SELECT produit_id, quantite FROM lignes_vente WHERE vente_id = ?;').all(id);
    const restockStmt = db.prepare('UPDATE produits SET quantite_stock = quantite_stock + ? WHERE id = ?;');
    for (const ligne of lignes) {
      restockStmt.run(ligne.quantite, ligne.produit_id);
    }

    // 3. Si vente à crédit, déduire la dette du client
    if (vente.type_vente === 'CREDIT' && vente.client_id) {
      db.prepare('UPDATE clients SET solde_credit = MAX(0, solde_credit - ?) WHERE id = ?;')
        .run(vente.montant_total, vente.client_id);
    }

    db.exec('COMMIT;');
    return sendJson(res, 200, { success: true, message: 'Vente annulée et stock réintégré.' });
  } catch (error) {
    db.exec('ROLLBACK;');
    return sendJson(res, 500, { success: false, message: 'Erreur lors de l\'annulation : ' + error.message });
  }
}

module.exports = {
  creerVente,
  getAllVentes,
  getVenteById,
  annulerVente
};

