/**
 * Module Gestion des Produits, Lots & Stocks Cosmétiques
 * Système HBN Cosmétique
 */

const Produits = {
  list: [],
  categories: [],
  fournisseurs: [],
  filterAlerte: false,
  searchTerm: '',

  async init(options = {}) {
    this.filterAlerte = options.alerte || false;
    await this.loadData();
    this.render();
  },

  async loadData() {
    try {
      const [resProd, resCat, resFourn] = await Promise.all([
        API.produits.getAll({ alerte: this.filterAlerte, search: this.searchTerm }),
        API.produits.getCategories(),
        API.fournisseurs.getAll()
      ]);
      this.list = resProd.produits || [];
      this.categories = resCat.categories || [];
      this.fournisseurs = resFourn.fournisseurs || [];
    } catch (e) {
      console.error('Erreur chargement produits:', e);
    }
  },

  render() {
    const container = document.getElementById('viewProduits');
    if (!container) return;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <!-- BARRE DE COMMANDE -->
        <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; gap: 12px; align-items: center; flex: 1; max-width: 600px;">
            <div class="search-input-wrap">
              <span class="search-icon">${Icons.search}</span>
              <input type="text" class="form-control" placeholder="Rechercher par nom, code-barres, lot..." value="${this.searchTerm}" oninput="Produits.handleSearch(this.value)">
            </div>
            <button class="btn ${this.filterAlerte ? 'btn-danger' : 'btn-secondary'}" onclick="Produits.toggleAlertFilter()">
              ${Icons.alert} ${this.filterAlerte ? 'Toutes les alertes' : 'Filtrer stocks bas'}
            </button>
          </div>

          <div style="display: flex; gap: 10px;">
            <button class="btn btn-primary" onclick="Produits.showModal()">
              ${Icons.plus} Nouveau Produit
            </button>
          </div>
        </div>

        <!-- TABLEAU DES PRODUITS COSMÉTIQUES -->
        <div class="pos-main-card">
          <div style="background: #1e1b4b; color: #ffffff; padding: 10px 16px; font-weight: 700; font-size: 13px; display: flex; justify-content: space-between;">
            <span>CATALOGUE PRODUITS (${this.list.length} articles)</span>
            ${this.filterAlerte ? '<span style="color: #fca5a5;">Affichage des produits sous seuil d\'alerte</span>' : ''}
          </div>
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Code-barres</th>
                  <th>Désignation</th>
                  <th>Catégorie</th>
                  <th>N° Lot & Péremption</th>
                  <th style="text-align: right;">Prix Achat</th>
                  <th style="text-align: right;">Prix Vente</th>
                  <th style="text-align: center;">Stock</th>
                  <th style="text-align: center;">Seuil</th>
                  <th style="text-align: center;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${this.list.length === 0 ? `
                  <tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 40px;">Aucun produit cosmétique trouvé.</td></tr>
                ` : this.list.map(p => `
                  <tr>
                    <td style="font-family: monospace; color: var(--text-muted);">${p.code_barre || '-'}</td>
                    <td><strong>${p.nom}</strong></td>
                    <td><span class="pos-shortcut-badge" style="background: #f1f5f9; color: var(--text-main);">${p.categorie_nom || '-'}</span></td>
                    <td style="font-size: 11px;">
                      <div>Lot : <strong>${p.numero_lot || '-'}</strong></div>
                      ${p.date_peremption ? `<div style="color: #64748b;">Exp : ${p.date_peremption}</div>` : ''}
                    </td>
                    <td style="text-align: right;">${App.formatMoney(p.prix_achat)}</td>
                    <td style="text-align: right; font-weight: bold; color: var(--primary);">${App.formatMoney(p.prix_vente)}</td>
                    <td style="text-align: center;">
                      <span class="stock-badge ${p.quantite_stock <= p.seuil_alerte ? 'stock-low' : 'stock-ok'}">
                        ${p.quantite_stock}
                      </span>
                    </td>
                    <td style="text-align: center; color: var(--text-muted);">${p.seuil_alerte}</td>
                    <td style="text-align: center;">
                      <button onclick="Produits.showModal(${p.id})" class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px; display: inline-flex;">
                        Modifier
                      </button>
                      <button onclick="Produits.deleteProduct(${p.id}, '${p.nom.replace(/'/g, "\\'")}')" class="btn btn-danger" style="padding: 4px 8px; font-size: 11px; display: inline-flex; margin-left: 4px;">
                        ${Icons.trash}
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  handleSearch(term) {
    this.searchTerm = term;
    this.loadData().then(() => this.render());
  },

  toggleAlertFilter() {
    this.filterAlerte = !this.filterAlerte;
    this.loadData().then(() => this.render());
  },

  showModal(prodId = null) {
    const modalEl = document.getElementById('produitModal');
    if (!modalEl) return;

    let prod = null;
    if (prodId) {
      prod = this.list.find(p => p.id === prodId);
    }

    document.getElementById('prodModalTitle').textContent = prod ? 'Modifier le Produit Cosmétique' : 'Nouveau Produit Cosmétique';
    document.getElementById('prodId').value = prod ? prod.id : '';
    document.getElementById('prodCodeBarre').value = prod ? (prod.code_barre || '') : '';
    document.getElementById('prodNom').value = prod ? prod.nom : '';
    document.getElementById('prodPrixAchat').value = prod ? prod.prix_achat : 0;
    document.getElementById('prodPrixVente').value = prod ? prod.prix_vente : '';
    document.getElementById('prodStock').value = prod ? prod.quantite_stock : 0;
    document.getElementById('prodSeuil').value = prod ? prod.seuil_alerte : 5;
    document.getElementById('prodLot').value = prod ? (prod.numero_lot || '') : '';
    document.getElementById('prodPeremption').value = prod ? (prod.date_peremption || '') : '';

    // Catégories
    const catSelect = document.getElementById('prodCategorie');
    if (catSelect) {
      catSelect.innerHTML = '<option value="">-- Sans catégorie --</option>' + 
        this.categories.map(c => `<option value="${c.id}" ${prod && prod.categorie_id === c.id ? 'selected' : ''}>${c.libelle}</option>`).join('');
    }

    // Fournisseurs
    const fournSelect = document.getElementById('prodFournisseur');
    if (fournSelect) {
      fournSelect.innerHTML = '<option value="">-- Sans fournisseur --</option>' + 
        this.fournisseurs.map(f => `<option value="${f.id}" ${prod && prod.fournisseur_id === f.id ? 'selected' : ''}>${f.nom}</option>`).join('');
    }

    modalEl.style.display = 'flex';
  },

  async handleFormSubmit(e) {
    if (e) e.preventDefault();

    const id = document.getElementById('prodId').value;
    const data = {
      code_barre: document.getElementById('prodCodeBarre').value.trim(),
      nom: document.getElementById('prodNom').value.trim(),
      categorie_id: document.getElementById('prodCategorie').value || null,
      fournisseur_id: document.getElementById('prodFournisseur').value || null,
      prix_achat: Number(document.getElementById('prodPrixAchat').value) || 0,
      prix_vente: Number(document.getElementById('prodPrixVente').value) || 0,
      quantite_stock: Number(document.getElementById('prodStock').value) || 0,
      seuil_alerte: Number(document.getElementById('prodSeuil').value) || 5,
      numero_lot: document.getElementById('prodLot').value.trim(),
      date_peremption: document.getElementById('prodPeremption').value || null
    };

    if (!data.nom || data.prix_vente <= 0) {
      App.notify('Champs requis', 'Le nom et le prix de vente sont obligatoires.', 'error');
      return;
    }

    try {
      if (id) {
        await API.produits.update(id, data);
        App.notify('Succès', 'Produit mis à jour avec succès.', 'success');
      } else {
        await API.produits.create(data);
        App.notify('Succès', 'Produit ajouté au catalogue !', 'success');
      }

      document.getElementById('produitModal').style.display = 'none';
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  },

  async deleteProduct(id, nom) {
    if (!confirm(`Êtes-vous sûr de vouloir retirer "${nom}" du catalogue ?`)) return;

    try {
      await API.produits.delete(id);
      App.notify('Supprimé', `Produit "${nom}" retiré.`, 'success');
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  }
};

