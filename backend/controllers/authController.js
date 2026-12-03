/**
 * Contrôleur d'Authentification et Gestion des Utilisateurs
 * Système HBN Cosmétique
 */

const { db } = require('../config/database');

/**
 * Authentification d'un utilisateur
 */
function login(req, res, body) {
  const { nom, motDePasse } = body;
  if (!nom || !motDePasse) {
    return sendJson(res, 400, { success: false, message: 'Nom et mot de passe requis.' });
  }

  const cleanNom = nom.trim();
  const stmt = db.prepare('SELECT id, nom, role, actif FROM utilisateurs WHERE LOWER(TRIM(nom)) = LOWER(?) AND mot_de_passe = ?;');
  const user = stmt.get(cleanNom, motDePasse);

  if (!user) {
    return sendJson(res, 401, { success: false, message: 'Identifiants incorrects. Vérifiez le nom ou créez un compte ci-dessous.' });
  }

  if (user.actif !== 1) {
    return sendJson(res, 403, { success: false, message: 'Ce compte utilisateur est désactivé.' });
  }

  return sendJson(res, 200, {
    success: true,
    message: 'Connexion réussie.',
    user: {
      id: user.id,
      nom: user.nom,
      role: user.role
    }
  });
}

/**
 * Inscription rapide d'un nouvel utilisateur depuis l'écran de connexion
 */
function register(req, res, body) {
  const { nom, motDePasse, role = 'ADMINISTRATEUR' } = body;
  if (!nom || !motDePasse) {
    return sendJson(res, 400, { success: false, message: 'Nom et mot de passe requis pour créer un compte.' });
  }

  const cleanNom = nom.trim();
  const existing = db.prepare('SELECT id FROM utilisateurs WHERE LOWER(TRIM(nom)) = LOWER(?);').get(cleanNom);
  if (existing) {
    return sendJson(res, 400, { success: false, message: 'Cet utilisateur existe déjà. Veuillez simplement saisir votre mot de passe pour vous connecter.' });
  }

  try {
    const stmt = db.prepare('INSERT INTO utilisateurs (nom, mot_de_passe, role, actif) VALUES (?, ?, ?, 1);');
    const result = stmt.run(cleanNom, motDePasse, role);
    const newId = Number(result.lastInsertRowid);

    return sendJson(res, 201, {
      success: true,
      message: 'Compte créé avec succès !',
      user: {
        id: newId,
        nom: cleanNom,
        role: role
      }
    });
  } catch (error) {
    return sendJson(res, 500, { success: false, message: 'Erreur lors de la création du compte : ' + error.message });
  }
}

/**
 * Liste de tous les utilisateurs (Pour l'administration ou la liste déroulante)
 */
function getAllUsers(req, res) {
  const stmt = db.prepare('SELECT id, nom, role, actif, date_creation FROM utilisateurs ORDER BY nom ASC;');
  const users = stmt.all();
  return sendJson(res, 200, { success: true, users });
}

/**
 * Création d'un nouvel utilisateur (Admin seulement)
 */
function createUser(req, res, body) {
  const { nom, motDePasse, role } = body;
  if (!nom || !motDePasse || !role) {
    return sendJson(res, 400, { success: false, message: 'Tous les champs sont requis.' });
  }

  if (!['ADMINISTRATEUR', 'VENDEUR'].includes(role)) {
    return sendJson(res, 400, { success: false, message: 'Rôle invalide (ADMINISTRATEUR ou VENDEUR).' });
  }

  try {
    const stmt = db.prepare('INSERT INTO utilisateurs (nom, mot_de_passe, role, actif) VALUES (?, ?, ?, 1);');
    const result = stmt.run(nom.trim(), motDePasse, role);
    return sendJson(res, 201, {
      success: true,
      message: 'Utilisateur créé avec succès.',
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    return sendJson(res, 400, { success: false, message: 'Erreur: ce nom d\'utilisateur existe déjà.' });
  }
}

/**
 * Mise à jour d'un utilisateur
 */
function updateUser(req, res, body, id) {
  const { nom, motDePasse, role, actif } = body;
  const current = db.prepare('SELECT * FROM utilisateurs WHERE id = ?;').get(id);
  if (!current) {
    return sendJson(res, 404, { success: false, message: 'Utilisateur non trouvé.' });
  }

  const updatedNom = nom ? nom.trim() : current.nom;
  const updatedMdp = motDePasse ? motDePasse : current.mot_de_passe;
  const updatedRole = role || current.role;
  const updatedActif = actif !== undefined ? (actif ? 1 : 0) : current.actif;

  const stmt = db.prepare(`
    UPDATE utilisateurs 
    SET nom = ?, mot_de_passe = ?, role = ?, actif = ?
    WHERE id = ?;
  `);
  stmt.run(updatedNom, updatedMdp, updatedRole, updatedActif, id);

  return sendJson(res, 200, { success: true, message: 'Utilisateur mis à jour.' });
}

/**
 * Suppression d'un utilisateur (Admin seulement)
 * Protections : impossible de supprimer le dernier administrateur
 */
function deleteUser(req, res, id) {
  const user = db.prepare('SELECT id, nom, role FROM utilisateurs WHERE id = ?;').get(Number(id));
  if (!user) {
    return sendJson(res, 404, { success: false, message: 'Utilisateur non trouvé.' });
  }

  // Empêcher la suppression du dernier administrateur
  if (user.role === 'ADMINISTRATEUR') {
    const adminCount = db.prepare('SELECT COUNT(*) as total FROM utilisateurs WHERE role = ?;').get('ADMINISTRATEUR');
    if (adminCount.total <= 1) {
      return sendJson(res, 400, { success: false, message: 'Impossible de supprimer le dernier compte administrateur.' });
    }
  }

  try {
    db.prepare('DELETE FROM utilisateurs WHERE id = ?;').run(Number(id));
    return sendJson(res, 200, { success: true, message: `Le compte "${user.nom}" a été supprimé définitivement.` });
  } catch (error) {
    return sendJson(res, 500, { success: false, message: 'Erreur lors de la suppression : ' + error.message });
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

module.exports = {
  login,
  register,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser
};

