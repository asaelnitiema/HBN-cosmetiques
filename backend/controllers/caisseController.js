/**
 * Contrôleur de Gestion de Caisse & Arrêt des Caisses (Z de Caisse)
 * Système HBN Cosmétique
 * 
 * Reproduit et modernise fidèlement l'écran "Arrêts des caisses" de MS Access :
 * - Calculs en temps réel des ventes (Comptant vs Crédit)
 * - Gestion des mouvements (Dépenses, Dépôts, Encaissements de créances)
 * - Clôture journalière et bilan net en caisse
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

/**
 * Récupère ou crée la session de caisse ouverte pour un utilisateur
 */
function getSessionActive(req, res, utilisateur_id) {
  let session = db.prepare(`
    SELECT * FROM sessions_caisse 
    WHERE utilisateur_id = ? AND statut = 'OUVERTE'
    ORDER BY date_ouverture DESC LIMIT 1;
  `).get(utilisateur_id);

  if (!session) {
    // Si aucune session n'est ouverte, on peut en ouvrir une automatiquement avec solde 0
    const insert = db.prepare(`
      INSERT INTO sessions_caisse (utilisateur_id, solde_ouverture, statut)
      VALUES (?, 0, 'OUVERTE');
    `).run(utilisateur_id);
    
    session = db.prepare('SELECT * FROM sessions_caisse WHERE id = ?;').get(insert.lastInsertRowid);
  }

  return sendJson(res, 200, { success: true, session });
}

/**
 * Rapport complet pour l'écran "Arrêt des caisses" sur une période donnée
 */
function getRapportArretCaisse(req, res, query = {}) {
  const dateDebut = query.date_debut || new Date().toISOString().slice(0, 10);
  const dateFin = query.date_fin || new Date().toISOString().slice(0, 10);
  const vendeurId = query.vendeur_id ? Number(query.vendeur_id) : null;

  let userFilterVente = '';
  let userFilterMvt = '';
  const paramsVentes = [dateDebut, dateFin];
  const paramsMvts = [dateDebut, dateFin];

  if (vendeurId) {
    userFilterVente = ' AND v.utilisateur_id = ?';
    paramsVentes.push(vendeurId);
  }

  // 1. Liste et totaux des ventes
  const sqlVentes = `
    SELECT v.id, v.numero_vente, v.date_vente, v.type_vente, v.montant_total,
           u.nom as vendeur_nom, c.nom as client_nom
    FROM ventes v
    LEFT JOIN utilisateurs u ON v.utilisateur_id = u.id
    LEFT JOIN clients c ON v.client_id = c.id
    WHERE date(v.date_vente) >= date(?) 
      AND date(v.date_vente) <= date(?)
      AND v.statut = 'VALIDEE'
      ${userFilterVente}
    ORDER BY v.date_vente DESC;
  `;
  const toutesVentes = db.prepare(sqlVentes).all(...paramsVentes);

  const ventesComptant = toutesVentes.filter(v => v.type_vente === 'COMPTANT');
  const ventesCredit = toutesVentes.filter(v => v.type_vente === 'CREDIT');

  const totalVentes = toutesVentes.reduce((sum, v) => sum + v.montant_total, 0);
  const totalComptant = ventesComptant.reduce((sum, v) => sum + v.montant_total, 0);
  const totalCredit = ventesCredit.reduce((sum, v) => sum + v.montant_total, 0);

  // 2. Mouvements de caisse (Dépenses, Dépôts, Encaissements créances)
  const sqlMvts = `
    SELECT m.*, c.nom as client_nom
    FROM mouvements_caisse m
    LEFT JOIN clients c ON m.client_id = c.id
    WHERE date(m.date_mouvement) >= date(?)
      AND date(m.date_mouvement) <= date(?)
    ORDER BY m.date_mouvement DESC;
  `;
  const tousMouvements = db.prepare(sqlMvts).all(...paramsMvts);

  const depenses = tousMouvements.filter(m => m.type_mouvement === 'DEPENSE');
  const depots = tousMouvements.filter(m => m.type_mouvement === 'DEPOT');
  const encaissementsCredits = tousMouvements.filter(m => m.type_mouvement === 'ENCAISSEMENT_CREDIT');

  const totalDepenses = depenses.reduce((sum, m) => sum + m.montant, 0);
  const totalDepots = depots.reduce((sum, m) => sum + m.montant, 0);
  const totalEncaissementsCredits = encaissementsCredits.reduce((sum, m) => sum + m.montant, 0);

  // 3. Calcul du Solde Net Théorique en Caisse
  // Caisse = Ventes Comptant + Encaissements Crédits + Dépôts - Dépenses
  const caisseNette = totalComptant + totalEncaissementsCredits + totalDepots - totalDepenses;

  // 4. Détail par vendeur (Comme dans le tableau en haut à gauche de l'Image 1)
  const statsParVendeur = {};
  for (const v of toutesVentes) {
    if (!statsParVendeur[v.vendeur_nom]) {
      statsParVendeur[v.vendeur_nom] = {
        vendeur: v.vendeur_nom,
        montant_total: 0,
        montant_comptant: 0,
        montant_credit: 0,
        nombre_ventes: 0
      };
    }
    statsParVendeur[v.vendeur_nom].montant_total += v.montant_total;
    if (v.type_vente === 'COMPTANT') {
      statsParVendeur[v.vendeur_nom].montant_comptant += v.montant_total;
    } else {
      statsParVendeur[v.vendeur_nom].montant_credit += v.montant_total;
    }
    statsParVendeur[v.vendeur_nom].nombre_ventes += 1;
  }

  return sendJson(res, 200, {
    success: true,
    periode: { dateDebut, dateFin },
    totaux: {
      totalVentes,
      totalComptant,
      totalCredit,
      totalDepenses,
      totalDepots,
      totalEncaissementsCredits,
      caisseNette
    },
    ventesParVendeur: Object.values(statsParVendeur),
    ventesComptant,
    ventesCredit,
    depenses,
    depots,
    encaissementsCredits
  });
}

