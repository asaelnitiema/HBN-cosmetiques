/**
 * Contrôleur des Clients & Crédits
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function getAllClients(req, res) {
  const clients = db.prepare('SELECT * FROM clients ORDER BY nom ASC;').all();
  return sendJson(res, 200, { success: true, count: clients.length, clients });
}

function createClient(req, res, body) {
  const { nom, telephone = '', solde_credit = 0 } = body;
  if (!nom) {
    return sendJson(res, 400, { success: false, message: 'Le nom du client est obligatoire.' });
  }

  const stmt = db.prepare('INSERT INTO clients (nom, telephone, solde_credit) VALUES (?, ?, ?);');
  const result = stmt.run(nom.trim(), telephone.trim(), Number(solde_credit) || 0);

  return sendJson(res, 201, {
    success: true,
    message: 'Client créé avec succès.',
    id: Number(result.lastInsertRowid)
  });
}

function updateClient(req, res, body, id) {
  const current = db.prepare('SELECT * FROM clients WHERE id = ?;').get(id);
  if (!current) {
    return sendJson(res, 404, { success: false, message: 'Client introuvable.' });
  }

  const updatedNom = body.nom ? body.nom.trim() : current.nom;
  const updatedTel = body.telephone !== undefined ? body.telephone.trim() : current.telephone;
  const updatedSolde = body.solde_credit !== undefined ? Number(body.solde_credit) : current.solde_credit;

  db.prepare('UPDATE clients SET nom = ?, telephone = ?, solde_credit = ? WHERE id = ?;')
    .run(updatedNom, updatedTel, updatedSolde, id);

  return sendJson(res, 200, { success: true, message: 'Client mis à jour.' });
}

module.exports = {
  getAllClients,
  createClient,
  updateClient
};

