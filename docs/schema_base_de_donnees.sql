-- =============================================================================
-- SCHÉMA DE BASE DE DONNÉES - SYSTÈME HBN COSMÉTIQUE
-- Moteur : SQLite 3 (node:sqlite)
-- Fichier : backend/data/cosmetiques.db
-- =============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- 1. TABLE : utilisateurs
-- Rôle : Gère les comptes de connexion, les droits d'accès et l'historique d'action
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL UNIQUE,                       -- Nom d'utilisateur (ex: NITIEMA ASAEL)
  mot_de_passe TEXT NOT NULL,                     -- Mot de passe de session
  role TEXT NOT NULL CHECK(role IN ('ADMINISTRATEUR', 'VENDEUR')), -- Rôle (UML)
  actif INTEGER NOT NULL DEFAULT 1,               -- 1 = Actif, 0 = Désactivé
  date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABLE : categories
-- Rôle : Classification des articles cosmétiques (Visage, Corps, Cheveux, etc.)
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  libelle TEXT NOT NULL UNIQUE,                   -- Nom de la catégorie
  description TEXT                                -- Description détaillée
);

-- 3. TABLE : fournisseurs
-- Rôle : Répertoire des fabricants, laboratoires et distributeurs partenaires
CREATE TABLE IF NOT EXISTS fournisseurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,                              -- Raison sociale
  telephone TEXT,                                 -- Contact téléphonique
  adresse TEXT,                                   -- Adresse physique
  email TEXT,                                     -- Email de commande
  date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. TABLE : clients
-- Rôle : Suivi des clients, coordonnées et créances (ventes à crédit)
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,                              -- Nom du client (ex: CLIENTS - DIVERS)
  telephone TEXT,                                 -- Téléphone
  solde_credit REAL DEFAULT 0,                    -- Dette en cours en F CFA
  date_creation DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLE : produits
-- Rôle : Fichier central des articles de stock, codes-barres, lots et péremptions
CREATE TABLE IF NOT EXISTS produits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code_barre TEXT UNIQUE,                         -- Code douchette (EAN13 ou interne)
  nom TEXT NOT NULL,                              -- Désignation commerciale
  categorie_id INTEGER,                           -- Clé étrangère -> categories(id)
  fournisseur_id INTEGER,                         -- Clé étrangère -> fournisseurs(id)
  prix_achat REAL NOT NULL DEFAULT 0,             -- Prix d'achat fournisseur (F CFA)
  prix_vente REAL NOT NULL,                       -- Prix de vente au comptoir (F CFA)
  quantite_stock INTEGER NOT NULL DEFAULT 0,      -- Quantité physique en rayon/magasin
  seuil_alerte INTEGER NOT NULL DEFAULT 5,        -- Seuil minimal avant alerte de rupture
  numero_lot TEXT,                                -- Numéro de lot de fabrication
  date_peremption DATE,                           -- Date de péremption (DLUO)
  actif INTEGER NOT NULL DEFAULT 1,               -- 1 = En vente, 0 = Archivé
  date_creation DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (categorie_id) REFERENCES categories(id) ON DELETE SET NULL,
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL
);

-- 6. TABLE : sessions_caisse
-- Rôle : Suivi des ouvertures et fermetures de caisse journalières
CREATE TABLE IF NOT EXISTS sessions_caisse (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  utilisateur_id INTEGER NOT NULL,                -- Caissier titulaire de la session
  date_ouverture DATETIME DEFAULT CURRENT_TIMESTAMP,
  date_fermeture DATETIME,
  solde_ouverture REAL NOT NULL DEFAULT 0,        -- Fond de caisse initial
  solde_fermeture REAL,                           -- Espèces comptées à la clôture
  statut TEXT NOT NULL DEFAULT 'OUVERTE' CHECK(statut IN ('OUVERTE', 'CLOTUREE')),
  notes TEXT,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
);

