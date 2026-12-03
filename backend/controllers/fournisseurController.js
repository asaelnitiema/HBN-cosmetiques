/**
 * Contrôleur des Fournisseurs
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function getAllFournisseurs(req, res) {
  const fournisseurs = db.prepare('SELECT * FROM fournisseurs ORDER BY nom ASC;').all();
  return sendJson(res, 200, { success: true, count: fournisseurs.length, fournisseurs });
}

function createFournisseur(req, res, body) {
  const { nom, telephone = '', adresse = '', email = '' } = body;
  if (!nom) {
    return sendJson(res, 400, { success: false, message: 'Le nom du fournisseur est obligatoire.' });
  }

  const stmt = db.prepare('INSERT INTO fournisseurs (nom, telephone, adresse, email) VALUES (?, ?, ?, ?);');
  const result = stmt.run(nom.trim(), telephone.trim(), adresse.trim(), email.trim());

  return sendJson(res, 201, {
    success: true,
    message: 'Fournisseur créé avec succès.',
    id: Number(result.lastInsertRowid)
  });
}

function updateFournisseur(req, res, body, id) {
  const current = db.prepare('SELECT * FROM fournisseurs WHERE id = ?;').get(id);
  if (!current) {
    return sendJson(res, 404, { success: false, message: 'Fournisseur introuvable.' });
  }

  const nom = body.nom ? body.nom.trim() : current.nom;
  const telephone = body.telephone !== undefined ? body.telephone.trim() : current.telephone;
  const adresse = body.adresse !== undefined ? body.adresse.trim() : current.adresse;
  const email = body.email !== undefined ? body.email.trim() : current.email;

  db.prepare('UPDATE fournisseurs SET nom = ?, telephone = ?, adresse = ?, email = ? WHERE id = ?;')
    .run(nom, telephone, adresse, email, id);

  return sendJson(res, 200, { success: true, message: 'Fournisseur mis à jour.' });
}

module.exports = {
  getAllFournisseurs,
  createFournisseur,
  updateFournisseur
};

