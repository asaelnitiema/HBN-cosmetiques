/**
 * Module Gestion des Fournisseurs
 * Système HBN Cosmétique
 */

const Fournisseurs = {
  list: [],

  async init() {
    await this.loadData();
    this.render();
  },

  async loadData() {
    try {
      const res = await API.fournisseurs.getAll();
      this.list = res.fournisseurs || [];
    } catch (e) {
      console.error('Erreur chargement fournisseurs:', e);
    }
  },

  render() {
    const container = document.getElementById('viewFournisseurs');
    if (!container) return;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h2 style="font-size: 18px; font-weight: 700; color: var(--brand-dark);">RÉPERTOIRE FOURNISSEURS</h2>
            <p style="font-size: 12px; color: var(--text-muted);">Gestion des laboratoires et distributeurs partenaires</p>
          </div>
          <button class="btn btn-primary" onclick="Fournisseurs.showModal()">
            ${Icons.plus} Nouveau Fournisseur
          </button>
        </div>

        <div class="pos-main-card">
          <div style="background: #1e1b4b; color: #ffffff; padding: 10px 16px; font-weight: 700; font-size: 13px;">
            FOURNISSEURS (${this.list.length} partenaires)
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Raison Sociale / Nom</th>
                <th>Téléphone</th>
                <th>Adresse / Ville</th>
                <th>Email</th>
                <th style="text-align: center;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${this.list.map(f => `
                <tr>
                  <td><strong>${f.nom}</strong></td>
                  <td>${f.telephone || '-'}</td>
                  <td>${f.adresse || '-'}</td>
                  <td>${f.email || '-'}</td>
                  <td style="text-align: center;">
                    <button class="btn btn-secondary" onclick="Fournisseurs.showModal(${f.id})" style="padding: 4px 10px; font-size: 11px; display: inline-flex;">
                      Modifier
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  showModal(fournId = null) {
    const modalEl = document.getElementById('fournisseurModal');
    if (!modalEl) return;

    let f = null;
    if (fournId) {
      f = this.list.find(item => item.id === fournId);
    }

    document.getElementById('fournId').value = f ? f.id : '';
    document.getElementById('fournNom').value = f ? f.nom : '';
    document.getElementById('fournTel').value = f ? (f.telephone || '') : '';
    document.getElementById('fournAdresse').value = f ? (f.adresse || '') : '';
    document.getElementById('fournEmail').value = f ? (f.email || '') : '';

    modalEl.style.display = 'flex';
  },

  async handleFormSubmit(e) {
    if (e) e.preventDefault();

    const id = document.getElementById('fournId').value;
    const data = {
      nom: document.getElementById('fournNom').value.trim(),
      telephone: document.getElementById('fournTel').value.trim(),
      adresse: document.getElementById('fournAdresse').value.trim(),
      email: document.getElementById('fournEmail').value.trim()
    };

    if (!data.nom) {
      App.notify('Champs requis', 'Le nom du fournisseur est obligatoire.', 'error');
      return;
    }

    try {
      if (id) {
        await API.fournisseurs.update(id, data);
        App.notify('Succès', 'Fiche fournisseur mise à jour.', 'success');
      } else {
        await API.fournisseurs.create(data);
        App.notify('Succès', 'Nouveau fournisseur ajouté.', 'success');
      }

      document.getElementById('fournisseurModal').style.display = 'none';
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  }
};