/**
 * Enregistrer un mouvement de caisse (Dépense, Dépôt ou Paiement de crédit client)
 */
function ajouterMouvementCaisse(req, res, body) {
  const { session_caisse_id, type_mouvement, montant, motif, beneficiaire_ou_agent, client_id } = body;

  if (!type_mouvement || !montant || !motif) {
    return sendJson(res, 400, { success: false, message: 'Type, montant et motif sont obligatoires.' });
  }

  const mnt = Number(montant);
  if (mnt <= 0) {
    return sendJson(res, 400, { success: false, message: 'Le montant doit être supérieur à zéro.' });
  }

  try {
    db.exec('BEGIN TRANSACTION;');

    const stmt = db.prepare(`
      INSERT INTO mouvements_caisse (
        session_caisse_id, type_mouvement, montant, motif, beneficiaire_ou_agent, client_id
      ) VALUES (?, ?, ?, ?, ?, ?);
    `);
    const result = stmt.run(
      session_caisse_id || null,
      type_mouvement,
      mnt,
      motif.trim(),
      beneficiaire_ou_agent ? beneficiaire_ou_agent.trim() : null,
      client_id || null
    );

    // Si encaissement de créance client, on déduit sa dette !
    if (type_mouvement === 'ENCAISSEMENT_CREDIT' && client_id) {
      db.prepare(`
        UPDATE clients 
        SET solde_credit = MAX(0, solde_credit - ?) 
        WHERE id = ?;
      `).run(mnt, client_id);
    }

    db.exec('COMMIT;');
    return sendJson(res, 201, {
      success: true,
      message: 'Mouvement de caisse enregistré avec succès.',
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    db.exec('ROLLBACK;');
    return sendJson(res, 500, { success: false, message: 'Erreur lors de l\'enregistrement : ' + error.message });
  }
}

/**
 * Clôture formelle de caisse (Z de caisse)
 */
function cloturerSessionCaisse(req, res, body) {
  const { session_id, solde_fermeture, notes = '' } = body;
  if (!session_id) {
    return sendJson(res, 400, { success: false, message: 'Identifiant de session requis.' });
  }

  const session = db.prepare('SELECT * FROM sessions_caisse WHERE id = ?;').get(session_id);
  if (!session) {
    return sendJson(res, 404, { success: false, message: 'Session introuvable.' });
  }

  db.prepare(`
    UPDATE sessions_caisse SET
      date_fermeture = CURRENT_TIMESTAMP,
      solde_fermeture = ?,
      statut = 'CLOTUREE',
      notes = ?
    WHERE id = ?;
  `).run(Number(solde_fermeture) || 0, notes, session_id);

  return sendJson(res, 200, { success: true, message: 'Session de caisse clôturée avec succès.' });
}

module.exports = {
  getSessionActive,
  getRapportArretCaisse,
  ajouterMouvementCaisse,
  cloturerSessionCaisse
};

