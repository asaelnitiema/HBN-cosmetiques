# HBN COSMÉTIQUE — GUIDE TECHNIQUE D'ARCHITECTURE & DE MAINTENANCE

> **Version du Logiciel :** 1.0.0 (Production Locale)  
> **Auteur & Conception :** Antigravity & Lead Développement  
> **Cible :** Système de Gestion Commerciale, Point de Vente (POS) et Gestion de Stocks Cosmétiques  
> **Type d'Application :** 100% Locale, Autonome, Zéro Dépendance Externe  

---

## 1. VUE D'ENSEMBLE DU SYSTÈME

Le logiciel **HBN Cosmétique** a été développé pour moderniser et remplacer l'ancien système basé sur Microsoft Access (**GestCom**), tout en respectant scrupuleusement la modélisation UML (diagramme de classes, diagramme de cas d'utilisation et diagramme de séquence).

### Caractéristiques Fondamentales :
- **100% Local & Hors-Ligne :** Aucune connexion Internet n'est requise pour faire fonctionner le logiciel. La base de données et le serveur s'exécutent entièrement sur l'ordinateur du magasin.
- **Démarrage en 1 Clic :** Le fichier `LANCER_APPLICATION.bat` démarre le serveur et ouvre automatiquement le navigateur web.
- **Multi-Postes Réseau Local (Optionnel) :** Le logiciel peut être utilisé simultanément sur le PC de caisse principal et sur un autre PC (gérant ou 2e caisse) connecté au même réseau local (Wi-Fi ou câble).
- **Vitesse & Raccourcis Caisse :** Gestion tactile et clavier (`F5` = Ticket, `F6` = Validation, `F8` = Monnaie, `Échap` = Annulation).
- **Fiabilité ACID :** Les écritures en base de données (ventes, décrémentation des stocks) se font dans des transactions sécurisées.

---

## 2. CORRESPONDANCE AVEC LES DIAGRAMMES UML

### 2.1 Le Diagramme de Classes
Les classes définies dans votre fichier `Diagramme_classe.drawio` sont implémentées comme suit :

| Classe UML | Table SQLite | Contrôleur Backend | Rôle dans l'Application |
| :--- | :--- | :--- | :--- |
| `Utilisateur` | `utilisateurs` | `authController.js` | Authentification, sessions et droits |
| `Role` (Enum) | `CHECK(role IN (...))` | `authController.js` | Distinction `ADMINISTRATEUR` et `VENDEUR` |
| `Produit` | `produits` | `produitController.js` | Catalogue cosmétique, stock, seuils, lots, DLUO |
| `Categorie` | `categories` | `produitController.js` | Classification (Soins visage, corps, parfums...) |
| `Fournisseur` | `fournisseurs` | `fournisseurController.js` | Répertoire des partenaires et laboratoires |
| `Vente` | `ventes` | `venteController.js` | En-tête des tickets de caisse et factures |
| `LigneVente` | `lignes_vente` | `venteController.js` | Détail article, quantité, remise, sous-total |
| `Achat` | `achats` | `achatController.js` | Commandes de réapprovisionnement |
| `LigneAchat` | `lignes_achat` | `achatController.js` | Articles réceptionnés qui augmentent le stock |
| *Ajout POS* `Client` | `clients` | `clientController.js` | Gestion des clients réguliers et dettes (crédits) |
| *Ajout POS* `SessionCaisse` | `sessions_caisse` | `caisseController.js` | Clôtures journalières et arrêtés de caisse |

