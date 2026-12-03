/**
 * Module Gestion des Clients & Créances
 * Système HBN Cosmétique
 */

const Clients = {
  list: [],

  async init() {
    await this.loadData();
    this.render();
  },

  async loadData() {
    try {
      const res = await API.clients.getAll();
      this.list = res.clients || [];
    } catch (e) {
      console.error('Erreur chargement clients:', e);
    }
  },

  render() {
    const container = document.getElementById('viewClients');
    if (!container) return;

    const totalDettes = this.list.reduce((sum, c) => sum + (c.solde_credit || 0), 0);

    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h2 style="font-size: 18px; font-weight: 700; color: var(--brand-dark);">FICHIER CLIENTS & CRÉANCES</h2>
            <p style="font-size: 12px; color: var(--text-muted);">Total des créances à recouvrer : <strong style="color: #dc2626;">${App.formatMoney(totalDettes)}</strong></p>
          </div>
          <button class="btn btn-primary" onclick="Clients.showModal()">
            ${Icons.plus} Nouveau Client
          </button>
        </div>

        <div class="pos-main-card">
          <div style="background: #1e1b4b; color: #ffffff; padding: 10px 16px; font-weight: 700; font-size: 13px;">
            LISTE DES CLIENTS (${this.list.length} clients)
          </div>
          <table class="data-table">
            <thead>
              <tr>
                <th>Nom & Prénom</th>
                <th>Téléphone</th>
                <th style="text-align: right;">Créance / Dette en cours</th>
                <th style="text-align: center;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${this.list.map(c => `
                <tr>
                  <td><strong>${c.nom}</strong></td>
                  <td>${c.telephone || '-'}</td>
                  <td style="text-align: right; font-weight: bold; color: ${c.solde_credit > 0 ? '#dc2626' : '#16a34a'};">
                    ${App.formatMoney(c.solde_credit || 0)}
                  </td>
                  <td style="text-align: center;">
                    ${c.solde_credit > 0 ? `
                      <button class="btn btn-success" onclick="Clients.showReglementModal(${c.id}, '${c.nom.replace(/'/g, "\\'")}', ${c.solde_credit})" style="padding: 4px 10px; font-size: 11px; display: inline-flex;">
                        Régler Créance
                      </button>
                    ` : ''}
                    <button class="btn btn-secondary" onclick="Clients.showModal(${c.id})" style="padding: 4px 10px; font-size: 11px; display: inline-flex;">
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

  showModal(clientId = null) {
    const modalEl = document.getElementById('clientModal');
    if (!modalEl) return;

    let c = null;
    if (clientId) {
      c = this.list.find(item => item.id === clientId);
    }

    document.getElementById('clientId').value = c ? c.id : '';
    document.getElementById('clientNom').value = c ? c.nom : '';
    document.getElementById('clientTel').value = c ? (c.telephone || '') : '';
    document.getElementById('clientDette').value = c ? c.solde_credit : 0;

    modalEl.style.display = 'flex';
  },

  async handleFormSubmit(e) {
    if (e) e.preventDefault();

    const id = document.getElementById('clientId').value;
    const nom = document.getElementById('clientNom').value.trim();
    const telephone = document.getElementById('clientTel').value.trim();
    const solde_credit = Number(document.getElementById('clientDette').value) || 0;

    if (!nom) {
      App.notify('Champs requis', 'Le nom du client est obligatoire.', 'error');
      return;
    }

    try {
      if (id) {
        await API.clients.update(id, { nom, telephone, solde_credit });
        App.notify('Succès', 'Fiche client mise à jour.', 'success');
      } else {
        await API.clients.create({ nom, telephone, solde_credit });
        App.notify('Succès', 'Nouveau client enregistré.', 'success');
      }

      document.getElementById('clientModal').style.display = 'none';
      await this.loadData();
      this.render();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  },

  showReglementModal(clientId, nom, montantMax) {
    const montant = prompt(`Montant réglé par le client "${nom}" (Dette max: ${App.formatMoney(montantMax)}) :`, montantMax);
    if (!montant) return;

    const mnt = Number(montant);
    if (isNaN(mnt) || mnt <= 0) {
      alert('Montant invalide.');
      return;
    }

    API.caisse.addMouvement({
      type_mouvement: 'ENCAISSEMENT_CREDIT',
      montant: mnt,
      motif: `Règlement créance client : ${nom}`,
      beneficiaire_ou_agent: Auth.currentUser ? Auth.currentUser.nom : '',
      client_id: clientId
    }).then(() => {
      App.notify('Paiement Validé', `Créance de ${nom} déduite de ${App.formatMoney(mnt)}.`, 'success');
      this.loadData().then(() => this.render());
    }).catch(err => {
      App.notify('Erreur', err.message, 'error');
    });
  }
};