-- 7. TABLE : ventes
-- Rôle : En-tête des tickets et factures de vente (Comptant ou Crédit)
CREATE TABLE IF NOT EXISTS ventes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero_vente TEXT UNIQUE NOT NULL,              -- Numéro unique chronologique (ex: VNT-20261101-0001)
  date_vente DATETIME DEFAULT CURRENT_TIMESTAMP,
  utilisateur_id INTEGER NOT NULL,                -- Vendeur ayant opéré la vente
  client_id INTEGER,                              -- Client (NULL ou id)
  session_caisse_id INTEGER,                      -- Session de caisse active
  type_vente TEXT NOT NULL DEFAULT 'COMPTANT' CHECK(type_vente IN ('COMPTANT', 'CREDIT')),
  montant_total REAL NOT NULL,                    -- Montant net à payer
  montant_remis REAL NOT NULL DEFAULT 0,          -- Espèces remises par le client
  monnaie_rendue REAL NOT NULL DEFAULT 0,         -- Monnaie rendue
  statut TEXT NOT NULL DEFAULT 'VALIDEE' CHECK(statut IN ('VALIDEE', 'ANNULEE')),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (session_caisse_id) REFERENCES sessions_caisse(id)
);

-- 8. TABLE : lignes_vente
-- Rôle : Détail de chaque produit vendu dans une vente (Diagramme de séquence UML)
CREATE TABLE IF NOT EXISTS lignes_vente (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vente_id INTEGER NOT NULL,                      -- Vente parente
  produit_id INTEGER NOT NULL,                    -- Produit cosmétique vendu
  quantite INTEGER NOT NULL,                      -- Quantité déduite du stock
  prix_unitaire REAL NOT NULL,                    -- Prix unitaire appliqué
  remise REAL NOT NULL DEFAULT 0,                 -- Remise accordée (F CFA)
  prix_total REAL NOT NULL,                       -- (quantite * prix_unitaire) - remise
  FOREIGN KEY (vente_id) REFERENCES ventes(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id)
);

-- 9. TABLE : achats
-- Rôle : En-tête des commandes de réapprovisionnement auprès des fournisseurs
CREATE TABLE IF NOT EXISTS achats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero_achat TEXT UNIQUE NOT NULL,              -- Numéro d'achat (ex: ACH-20261101-0001)
  date_achat DATETIME DEFAULT CURRENT_TIMESTAMP,
  utilisateur_id INTEGER NOT NULL,                -- Administrateur ayant validé l'achat
  fournisseur_id INTEGER,                         -- Fournisseur expéditeur
  montant_total REAL NOT NULL,                    -- Coût total de l'approvisionnement
  statut TEXT NOT NULL DEFAULT 'VALIDE',
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id),
  FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id)
);

-- 10. TABLE : lignes_achat
-- Rôle : Détail des quantités reçues qui incrémentent les stocks en magasin
CREATE TABLE IF NOT EXISTS lignes_achat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  achat_id INTEGER NOT NULL,                      -- Achat parent
  produit_id INTEGER NOT NULL,                    -- Produit réceptionné
  quantite INTEGER NOT NULL,                      -- Quantité ajoutée au stock
  prix_achat_unitaire REAL NOT NULL,              -- Coût unitaire d'achat
  prix_total REAL NOT NULL,                       -- Quantité * prix_achat_unitaire
  FOREIGN KEY (achat_id) REFERENCES achats(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id)
);

-- 11. TABLE : mouvements_caisse
-- Rôle : Dépenses diverses (factures, frais), Dépôts et Règlements de créances clients
CREATE TABLE IF NOT EXISTS mouvements_caisse (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_caisse_id INTEGER,
  type_mouvement TEXT NOT NULL CHECK(type_mouvement IN ('DEPENSE', 'DEPOT', 'ENCAISSEMENT_CREDIT')),
  montant REAL NOT NULL,                          -- Montant du mouvement en F CFA
  motif TEXT NOT NULL,                            -- Description / Justificatif
  beneficiaire_ou_agent TEXT,                     -- Nom de la personne concernée
  client_id INTEGER,                              -- En cas de règlement de crédit
  date_mouvement DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_caisse_id) REFERENCES sessions_caisse(id),
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

