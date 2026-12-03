/**
 * Module Gestion des Utilisateurs & Rôles
 * Système HBN Cosmétique
 */

const Utilisateurs = {
  list: [],

  async init() {
    await this.loadData();
    this.render();
  },

  async loadData() {
    try {
      const res = await API.auth.getUsers();
      this.list = res.users || [];
    } catch (e) {
      console.error('Erreur chargement utilisateurs:', e);
    }
  },

  render() {
    const container = document.getElementById('viewUtilisateurs');
    if (!container) return;

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h2 style="font-size: 18px; font-weight: 700; color: var(--brand-dark);">GESTION DES UTILISATEURS & DROITS D'ACCÈS</h2>
            <p style="font-size: 12px; color: var(--text-muted);">Comptes Administrateurs & Caissiers / Vendeurs</p>
          </div>
          <button class="btn btn-primary" onclick="Utilisateurs.showModal()">
            ${Icons.plus} Nouvel Utilisateur
          </button>
        </div>

        <div class="pos-main-card">
          <div style="background: #1e1b4b; color: #ffffff; padding: 10px 16px; font-weight: 700; font-size: 13px;">
            COMPTES UTILISATEURS (${this.list.length} comptes)
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Nom d'utilisateur</th>
                <th style="text-align: center;">Rôle Attribué</th>
                <th style="text-align: center;">Statut du Compte</th>
                <th>Date de Création</th>
                <th style="text-align: center;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${this.list.map(u => `
                <tr>
                  <td><strong>${u.nom}</strong></td>
                  <td style="text-align: center;">
                    <span class="user-role-pill role-${u.role.toLowerCase()}">${u.role}</span>
                  </td>
                  <td style="text-align: center;">
                    <span class="stock-badge ${u.actif ? 'stock-ok' : 'stock-low'}">
                      ${u.actif ? 'ACTIF' : 'DÉSACTIVÉ'}
                    </span>
                  </td>
                  <td style="color: var(--text-muted); font-size: 12px;">${u.date_creation || '-'}</td>
                  <td style="text-align: center;">
                    <button class="btn btn-secondary" onclick="Utilisateurs.toggleActive(${u.id}, ${u.actif ? 0 : 1})" style="padding: 4px 10px; font-size: 11px; display: inline-flex;">
                      ${u.actif ? 'Désactiver' : 'Activer'}
                    </button>
                    <button class="btn" onclick="Utilisateurs.deleteUser(${u.id}, '${u.nom.replace(/'/g, "\\'")}')" style="padding: 4px 10px; font-size: 11px; display: inline-flex; background: #dc2626; color: #fff; border: none; margin-left: 6px; cursor: pointer; border-radius: 4px;">
                      🗑 Supprimer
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

  showModal() {
    const modalEl = document.getElementById('userModal');
    if (!modalEl) return;

    document.getElementById('userNom').value = '';
    document.getElementById('userMdp').value = '';
    document.getElementById('userRole').value = 'VENDEUR';

    modalEl.style.display = 'flex';
  },

  async handleFormSubmit(e) {
    if (e) e.preventDefault();

    const nom = document.getElementById('userNom').value.trim();
    const motDePasse = document.getElementById('userMdp').value.trim();
    const role = document.getElementById('userRole').value;

    if (!nom || !motDePasse) {
      App.notify('Champs requis', 'Le nom et le mot de passe sont obligatoires.', 'error');
      return;
    }

    try {
      await API.auth.createUser({ nom, motDePasse, role });
      App.notify('Succès', `Compte utilisateur "${nom}" créé.`, 'success');
      document.getElementById('userModal').style.display = 'none';
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  },

  async toggleActive(id, newStatus) {
    try {
      await API.auth.updateUser(id, { actif: newStatus });
      App.notify('Succès', 'Statut du compte mis à jour.', 'success');
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  },

  async deleteUser(id, nom) {
    // Empêcher la suppression de son propre compte
    if (Auth.currentUser && Auth.currentUser.id === id) {
      App.notify('Interdit', 'Vous ne pouvez pas supprimer votre propre compte pendant que vous êtes connecté.', 'error');
      return;
    }

    const confirmed = confirm(`⚠️ ATTENTION !\n\nÊtes-vous sûr de vouloir supprimer définitivement le compte de "${nom}" ?\n\nCette action est irréversible.`);
    if (!confirmed) return;

    try {
      await API.auth.deleteUser(id);
      App.notify('Succès', `Le compte "${nom}" a été supprimé définitivement.`, 'success');
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  }
};

