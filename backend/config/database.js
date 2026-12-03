/**
 * Module de gestion de la Base de Données SQLite Locale
 * Système de Gestion HBN Cosmétique
 * 
 * Utilise le moteur SQLite natif de Node.js (node:sqlite) :
 * 100% autonome, zéro dépendance externe, haute performance, ACID transactions.
 */

const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'cosmetiques.db');
const db = new DatabaseSync(DB_PATH);

// Activer les clés étrangères et le mode WAL (Write-Ahead Logging) pour la robustesse locale
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

/**
 * Initialisation des tables de la base de données
 * Structure basée sur les diagrammes UML (Classes, Séquence, Cas d'utilisation)
 * et le cahier des charges HBN Cosmétique.
 */
function initDatabase() {
  db.exec(`
    -- 1. Table des utilisateurs (Administrateurs & Vendeurs)
    CREATE TABLE IF NOT EXISTS utilisateurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL UNIQUE,
      mot_de_passe TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMINISTRATEUR', 'VENDEUR')),
      actif INTEGER NOT NULL DEFAULT 1,
      date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 2. Table des catégories de produits cosmétiques
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      libelle TEXT NOT NULL UNIQUE,
      description TEXT
    );

    -- 3. Table des fournisseurs
    CREATE TABLE IF NOT EXISTS fournisseurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      telephone TEXT,
      adresse TEXT,
      email TEXT,
      date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 4. Table des clients (Comptant & Crédit)
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      telephone TEXT,
      solde_credit REAL DEFAULT 0,
      date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 5. Table des produits cosmétiques
    CREATE TABLE IF NOT EXISTS produits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code_barre TEXT UNIQUE,
      nom TEXT NOT NULL,
      categorie_id INTEGER,
      fournisseur_id INTEGER,
      prix_achat REAL NOT NULL DEFAULT 0,
      prix_vente REAL NOT NULL,
      quantite_stock INTEGER NOT NULL DEFAULT 0,
      seuil_alerte INTEGER NOT NULL DEFAULT 5,
      numero_lot TEXT,
      date_peremption DATE,
      actif INTEGER NOT NULL DEFAULT 1,
      date_creation DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (categorie_id) REFERENCES categories(id) ON DELETE SET NULL,
      FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL
    );

    -- 6. Table des sessions de caisse (Journalières / Par vendeur)
    CREATE TABLE IF NOT EXISTS sessions_caisse (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      utilisateur_id INTEGER NOT NULL,
      date_ouverture DATETIME DEFAULT CURRENT_TIMESTAMP,
      date_fermeture DATETIME,
      solde_ouverture REAL NOT NULL DEFAULT 0,
      solde_fermeture REAL,
      statut TEXT NOT NULL DEFAULT 'OUVERTE' CHECK(statut IN ('OUVERTE', 'CLOTUREE')),
      notes TEXT,
      FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
    );

    -- 7. Table des ventes (En-tête de vente)
    CREATE TABLE IF NOT EXISTS ventes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_vente TEXT UNIQUE NOT NULL,
      date_vente DATETIME DEFAULT CURRENT_TIMESTAMP,
      utilisateur_id INTEGER NOT NULL,
      client_id INTEGER,
      session_caisse_id INTEGER,
      type_vente TEXT NOT NULL DEFAULT 'COMPTANT' CHECK(type_vente IN ('COMPTANT', 'CREDIT')),
      montant_total REAL NOT NULL,
      montant_remis REAL NOT NULL DEFAULT 0,
      monnaie_rendue REAL NOT NULL DEFAULT 0,
      statut TEXT NOT NULL DEFAULT 'VALIDEE' CHECK(statut IN ('VALIDEE', 'ANNULEE')),
      FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
      FOREIGN KEY (client_id) REFERENCES clients(id),
      FOREIGN KEY (session_caisse_id) REFERENCES sessions_caisse(id)
    );

    -- 8. Table des lignes de vente (Détail de chaque article vendu)
    CREATE TABLE IF NOT EXISTS lignes_vente (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vente_id INTEGER NOT NULL,
      produit_id INTEGER NOT NULL,
      quantite INTEGER NOT NULL,
      prix_unitaire REAL NOT NULL,
      remise REAL NOT NULL DEFAULT 0,
      prix_total REAL NOT NULL,
      FOREIGN KEY (vente_id) REFERENCES ventes(id) ON DELETE CASCADE,
      FOREIGN KEY (produit_id) REFERENCES produits(id)
    );

    -- 9. Table des achats (En-tête de commande fournisseur)
    CREATE TABLE IF NOT EXISTS achats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_achat TEXT UNIQUE NOT NULL,
      date_achat DATETIME DEFAULT CURRENT_TIMESTAMP,
      utilisateur_id INTEGER NOT NULL,
      fournisseur_id INTEGER,
      montant_total REAL NOT NULL,
      statut TEXT NOT NULL DEFAULT 'VALIDE',
      FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
      FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id)
    );

    -- 10. Table des lignes d'achats (Détail des articles reçus en stock)
    CREATE TABLE IF NOT EXISTS lignes_achat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      achat_id INTEGER NOT NULL,
      produit_id INTEGER NOT NULL,
      quantite INTEGER NOT NULL,
      prix_achat_unitaire REAL NOT NULL,
      prix_total REAL NOT NULL,
      FOREIGN KEY (achat_id) REFERENCES achats(id) ON DELETE CASCADE,
      FOREIGN KEY (produit_id) REFERENCES produits(id)
    );

    -- 11. Table des mouvements de caisse (Dépenses diverses, Dépôts, Encaissements créances)
    CREATE TABLE IF NOT EXISTS mouvements_caisse (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_caisse_id INTEGER,
      type_mouvement TEXT NOT NULL CHECK(type_mouvement IN ('DEPENSE', 'DEPOT', 'ENCAISSEMENT_CREDIT')),
      montant REAL NOT NULL,
      motif TEXT NOT NULL,
      beneficiaire_ou_agent TEXT,
      client_id INTEGER,
      date_mouvement DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_caisse_id) REFERENCES sessions_caisse(id),
      FOREIGN KEY (client_id) REFERENCES clients(id)
    );
  `);

  // Initialisation des données par défaut si la base est vide
  seedInitialData();
}

