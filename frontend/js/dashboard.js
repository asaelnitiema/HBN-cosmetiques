/**
 * Module Tableau de Bord Principal - HBN Cosmétique
 * Design avec Logo Central et Tableaux d'Activités Alentours
 */

const Dashboard = {
  async render() {
    const container = document.getElementById('viewDashboard');
    if (!container) return;

    try {
      const res = await API.rapports.getDashboard();
      const stats = res.stats || {};
      const ventesJour = stats.ventesAujourdhui || {};
      const valo = stats.valorisationStock || {};
      const dernieresVentes = stats.dernieresVentes || [];
      const alertes = stats.produitsEnAlerte || [];
      const topProd = stats.topProduits || [];
      const isAdmin = Auth.isAdmin();
      const userName = Auth.currentUser ? Auth.currentUser.nom : 'Utilisateur';
      const userRole = Auth.currentUser ? Auth.currentUser.role : 'VENDEUR';

      container.innerHTML = `
        <div class="dash-wrapper">
          <!-- 1. EN-TÊTE SUPÉRIEUR & SALUTATION -->
          <div class="dash-header-card">
            <div class="dash-welcome-info">
              <div class="dash-welcome-avatar">
                <img src="assets/logo_blanc.png" alt="HBN" style="width: 44px; height: 44px; object-fit: contain;">
              </div>
              <div>
                <div class="dash-welcome-title">
                  Bonjour, <strong>${userName}</strong>
                  <span class="dash-role-badge ${isAdmin ? 'badge-admin' : 'badge-vendeur'}">${userRole}</span>
                </div>
                <div class="dash-welcome-subtitle">
                  Session active • HBN Cosmétique • Tél : 65 91 70 35
                </div>
              </div>
            </div>

            <div class="dash-header-actions">
              <button class="dash-pos-btn" onclick="App.showView('pos')">
                <span style="font-size: 16px;">🛒</span>
                <span>Ouvrir la Caisse (POS)</span>
              </button>
            </div>
          </div>

          <!-- 2. BANDEAU DE 4 INDICATEURS CLÉS (KPI) -->
          <div class="dash-kpi-grid">
            <!-- Ventes du jour -->
            <div class="dash-kpi-card kpi-blue">
              <div class="kpi-head">
                <span class="kpi-title">Ventes Aujourd'hui</span>
                <span class="kpi-icon-circle blue">💰</span>
              </div>
              <div class="kpi-value text-blue">${App.formatMoney(ventesJour.total_ventes || 0)}</div>
              <div class="kpi-meta">
                <span><strong>${ventesJour.nb_ventes || 0}</strong> vente(s) • Comptant: ${App.formatMoney(ventesJour.total_comptant || 0)}</span>
              </div>
            </div>

            <!-- Alertes de stock -->
            <div class="dash-kpi-card ${stats.alertesStock > 0 ? 'kpi-amber' : 'kpi-green'}" onclick="${isAdmin ? "App.showView('produits', { alerte: true })" : ''}" style="${isAdmin ? 'cursor: pointer;' : ''}">
              <div class="kpi-head">
                <span class="kpi-title">Alertes Stock</span>
                <span class="kpi-icon-circle ${stats.alertesStock > 0 ? 'amber' : 'green'}">
                  ${stats.alertesStock > 0 ? '⚠️' : '✅'}
                </span>
              </div>
              <div class="kpi-value ${stats.alertesStock > 0 ? 'text-amber' : 'text-green'}">
                ${stats.alertesStock || 0} produit(s)
              </div>
              <div class="kpi-meta">
                <span>${stats.alertesStock > 0 ? 'Réapprovisionnement nécessaire' : 'Tous les stocks sont suffisants'}</span>
              </div>
            </div>

            <!-- Valeur du stock -->
            <div class="dash-kpi-card kpi-gold" onclick="${isAdmin ? "App.showView('produits')" : ''}" style="${isAdmin ? 'cursor: pointer;' : ''}">
              <div class="kpi-head">
                <span class="kpi-title">Valeur du Stock</span>
                <span class="kpi-icon-circle gold">📦</span>
              </div>
              <div class="kpi-value text-gold">${App.formatMoney(valo.valeur_vente || 0)}</div>
              <div class="kpi-meta">
                <span><strong>${valo.total_unites || 0}</strong> cosmétiques en magasin</span>
              </div>
            </div>

            <!-- Crédits clients -->
            <div class="dash-kpi-card kpi-purple" onclick="${isAdmin ? "App.showView('clients')" : ''}" style="${isAdmin ? 'cursor: pointer;' : ''}">
              <div class="kpi-head">
                <span class="kpi-title">Crédits Clients</span>
                <span class="kpi-icon-circle purple">👥</span>
              </div>
              <div class="kpi-value text-purple">${App.formatMoney(stats.totalCreditsClients || 0)}</div>
              <div class="kpi-meta">
                <span><strong>${stats.totalClients || 0}</strong> client(s) enregistrés</span>
              </div>
            </div>
          </div>

          <!-- 3. DISPOSITION MAJEURE : LOGO AU CENTRE ENTOURÉ PAR LES TABLEAUX -->
          <div class="dash-center-layout">

            <!-- ==================== COLONNE GAUCHE : JOURNAL DES VENTES & ACCÈS CAISSE ==================== -->
            <div class="dash-side-col">
              <!-- Tableau des dernières ventes du jour -->
              <div class="dash-panel-card">
                <div class="dash-panel-head">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 16px;">🧾</span>
                    <span style="font-weight: 700; color: #1f2937;">Journal des Ventes du Jour</span>
                  </div>
                  ${isAdmin ? `
                    <a href="javascript:void(0)" onclick="App.showView('historique_ventes')" class="dash-panel-link">
                      Voir tout →
                    </a>
                  ` : ''}
                </div>

                <div class="dash-panel-body" style="padding: 8px 12px;">
                  ${dernieresVentes.length === 0 ? `
                    <div class="dash-empty-state">
                      <span style="font-size: 26px;">🛍️</span>
                      <p style="margin-top: 6px; font-size: 12px; color: #6b7280;">Aucune vente enregistrée aujourd'hui.</p>
                    </div>
                  ` : `
                    <table class="dash-table">
                      <thead>
                        <tr>
                          <th>N° Vente</th>
                          <th>Vendeur</th>
                          <th style="text-align: center;">Mode</th>
                          <th style="text-align: right;">Montant</th>
                          <th style="text-align: center;">Ticket</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${dernieresVentes.map(v => `
                          <tr>
                            <td style="font-family: monospace; font-weight: 600; color: #4b5563; font-size: 11px;">${v.numero_vente}</td>
                            <td><strong style="color: #1f2937;">${v.vendeur_nom || '-'}</strong></td>
                            <td style="text-align: center;">
                              <span class="dash-tag ${v.type_vente === 'COMPTANT' ? 'tag-green' : 'tag-amber'}">
                                ${v.type_vente}
                              </span>
                            </td>
                            <td style="text-align: right; font-weight: 700; color: #1f2937;">
                              ${App.formatMoney(v.montant_total)}
                            </td>
                            <td style="text-align: center;">
                              <button onclick="App.reimprimerVente(${v.id})" class="dash-btn-sm" title="Réimprimer ticket">
                                🖨️
                              </button>
                            </td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  `}
                </div>
              </div>

              <!-- Raccourcis Caisse & Ventes -->
              <div class="dash-panel-card">
                <div class="dash-panel-head">
                  <span style="font-weight: 700; color: #1f2937; font-size: 12px;">⚡ Raccourcis Ventes & Caisse</span>
                </div>
                <div style="padding: 10px 14px; display: flex; flex-direction: column; gap: 8px;">
                  <button class="btn btn-secondary" onclick="App.showView('pos')" style="justify-content: flex-start; padding: 8px 12px; font-size: 12px;">
                    🛒 <strong>Caisse / Nouvelle Vente</strong> (Scanner & Encaisser)
                  </button>
                  ${isAdmin ? `
                    <button class="btn btn-secondary" onclick="App.showView('arret_caisse')" style="justify-content: flex-start; padding: 8px 12px; font-size: 12px;">
                      📊 <strong>Arrêt des Caisses</strong> (Z de caisse & Bilan clôture)
                    </button>
                    <button class="btn btn-secondary" onclick="App.showView('clients')" style="justify-content: flex-start; padding: 8px 12px; font-size: 12px;">
                      👥 <strong>Clients & Crédits</strong> (Règlements & Dettes)
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>

            <!-- ==================== COLONNE CENTRALE : LOGO HBN COSMÉTIQUE ==================== -->
            <div class="dash-center-card">
              <!-- Halo & Logo officiel -->
              <div class="dash-center-halo">
                <img src="assets/logo_blanc.png" alt="HBN Cosmétique" class="dash-center-logo">
              </div>

              <!-- Titres & Marque -->
              <div class="dash-center-brand-title">HBN COSMÉTIQUE</div>
              <div class="dash-center-brand-tagline">BEAUTÉ & SOINS AUTHENTIQUES</div>
              <div class="dash-center-contact">
                Gestion Commerciale & Point de Vente<br>
                <strong>📞 Tél Boutique : 65 91 70 35</strong>
              </div>

              <!-- Synthèse de caisse centrale en direct -->
              <div class="dash-center-status-box">
                <div class="dash-center-status-row">
                  <span class="dash-center-status-label">État du Système :</span>
                  <span class="dash-center-status-val" style="color: #15803d;">🟢 Opérationnel</span>
                </div>
                <div class="dash-center-status-row">
                  <span class="dash-center-status-label">Ventes Comptant :</span>
                  <span class="dash-center-status-val" style="color: #1e3a8a;">${App.formatMoney(ventesJour.total_comptant || 0)}</span>
                </div>
                <div class="dash-center-status-row">
                  <span class="dash-center-status-label">Ventes à Crédit :</span>
                  <span class="dash-center-status-val" style="color: #b45309;">${App.formatMoney(ventesJour.total_credit || 0)}</span>
                </div>
                <div class="dash-center-status-row" style="padding-top: 4px; border-top: 1px dashed #cbd5e1;">
                  <span class="dash-center-status-label" style="font-weight: 700;">Transactions Jour :</span>
                  <span class="dash-center-status-val" style="font-size: 13px;">${ventesJour.nb_ventes || 0} vente(s)</span>
                </div>
              </div>

              <!-- Grand bouton central d'encaissement -->
              <button class="dash-center-main-btn" onclick="App.showView('pos')">
                <span>🛒</span>
                <span>ENCAISSER UN CLIENT (POS)</span>
              </button>

              <!-- Liens secondaires sous le logo -->
              ${isAdmin ? `
                <div class="dash-center-sub-links">
                  <a href="javascript:void(0)" onclick="App.showView('arret_caisse')" class="dash-center-sub-btn">
                    📊 Arrêt Caisse
                  </a>
                  <a href="javascript:void(0)" onclick="App.showView('produits')" class="dash-center-sub-btn">
                    📦 Stocks
                  </a>
                  <a href="javascript:void(0)" onclick="App.showView('achats')" class="dash-center-sub-btn">
                    🚚 Achats
                  </a>
                </div>
              ` : ''}
            </div>

            <!-- ==================== COLONNE DROITE : ALERTES STOCKS & TOP PRODUITS ==================== -->
            <div class="dash-side-col">
              <!-- Tableau des alertes de réapprovisionnement -->
              <div class="dash-panel-card">
                <div class="dash-panel-head">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 16px;">⚠️</span>
                    <span style="font-weight: 700; color: #1f2937;">Alertes de Stock & Ruptures</span>
                  </div>
                  ${isAdmin ? `
                    <a href="javascript:void(0)" onclick="App.showView('produits', { alerte: true })" class="dash-panel-link">
                      Gérer →
                    </a>
                  ` : ''}
                </div>

                <div class="dash-panel-body" style="padding: 10px 12px;">
                  ${alertes.length === 0 ? `
                    <div class="dash-empty-state">
                      <span style="font-size: 26px;">🎉</span>
                      <p style="margin-top: 6px; font-size: 12px; color: #059669; font-weight: 600;">
                        Tous les cosmétiques sont bien approvisionnés.
                      </p>
                    </div>
                  ` : `
                    <div style="display: flex; flex-direction: column; gap: 6px;">
                      ${alertes.map(p => `
                        <div class="dash-alert-row" style="padding: 6px 8px;">
                          <div style="flex: 1;">
                            <div style="font-weight: 600; font-size: 12px; color: #1f2937;">${p.nom}</div>
                            <div style="font-size: 10px; color: #6b7280;">Prix : ${App.formatMoney(p.prix_vente)}</div>
                          </div>
                          <div style="text-align: right;">
                            <span class="dash-stock-badge ${p.quantite_stock === 0 ? 'badge-rupture' : 'badge-alerte'}">
                              ${p.quantite_stock === 0 ? 'Rupture' : p.quantite_stock + ' en stock'}
                            </span>
                            <div style="font-size: 10px; color: #9ca3af; margin-top: 1px;">Seuil : ${p.seuil_alerte}</div>
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              </div>

              <!-- Top 5 des cosmétiques vendus -->
              <div class="dash-panel-card">
                <div class="dash-panel-head">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 16px;">🏆</span>
                    <span style="font-weight: 700; color: #1f2937;">Top Cosmétiques Vendus</span>
                  </div>
                </div>

                <div class="dash-panel-body" style="padding: 10px 12px;">
                  ${topProd.length === 0 ? `
                    <p style="color: #9ca3af; font-size: 12px; text-align: center; padding: 12px 0;">
                      Pas encore de classement des ventes.
                    </p>
                  ` : `
                    <div style="display: flex; flex-direction: column; gap: 6px;">
                      ${topProd.map((tp, idx) => `
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; padding: 5px 8px; background: #f8fafc; border-radius: 4px; border: 1px solid #e2e8f0;">
                          <div>
                            <strong style="color: #7c5cbf; margin-right: 4px;">#${idx + 1}</strong>
                            <span style="color: #1f2937; font-weight: 600;">${tp.nom}</span>
                          </div>
                          <div style="text-align: right;">
                            <span style="font-weight: 700; color: #276749;">${tp.quantite_vendue} vendus</span>
                            <span style="font-size: 10px; color: #6b7280; margin-left: 6px;">(${App.formatMoney(tp.chiffre_affaires)})</span>
                          </div>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              </div>
            </div>

          </div>
        </div>
      `;
    } catch (e) {
      console.error('Erreur Dashboard render:', e);
      container.innerHTML = `<div style="color: #c0392b; padding: 20px;">Erreur de chargement du tableau de bord : ${e.message}</div>`;
    }
  }
};
