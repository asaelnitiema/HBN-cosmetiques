/**
 * Module Achats & Réapprovisionnement Fournisseurs
 * Système HBN Cosmétique
 */

const Achats = {
  achatsList: [],
  fournisseurs: [],
  produits: [],
  currentLines: [],

  async init() {
    await this.loadData();
    this.render();
  },

  async loadData() {
    try {
      const [resAchats, resFourn, resProd] = await Promise.all([
        API.achats.getAll(),
        API.fournisseurs.getAll(),
        API.produits.getAll()
      ]);
      this.achatsList = resAchats.achats || [];
      this.fournisseurs = resFourn.fournisseurs || [];
      this.produits = resProd.produits || [];
    } catch (e) {
      console.error('Erreur chargement achats:', e);
    }
  },

  render() {
    const container = document.getElementById('viewAchats');
    if (!container) return;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <!-- BARRE ACTION -->
        <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h2 style="font-size: 18px; font-weight: 700; color: var(--brand-dark);">GESTION DES ACHATS FOURNISSEURS</h2>
            <p style="font-size: 12px; color: var(--text-muted);">Réapprovisionnement et entrées en stock</p>
          </div>
          <button class="btn btn-primary" onclick="Achats.showNewAchatModal()">
            ${Icons.plus} Enregistrer un Achat (Entrée Stock)
          </button>
        </div>

        <!-- TABLEAU HISTORIQUE DES ACHATS -->
        <div class="pos-main-card">
          <div style="background: #1e1b4b; color: #ffffff; padding: 10px 16px; font-weight: 700; font-size: 13px;">
            HISTORIQUE DES COMMANDES FOURNISSEURS (${this.achatsList.length} achats enregistrés)
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>N° Commande</th>
                <th>Date & Heure</th>
                <th>Fournisseur</th>
                <th>Enregistré Par</th>
                <th style="text-align: right;">Montant Total</th>
                <th style="text-align: center;">Statut</th>
              </tr>
            </thead>
            <tbody>
              ${this.achatsList.length === 0 ? `
                <tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px;">Aucun achat enregistré.</td></tr>
              ` : this.achatsList.map(a => `
                <tr>
                  <td style="font-family: monospace; font-weight: bold;">${a.numero_achat}</td>
                  <td>${new Date(a.date_achat).toLocaleString('fr-FR')}</td>
                  <td><strong>${a.fournisseur_nom || 'Fournisseur Inconnu'}</strong></td>
                  <td>${a.utilisateur_nom || '-'}</td>
                  <td style="text-align: right; font-weight: bold; color: var(--primary);">${App.formatMoney(a.montant_total)}</td>
                  <td style="text-align: center;"><span class="stock-badge stock-ok">${a.statut}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  showNewAchatModal() {
    const modalEl = document.getElementById('achatModal');
    if (!modalEl) return;

    this.currentLines = [];
    this.renderAchatModalLines();

    // Fournisseurs
    const select = document.getElementById('achatFournisseurSelect');
    if (select) {
      select.innerHTML = '<option value="">-- Sélectionner un Fournisseur --</option>' +
        this.fournisseurs.map(f => `<option value="${f.id}">${f.nom}</option>`).join('');
    }

    // Sélecteur produit pour ajout
    const prodSelect = document.getElementById('achatAddProdSelect');
    if (prodSelect) {
      prodSelect.innerHTML = '<option value="">-- Choisir un produit cosmétique --</option>' +
        this.produits.map(p => `<option value="${p.id}" data-prix="${p.prix_achat}">${p.nom} (Stock actuel: ${p.quantite_stock})</option>`).join('');
    }

    modalEl.style.display = 'flex';
  },

  addLineToAchat() {
    const prodSelect = document.getElementById('achatAddProdSelect');
    const qteInput = document.getElementById('achatAddQte');
    const prixInput = document.getElementById('achatAddPrix');

    const prodId = Number(prodSelect?.value);
    const qte = Number(qteInput?.value);
    const prix = Number(prixInput?.value);

    if (!prodId || qte <= 0 || prix < 0) {
      App.notify('Attention', 'Veuillez sélectionner un produit, une quantité et un prix d\'achat valide.', 'warning');
      return;
    }

    const produit = this.produits.find(p => p.id === prodId);
    if (!produit) return;

    this.currentLines.push({
      produit_id: produit.id,
      nom: produit.nom,
      quantite: qte,
      prix_achat_unitaire: prix,
      prix_total: qte * prix
    });

    prodSelect.value = '';
    qteInput.value = '1';
    prixInput.value = '';
    this.renderAchatModalLines();
  },

  renderAchatModalLines() {
    const tbody = document.getElementById('achatModalLinesTbody');
    const totalEl = document.getElementById('achatModalTotal');
    if (!tbody) return;

    const total = this.currentLines.reduce((sum, l) => sum + l.prix_total, 0);

    tbody.innerHTML = this.currentLines.length === 0 ? `
      <tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">Aucun article ajouté à cette commande.</td></tr>
    ` : this.currentLines.map((l, idx) => `
      <tr>
        <td><strong>${l.nom}</strong></td>
        <td style="text-align: center;">${l.quantite}</td>
        <td style="text-align: right;">${App.formatMoney(l.prix_achat_unitaire)}</td>
        <td style="text-align: right; font-weight: bold;">${App.formatMoney(l.prix_total)}</td>
        <td style="text-align: center;">
          <button onclick="Achats.currentLines.splice(${idx}, 1); Achats.renderAchatModalLines();" style="background: none; border: none; color: #ef4444; cursor: pointer;">
            ${Icons.trash}
          </button>
        </td>
      </tr>
    `).join('');

    if (totalEl) {
      totalEl.textContent = App.formatMoney(total);
    }
  },

  async handleAchatSubmit(e) {
    if (e) e.preventDefault();

    const fournisseur_id = document.getElementById('achatFournisseurSelect')?.value;
    if (this.currentLines.length === 0) {
      App.notify('Erreur', 'Veuillez ajouter au moins un produit à la commande.', 'error');
      return;
    }

    const payload = {
      utilisateur_id: Auth.currentUser ? Auth.currentUser.id : 1,
      fournisseur_id: fournisseur_id ? Number(fournisseur_id) : null,
      lignes: this.currentLines
    };

    try {
      const res = await API.achats.create(payload);
      App.notify('Achat Enregistré !', 'Les stocks des produits ont été incrémentés.', 'success');
      document.getElementById('achatModal').style.display = 'none';
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  }
};