/**
 * Insère les données de démarrage indispensables :
 * - Comptes utilisateurs (Admin & Vendeurs)
 * - Client comptoir standard (CLIENTS - DIVERS)
 * - Catégories cosmétiques de base
 * (Aucun produit démo ni fausse vente : base prête pour saisie utilisateur)
 */
function seedInitialData() {
  // 1. Comptes utilisateurs
  const countUsers = db.prepare('SELECT COUNT(*) as count FROM utilisateurs;').get().count;
  if (countUsers === 0) {
    const insertUser = db.prepare(`
      INSERT INTO utilisateurs (nom, mot_de_passe, role, actif) VALUES (?, ?, ?, 1);
    `);
    insertUser.run('NITIEMA ASAEL', 'admin123', 'ADMINISTRATEUR');
    insertUser.run('REBECA KABORE', 'vendeur123', 'VENDEUR');
    insertUser.run('NIKIEMA SAKINATOU', 'vendeur123', 'VENDEUR');
  }

  // 2. Client divers par défaut (pour les encaissements comptant au comptoir)
  const countClients = db.prepare('SELECT COUNT(*) as count FROM clients;').get().count;
  if (countClients === 0) {
    const insertClient = db.prepare(`
      INSERT INTO clients (nom, telephone, solde_credit) VALUES (?, ?, ?);
    `);
    insertClient.run('CLIENTS - DIVERS', '00000000', 0);
  }

  // 3. Catégories cosmétiques usuelles (pour faciliter le classement lors de l'ajout des produits)
  const countCat = db.prepare('SELECT COUNT(*) as count FROM categories;').get().count;
  if (countCat === 0) {
    const insertCat = db.prepare('INSERT INTO categories (libelle, description) VALUES (?, ?);');
    insertCat.run('Soins du Visage', 'Crèmes, sérums, nettoyants, lotions toniques');
    insertCat.run('Soins du Corps', 'Laits corporels, beurres végétaux, gommages');
    insertCat.run('Capillaire', 'Shampooings, masques, huiles de pousse');
    insertCat.run('Parfumerie & Brumes', 'Eaux de parfum, brumes parfumées');
    insertCat.run('Maquillage', 'Fonds de teint, poudres, rouges à lèvres');
  }

  // 4. Fournisseurs : vide (l'utilisateur enregistrera ses propres fournisseurs)
  // 5. Produits : vide (l'utilisateur enregistrera son propre catalogue)
  // 6. Ventes : vide (l'utilisateur enregistrera ses propres ventes)
}

// Initialiser dès le chargement du module
initDatabase();

module.exports = {
  db,
  DB_PATH
};
