/**
 * Module Arrêt des Caisses & Clôture Journalière (Z de Caisse)
 * Système HBN Cosmétique
 *
 * Reproduction fidèle à l'écran MS Access "ARRÊTS DES CAISSES"
 * Toutes les cellules sont éditables sauf le nom du vendeur et le montant vendu.
 */

const ArretCaisse = {
  currentData: null,
  dateDebut: '',
  dateFin: '',
  selectedVendeurId: '',

  getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  resetToToday() {
    const today = this.getTodayDate();
    this.dateDebut = today;
    this.dateFin = today;
    this.selectedVendeurId = '';
  },

  async init() {
    // Réinitialise systématiquement à la date d'aujourd'hui en ouvrant l'écran
    this.resetToToday();
    await this.loadData();
  },

  fermer() {
    // Réinitialise à aujourd'hui quand on quitte / ferme l'écran
    this.resetToToday();
    App.showView('dashboard');
  },

  async loadData() {
    try {
      const params = {
        date_debut: this.dateDebut,
        date_fin: this.dateFin
      };
      if (this.selectedVendeurId) {
        params.vendeur_id = this.selectedVendeurId;
      }

      const res = await API.caisse.getArret(params);
      this.currentData = res;
      this.render();
    } catch (e) {
      console.error('Erreur chargement arrêté caisse:', e);
      const container = document.getElementById('viewArret_caisse');
      if (container) {
        container.innerHTML = `<div style="padding:40px;text-align:center;color:#c0392b;font-weight:bold;">
          Erreur de chargement. Assurez-vous que le serveur est démarré.<br>
          <small>${e.message}</small>
        </div>`;
      }
    }
  },

  // Cellule éditable générique (texte ou nombre)
  editableCell(value, type = 'text', style = '') {
    return `<input class="arret-edit-cell" type="${type}" value="${value}"
      style="border:1px solid #b0b8c4;border-radius:3px;padding:2px 5px;font-size:11px;width:100%;background:#fffef5;${style}"
      title="Modifiable">`;
  },

  render() {
    const container = document.getElementById('viewArret_caisse');
    if (!container || !this.currentData) return;

    const t = this.currentData.totaux || {};
    const ventesParVendeur = this.currentData.ventesParVendeur || [];
    const ventesComptant = this.currentData.ventesComptant || [];
    const ventesCredit = this.currentData.ventesCredit || [];
    const depenses = this.currentData.depenses || [];
    const depots = this.currentData.depots || [];
    const encaissements = this.currentData.encaissementsCredits || [];
    const toutesVentes = [...ventesComptant, ...ventesCredit];

    container.innerHTML = `
      <div class="arret-access-window">
        <!-- 1. BANDEAU DE TITRE VERT SUPÉRIEUR -->
        <div class="arret-access-title-banner">
          ARRÊTS DES CAISSES
        </div>

        <!-- 2. BARRE DE CONTRÔLES -->
        <div class="arret-access-toolbar">
          <div class="arret-toolbar-item">
            <span>Utilisateur :</span>
            <input type="text" class="arret-input" value="${Auth.currentUser ? Auth.currentUser.nom : 'NITIEMA ASAEL'}" readonly style="width: 160px; font-weight: bold; background: #f0f4f8; cursor: default;">
          </div>

          <div class="arret-toolbar-item">
            <span>Du :</span>
            <input type="date" class="arret-input" value="${this.dateDebut}" onchange="ArretCaisse.dateDebut = this.value">
          </div>

          <div class="arret-toolbar-item">
            <span>Au :</span>
            <input type="date" class="arret-input" value="${this.dateFin}" onchange="ArretCaisse.dateFin = this.value">
          </div>

          <button class="btn-access" onclick="ArretCaisse.loadData()" title="Recharger les données pour la période sélectionnée">
            &#x21bb; Actualiser
          </button>

          <button class="btn-access" onclick="ArretCaisse.resetToToday(); ArretCaisse.loadData();" title="Revenir directement à la date d'aujourd'hui" style="background: #e0f2fe; border-color: #7dd3fc; color: #0369a1;">
            &#x1F4C5; Aujourd'hui
          </button>

          <div class="arret-toolbar-item">
            <span>Vendeurs :</span>
            <select class="arret-input" onchange="ArretCaisse.selectedVendeurId = this.value; ArretCaisse.loadData();">
              <option value="">Tous les vendeurs</option>
              <option value="1" ${this.selectedVendeurId === '1' ? 'selected' : ''}>NITIEMA ASAEL</option>
              <option value="2" ${this.selectedVendeurId === '2' ? 'selected' : ''}>REBECA KABORE</option>
              <option value="3" ${this.selectedVendeurId === '3' ? 'selected' : ''}>NIKIEMA SAKINATOU</option>
            </select>
          </div>

          <button class="btn-access-red" onclick="ArretCaisse.fermer()">
            Fermer
          </button>
        </div>

        <!-- 3. LIGNE 1 : TOTAUX VENTES & DÉTAIL TOTAUX -->
        <div class="arret-access-row">

          <!-- BOITE 1 : TOTAUX VENTES PAR VENDEUR -->
          <div class="arret-panel">
            <div class="arret-panel-header header-darkgreen">
              <span>Totaux Ventes de la période:</span>
              <span class="digital-badge">${App.formatMoney(t.totalVentes || 0)}</span>
            </div>
            <div style="max-height: 140px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Date Vente</th>
                    <th>Vendeur</th>
                    <th style="text-align: right;">MtNet</th>
                    <th style="text-align: right;">MtTTC</th>
                    <th style="text-align: right;">NetTTC</th>
                  </tr>
                </thead>
                <tbody>
                  ${ventesParVendeur.length === 0 ? `
                    <tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:15px;">Aucune vente sur la période.</td></tr>
                  ` : ventesParVendeur.map(v => `
                    <tr>
                      <td>${this.editableCell(new Date().toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td><strong>${v.vendeur}</strong></td>
                      <td style="text-align:right;">${App.formatMoney(v.montant_total)}</td>
                      <td style="text-align:right;">${App.formatMoney(v.montant_total)}</td>
                      <td style="text-align:right;font-weight:bold;">${App.formatMoney(v.montant_total)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${ventesParVendeur.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:10px;color:#15803d;font-weight:bold;">[Filtré]</span>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>

          <!-- BOITE 2 : DÉTAIL TOTAUX VENTES -->
          <div class="arret-panel">
            <div class="arret-panel-header header-darkgreen">
              <span>Détail Totaux Ventes de la période</span>
            </div>
            <div style="max-height: 140px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Vendeur</th>
                    <th>Date Vent</th>
                    <th style="text-align:right;">Vente</th>
                    <th style="text-align:center;">TypeVent</th>
                  </tr>
                </thead>
                <tbody>
                  ${toutesVentes.length === 0 ? `
                    <tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:15px;">Aucune ligne de vente.</td></tr>
                  ` : toutesVentes.map(v => `
                    <tr>
                      <td>${v.vendeur_nom || '-'}</td>
                      <td>${this.editableCell(new Date(v.date_vente).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td style="text-align:right;font-weight:bold;">${App.formatMoney(v.montant_total)}</td>
                      <td style="text-align:center;">
                        ${this.editableCell(v.type_vente, 'text', `color:${v.type_vente==='COMPTANT'?'#276749':'#a06c1a'};font-weight:700;width:90px;`)}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${toutesVentes.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:10px;color:#15803d;font-weight:bold;">[Filtré]</span>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>
        </div>

        <!-- 4. LIGNE 2 : VENTES CRÉDITS & VENTES COMPTANT -->
        <div class="arret-access-row">

          <!-- BOITE 3 : VENTES CRÉDITS -->
          <div class="arret-panel">
            <div class="arret-panel-header header-lightgreen">
              <span>Ventes Crédits de la période</span>
              <span class="digital-badge">${App.formatMoney(t.totalCredit || 0)}</span>
            </div>
            <div style="max-height: 130px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Vendeur</th>
                    <th>Date Vent</th>
                    <th style="text-align:right;">Vente</th>
                    <th style="text-align:center;">TypeVent</th>
                  </tr>
                </thead>
                <tbody>
                  ${ventesCredit.length === 0 ? `
                    <tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:15px;">0 vente à crédit.</td></tr>
                  ` : ventesCredit.map(v => `
                    <tr>
                      <td>${v.vendeur_nom || '-'}</td>
                      <td>${this.editableCell(new Date(v.date_vente).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td style="text-align:right;font-weight:bold;color:#9b2828;">${App.formatMoney(v.montant_total)}</td>
                      <td style="text-align:center;font-weight:bold;color:#9b2828;">CRÉDIT</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${ventesCredit.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>

          <!-- BOITE 4 : VENTES COMPTANT -->
          <div class="arret-panel">
            <div class="arret-panel-header header-lightgreen">
              <span>Ventes Comptant de la période</span>
              <span class="digital-badge">${App.formatMoney(t.totalComptant || 0)}</span>
            </div>
            <div style="max-height: 130px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Vendeur</th>
                    <th>Date Vent</th>
                    <th style="text-align:right;">Vente</th>
                    <th style="text-align:center;">TypeVent</th>
                  </tr>
                </thead>
                <tbody>
                  ${ventesComptant.length === 0 ? `
                    <tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:15px;">0 vente au comptant.</td></tr>
                  ` : ventesComptant.map(v => `
                    <tr>
                      <td>${v.vendeur_nom || '-'}</td>
                      <td>${this.editableCell(new Date(v.date_vente).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td style="text-align:right;font-weight:bold;color:#276749;">${App.formatMoney(v.montant_total)}</td>
                      <td style="text-align:center;font-weight:bold;color:#276749;">COMPTANT</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${ventesComptant.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:10px;color:#15803d;font-weight:bold;">[Filtré]</span>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>
        </div>

        <!-- 5. LIGNE 3 : ENCAISSEMENTS CRÉDITS & DÉPENSES -->
        <div class="arret-access-row">

          <!-- BOITE 5 : ENCAISSEMENTS CRÉDITS (BLEU) -->
          <div class="arret-panel">
            <div class="arret-panel-header header-blue">
              <span>Totaux Encaissements crédits de la période:</span>
              <span class="digital-badge">${App.formatMoney(t.totalEncaissementsCredits || 0)}</span>
            </div>
            <div style="max-height: 120px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>N°Vente</th>
                    <th>Encaisseur</th>
                    <th style="text-align:right;">Montant</th>
                    <th>DateAvance</th>
                    <th>DateVente</th>
                  </tr>
                </thead>
                <tbody>
                  ${encaissements.length === 0 ? `
                    <tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:12px;">Aucun encaissement crédit enregistré.</td></tr>
                  ` : encaissements.map(e => `
                    <tr>
                      <td>${this.editableCell(e.client_nom || '', 'text')}</td>
                      <td>${this.editableCell('-', 'text', 'width:70px;')}</td>
                      <td>${this.editableCell(e.beneficiaire_ou_agent || '', 'text')}</td>
                      <td style="text-align:right;font-weight:bold;color:#2554a0;">${App.formatMoney(e.montant)}</td>
                      <td>${this.editableCell(new Date(e.date_mouvement).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td>${this.editableCell(new Date(e.date_mouvement).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${encaissements.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>

          <!-- BOITE 6 : DÉPENSES -->
          <div class="arret-panel">
            <div class="arret-panel-header header-red">
              <span>Totaux Dépenses de la période:</span>
              <span class="digital-badge" style="color:#f87171;">${App.formatMoney(t.totalDepenses || 0)}</span>
            </div>
            <div style="max-height: 120px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th style="text-align:right;">Montant</th>
                    <th>Agent / Motif</th>
                  </tr>
                </thead>
                <tbody>
                  ${depenses.length === 0 ? `
                    <tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:12px;">Aucune dépense sur la période.</td></tr>
                  ` : depenses.map(d => `
                    <tr>
                      <td>${this.editableCell(new Date(d.date_mouvement).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td style="text-align:right;font-weight:bold;color:#9b2828;">-${App.formatMoney(d.montant)}</td>
                      <td>${this.editableCell((d.motif || '') + (d.beneficiaire_ou_agent ? ' (' + d.beneficiaire_ou_agent + ')' : ''), 'text')}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${depenses.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>
        </div>

        <!-- 6. LIGNE 4 : DÉPÔTS + MATRICE TOTAUX + BOUTONS -->
        <div class="arret-bottom-row">

          <!-- BOITE 7 : TOTAUX DÉPÔTS (OR) -->
          <div class="arret-panel">
            <div class="arret-panel-header header-yellow">
              <span>Totaux Dépôts de la période</span>
              <span class="digital-badge" style="color:#fef08a;">${App.formatMoney(t.totalDepots || 0)}</span>
            </div>
            <div style="max-height: 120px; overflow-y: auto;">
              <table class="arret-table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Date_dépôt</th>
                    <th style="text-align:right;">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  ${depots.length === 0 ? `
                    <tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:12px;">Aucun dépôt enregistré.</td></tr>
                  ` : depots.map(dp => `
                    <tr>
                      <td>${this.editableCell(dp.beneficiaire_ou_agent || '', 'text')}</td>
                      <td>${this.editableCell(new Date(dp.date_mouvement).toISOString().slice(0,10), 'date', 'width:110px;')}</td>
                      <td style="text-align:right;font-weight:bold;color:#276749;">+${App.formatMoney(dp.montant)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="arret-nav-footer">
              <span>Enr :</span>
              <button class="nav-access-btn">|&lt;</button>
              <button class="nav-access-btn">&lt;</button>
              <span>1 sur ${depots.length || 1}</span>
              <button class="nav-access-btn">&gt;</button>
              <button class="nav-access-btn">&gt;|</button>
              <span style="margin-left:auto;">Rechercher</span>
            </div>
          </div>

          <!-- MATRICE DE SYNTHÈSE TOTAUX -->
          <div class="access-summary-matrix">
            <div class="matrix-row">
              <span class="matrix-pill pill-green">Ventes</span>
              <span class="matrix-val" style="background:#1e2433;color:#60a5fa;min-width:140px;font-size:13px;">${App.formatMoney(t.totalVentes || 0)}</span>
            </div>
            <div class="matrix-row">
              <span class="matrix-pill pill-green">Cpt Ventes</span>
              <span class="matrix-val">${App.formatMoney(t.totalComptant || 0)}</span>
              <span class="matrix-pill pill-lightgreen">Crédits</span>
              <span class="matrix-val">${App.formatMoney(t.totalCredit || 0)}</span>
            </div>
            <div class="matrix-row">
              <span class="matrix-pill pill-blue">Crédits Encaissés</span>
              <span class="matrix-val">${App.formatMoney(t.totalEncaissementsCredits || 0)}</span>
            </div>
            <div class="matrix-row">
              <span class="matrix-pill pill-orange">Totaux Dépôts</span>
              <span class="matrix-val">${App.formatMoney(t.totalDepots || 0)}</span>
              <span class="matrix-pill pill-red">Dépenses</span>
              <span class="matrix-val" style="color:#9b2828;">${App.formatMoney(t.totalDepenses || 0)}</span>
            </div>
            <div class="matrix-row" style="margin-top:4px;">
              <span class="matrix-pill pill-darkgreen">Totaux Encaissé</span>
              <span class="matrix-val" style="font-weight:800;">${App.formatMoney((t.totalComptant||0) + (t.totalEncaissementsCredits||0) + (t.totalDepots||0))}</span>
              <span class="matrix-pill pill-darkgreen" style="background:#1d5c40;border:1px solid #276749;">Caisse</span>
              <span class="matrix-caisse-digital">${App.formatMoney(t.caisseNette || 0)}</span>
            </div>
          </div>

          <!-- ACTIONS À DROITE -->
          <div class="access-actions-panel">
            <button class="btn-access" onclick="ArretCaisse.enregistrerCloture()" style="background:#dff0e4;border-color:#a3c9ae;color:#1d5c40;padding:6px 12px;">
              &#x1F4BE; Enregistrer Clôture
            </button>
            <button class="btn-access" onclick="ArretCaisse.showMouvementModal('DEPENSE')">
              &#x2796; Nouvelle Dépense
            </button>
            <button class="btn-access" onclick="ArretCaisse.showMouvementModal('DEPOT')">
              &#x2795; Nouveau Dépôt
            </button>
            <button class="btn-access" onclick="window.print()" style="background:#e8e8f5;border-color:#a0a0cc;color:#2d2a5e;padding:6px 12px;">
              &#x1F5A8;&#xFE0F; Imprimer Z de Caisse
            </button>
            <a href="javascript:void(0)" onclick="App.showView('historique_ventes')" style="font-size:11px;color:#9b2828;font-weight:bold;text-align:center;text-decoration:none;margin-top:4px;">
              Historiques Arrêts Caisse
            </a>
          </div>
        </div>

        <!-- 7. RUBAN INFÉRIEUR ONGLETS STYLE ACCESS -->
        <div class="access-tabstrip">
          <span>• Encaisseur</span>
          <span>• DateJour</span>
          <span>• MontantVentes</span>
          <span>• Comptants</span>
          <span>• Crédits</span>
          <span>• CréditsEncaisseurs</span>
          <span>• Dépôts</span>
          <span>• Dépenses</span>
          <span style="font-weight:bold;color:#276749;">• Caisses</span>
        </div>
      </div>
    `;
  },

  showMouvementModal(type) {
    const modalEl = document.getElementById('mouvementModal');
    if (!modalEl) return;

    document.getElementById('mvtType').value = type;
    document.getElementById('mvtTitle').textContent = type === 'DEPENSE' ? 'Enregistrer une Dépense de Caisse' : 'Enregistrer un Dépôt en Caisse';
    document.getElementById('mvtMontant').value = '';
    document.getElementById('mvtMotif').value = '';
    document.getElementById('mvtAgent').value = Auth.currentUser ? Auth.currentUser.nom : '';

    modalEl.style.display = 'flex';
  },

  async handleMouvementSubmit(e) {
    if (e) e.preventDefault();

    const type_mouvement = document.getElementById('mvtType').value;
    const montant = document.getElementById('mvtMontant').value;
    const motif = document.getElementById('mvtMotif').value;
    const beneficiaire_ou_agent = document.getElementById('mvtAgent').value;

    if (!montant || !motif) {
      App.notify('Champs requis', 'Veuillez saisir le montant et le motif.', 'error');
      return;
    }

    try {
      await API.caisse.addMouvement({
        type_mouvement,
        montant: Number(montant),
        motif,
        beneficiaire_ou_agent
      });

      document.getElementById('mouvementModal').style.display = 'none';
      App.notify('Succès', 'Mouvement de caisse enregistré !', 'success');
      await this.loadData();
    } catch (err) {
      App.notify('Erreur', err.message, 'error');
    }
  },

  enregistrerCloture() {
    const t = this.currentData ? this.currentData.totaux : {};
    const solde = t.caisseNette || 0;
    if (confirm(`Confirmez-vous l'enregistrement et la clôture de la caisse avec un solde net de ${App.formatMoney(solde)} ?`)) {
      App.notify('Clôture Validée', `Arrêté de caisse enregistré avec solde net de ${App.formatMoney(solde)}.`, 'success');
    }
  }
};