### 2.2 Le Diagramme de Séquence (Validation Vente)
Le flux conçu dans `Diagramme_de_sequence.drawio` est retranscrit ligne par ligne dans `backend/controllers/venteController.js` :
1. Pour chaque article du panier, vérification que `quantite <= quantite_stock`.
2. Si le stock est insuffisant, arrêt immédiat et notification du stock maximal restant.
3. Si le stock est suffisant : ouverture d'une **transaction atomique SQLite** (`BEGIN TRANSACTION`).
4. Enregistrement de l'en-tête de vente et des lignes d'articles.
5. Décrémentation automatique des quantités en stock (`quantite_stock = quantite_stock - quantite`).
6. Enregistrement finalisé via `COMMIT` (ou `ROLLBACK` en cas d'imprévu).
7. Génération instantanée du ticket de caisse thermique (format 80mm).

### 2.3 Le Diagramme de Cas d'Utilisation
- **Acteur Vendeur :** Accès prioritaire à l'encaissement de caisse, consultation du stock, consultation des alertes de rupture, impression de tickets.
- **Acteur Administrateur :** Accès complet : création/modification de produits, gestion des catégories, achats fournisseurs, arrêt des caisses (Z de caisse), création d'utilisateurs, gestion des créances clients.

---

## 3. STRUCTURE DES DOSSIERS & FICHIERS

```
gestions cosmetiques/
│
├── backend/                              # SERVEUR & LOGIQUE MÉTIER
│   ├── config/
│   │   └── database.js                   # Moteur SQLite (node:sqlite) et tables
│   ├── controllers/                      # CONTRÔLEURS DE GESTION
│   │   ├── authController.js             # Connexion et rôles
│   │   ├── produitController.js          # Produits, catégories et alertes
│   │   ├── venteController.js            # Caisse et transactions de vente
│   │   ├── achatController.js            # Achats et réapprovisionnements
│   │   ├── caisseController.js           # Arrêt des caisses et clôtures journalières
│   │   ├── clientController.js           # Fichier clients et créances
│   │   ├── fournisseurController.js      # Gestion des fournisseurs
│   │   └── rapportController.js          # Statistiques et états décisionnels
│   ├── routes/
│   │   └── router.js                     # Aiguillage des requêtes API REST
│   ├── data/
│   │   └── cosmetiques.db                # BASE DE DONNÉES LOCALE (FICHIER UNIQUE)
│   └── server.js                         # Serveur HTTP local (port 3000)
│
├── frontend/                             # INTERFACE UTILISATEUR (SPA)
│   ├── assets/
│   │   └── icons.js                      # Icônes SVG haute qualité embarquées
│   ├── css/
│   │   └── style.css                     # Design luxe HBN Cosmétique & écran caisse
│   ├── js/
│   │   ├── api.js                        # Client API REST
│   │   ├── app.js                        # Gestionnaire d'affichage et navigation
│   │   ├── auth.js                       # Écran de connexion & session
│   │   ├── dashboard.js                  # Tableau de bord principal HBN
│   │   ├── pos.js                        # Module Caisse / POS (F5, F6, F8)
│   │   ├── arretCaisse.js                # Module Arrêt des caisses (Image 1)
│   │   ├── produits.js                   # Gestion du stock et des lots
│   │   ├── achats.js                     # Saisie des commandes fournisseurs
│   │   ├── clients.js                    # Clients et crédits
│   │   ├── fournisseurs.js               # Fournisseurs
│   │   └── utilisateurs.js               # Comptes utilisateurs
│   └── index.html                        # Page Web principale
│
├── docs/                                 # DOCUMENTATION & MAINTENANCE
│   ├── schema_base_de_donnees.sql        # Script SQL commenté
│   ├── Documentation_Maintenance.md      # Ce guide complet
│   ├── Documentation_Maintenance.html    # Version HTML imprimable
│   └── generate_pdf.py                   # Script de génération PDF
│
└── LANCER_APPLICATION.bat                # Lanceur 1-clic pour Windows
```

---

## 4. BASE DE DONNÉES LOCALE (SQLITE)

La base de données locale est stockée dans le fichier :  
📁 `backend/data/cosmetiques.db`

### Procédure de Sauvegarde (Backup)
Pour faire une sauvegarde de sécurité de toutes vos données (produits, ventes, caisses, clients) :
1. Fermez le logiciel.
2. Copiez simplement le fichier `backend/data/cosmetiques.db` sur une clé USB ou un disque externe.
3. En cas de panne de l'ordinateur, collez ce fichier au même endroit sur un nouvel ordinateur et tout est restauré instantanément !

---

## 5. GUIDE DE MAINTENANCE PAS-À-PAS

### 5.1 Comment ajouter un nouveau champ à une table SQL ?
*Exemple : Vous souhaitez ajouter le champ `marque` dans la table `produits`.*

1. **Dans `backend/config/database.js` :**  
   Ajoutez la colonne dans le `CREATE TABLE IF NOT EXISTS produits` :
   ```sql
   marque TEXT,
   ```
   Si la base de données existe déjà, exécutez une seule fois :
   ```js
   try { db.exec('ALTER TABLE produits ADD COLUMN marque TEXT;'); } catch(e) {}
   ```
2. **Dans `backend/controllers/produitController.js` :**  
   Ajoutez `marque` dans la requête `INSERT INTO produits` et `UPDATE produits`.
3. **Dans `frontend/js/produits.js` :**  
   Ajoutez un champ de saisie dans la modale :
   ```html
   <input type="text" id="prodMarque" class="form-control" placeholder="Marque...">
   ```

### 5.2 Comment ajouter une nouvelle route d'API ?
1. Créez votre fonction dans le contrôleur approprié (ex: `backend/controllers/monController.js`).
2. Ouvrez `backend/routes/router.js` et ajoutez la condition :
   ```js
   if (pathname === '/api/mon-endpoint' && method === 'GET') {
     return monController.maFonction(req, res);
   }
   ```
3. Dans `frontend/js/api.js`, ajoutez l'appel :
   ```js
   monEndpoint: () => API.request('/mon-endpoint')
   ```

### 5.3 Comment connecter un 2e ordinateur de caisse en réseau local ?
Le serveur est déjà configuré pour écouter sur `0.0.0.0` (toutes les adresses réseau de la machine).
1. Regardez la fenêtre noire qui s'ouvre au lancement du logiciel sur le PC principal.
2. Elle affiche l'adresse locale, par exemple : `http://192.168.1.49:3000`.
3. Sur votre second ordinateur (ou tablette) relié au même Wi-Fi ou routeur, ouvrez Chrome ou Edge et tapez simplement :  
   `http://192.168.1.49:3000`
4. Vous avez maintenant une 2e caisse synchronisée en temps réel sur la même base de données !

---

## 6. DÉPANNAGE DES PANNES COURANTES (FAQ)

### Problème 1 : "Le port 3000 est déjà utilisé"
- **Cause :** Une précédente session du serveur tourne encore en arrière-plan.
- **Solution :** Ouvrez le Gestionnaire des tâches Windows (Ctrl + Maj + Échap), cherchez "Node.js" et cliquez sur "Fin de tâche", puis relancez `LANCER_APPLICATION.bat`.

### Problème 2 : "Mot de passe administrateur oublié"
- **Solution :** Ouvrez le fichier `backend/config/database.js` et vous verrez les identifiants par défaut (ex: `NITIEMA ASAEL` / `admin123`), ou modifiez-les directement dans le code.

### Problème 3 : "L'imprimante thermique n'imprime pas"
- **Solution :** L'impression passe par la boîte de dialogue standard de Windows (raccourci `Ctrl+P` ou bouton `Imprimer ticket`). Vérifiez que votre imprimante thermique de caisse (80mm) est définie comme imprimante par défaut dans les paramètres Windows.

---

**Document technique certifié pour le système HBN Cosmétique.**

