/**
 * Contrôleur Principal de l'Application Frontend (SPA)
 * Système HBN Cosmétique
 */

const App = {
  currentView: 'dashboard',

  init() {
    this.startClock();
    Auth.init();
    this.setupNavigation();
  },

  startClock() {
    const clockEl = document.getElementById('liveClock');
    const update = () => {
      const now = new Date();
      if (clockEl) {
        clockEl.textContent = now.toLocaleDateString('fr-FR', {
          weekday: 'short',
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        }) + ' • ' + now.toLocaleTimeString('fr-FR');
      }
    };
    update();
    setInterval(update, 1000);
  },

  setupNavigation() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view) {
          this.showView(view);
        }
      });
    });
  },

  showView(viewName, options = {}) {
    // ── Contrôle de connexion obligatoire ─────────────────────────────────
    if (!Auth.currentUser) {
      Auth.showLoginModal();
      return;
    }

    // ── Contrôle d'accès par rôle ──────────────────────────────────────────
    if (!Auth.canAccess(viewName)) {
      App.notify(
        '⛔ Accès refusé',
        `Le module "${viewName}" est réservé aux administrateurs. Contactez NITIEMA ASAEL.`,
        'error'
      );
      // Rediriger silencieusement sur le POS
      viewName = 'pos';
    }
    // ───────────────────────────────────────────────────────────────────────

    // Si on quitte l'arrêt de caisse pour aller sur une autre vue, réinitialiser la date au jour présent
    if (this.currentView === 'arret_caisse' && viewName !== 'arret_caisse') {
      if (typeof ArretCaisse !== 'undefined' && ArretCaisse.resetToToday) {
        ArretCaisse.resetToToday();
      }
    }

    this.currentView = viewName;

    // Mise à jour de l'onglet actif
    document.querySelectorAll('.nav-tab').forEach(btn => {
      if (btn.getAttribute('data-view') === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Masquage de toutes les vues
    document.querySelectorAll('.app-view').forEach(viewEl => {
      viewEl.style.display = 'none';
    });

    // Affichage de la vue demandée
    const targetEl = document.getElementById(`view${this.capitalize(viewName)}`);
    if (targetEl) {
      targetEl.style.display = 'block';
    }

    // Chargement dynamique du module
    switch (viewName) {
      case 'dashboard':
        Dashboard.render();
        break;
      case 'pos':
        POS.init();
        break;
      case 'arret_caisse':
        ArretCaisse.init();
        break;
      case 'produits':
        Produits.init(options);
        break;
      case 'achats':
        Achats.init();
        break;
      case 'clients':
        Clients.init();
        break;
      case 'fournisseurs':
        Fournisseurs.init();
        break;
      case 'utilisateurs':
        Utilisateurs.init();
        break;
      case 'historique_ventes':
        this.renderHistoriqueVentes();
        break;
    }
  },

  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  },

  formatMoney(amount) {
    const val = Math.round(Number(amount) || 0);
    return val.toLocaleString('fr-FR') + ' F';
  },

  notify(title, message, type = 'info') {
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '24px';
    toast.style.right = '24px';
    toast.style.padding = '14px 20px';
    toast.style.borderRadius = '8px';
    toast.style.boxShadow = '0 10px 15px -3px rgba(0,0,0,0.2)';
    toast.style.color = '#ffffff';
    toast.style.fontSize = '14px';
    toast.style.fontWeight = '600';
    toast.style.zIndex = '9999';
    toast.style.transition = 'all 0.3s ease';
    toast.style.maxWidth = '360px';

    if (type === 'success') toast.style.background = '#10b981';
    else if (type === 'error') toast.style.background = '#ef4444';
    else if (type === 'warning') toast.style.background = '#f59e0b';
    else toast.style.background = '#3b82f6';

    toast.innerHTML = `<div><strong>${title}</strong></div><div style="font-size: 12px; margin-top: 2px; font-weight: normal;">${message}</div>`;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  async reimprimerVente(venteId) {
    try {
      const res = await API.ventes.getById(venteId);
      if (res.success && res.vente) {
        POS.showReceiptModal({
          ...res.vente,
          articles: res.lignes
        });
      }
    } catch (e) {
      this.notify('Erreur', e.message, 'error');
    }
  },

  async renderHistoriqueVentes() {
    const container = document.getElementById('viewHistorique_ventes');
    if (!container) return;

    try {
      const res = await API.ventes.getAll();
      const ventes = res.ventes || [];

      container.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="background: #ffffff; padding: 14px 20px; border-radius: 8px; border: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
            <h2 style="font-size: 18px; font-weight: 700; color: var(--brand-dark);">JOURNAL COMPLET DES VENTES</h2>
            <div>Total : ${ventes.length} transaction(s)</div>
          </div>

          <div class="pos-main-card">
            <table class="data-table">
              <thead>
                <tr>
                  <th>N° Vente</th>
                  <th>Date & Heure</th>
                  <th>Vendeur</th>
                  <th>Client</th>
                  <th style="text-align: center;">Mode</th>
                  <th style="text-align: right;">Montant Total</th>
                  <th style="text-align: center;">Statut</th>
                  <th style="text-align: center;">Ticket</th>
                </tr>
              </thead>
              <tbody>
                ${ventes.length === 0 ? `
                  <tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">Aucune vente enregistrée.</td></tr>
                ` : ventes.map(v => `
                  <tr>
                    <td style="font-family: monospace; font-weight: bold;">${v.numero_vente}</td>
                    <td>${new Date(v.date_vente).toLocaleString('fr-FR')}</td>
                    <td>${v.vendeur_nom || '-'}</td>
                    <td>${v.client_nom || 'CLIENTS - DIVERS'}</td>
                    <td style="text-align: center;">
                      <span class="stock-badge ${v.type_vente === 'COMPTANT' ? 'stock-ok' : 'stock-low'}">${v.type_vente}</span>
                    </td>
                    <td style="text-align: right; font-weight: bold; color: var(--primary);">${App.formatMoney(v.montant_total)}</td>
                    <td style="text-align: center;"><span class="stock-badge stock-ok">${v.statut}</span></td>
                    <td style="text-align: center;">
                      <button class="btn btn-secondary" onclick="App.reimprimerVente(${v.id})" style="padding: 4px 8px; font-size: 11px;">
                        ${Icons.print} Ticket
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div style="color: red; padding: 20px;">Erreur : ${e.message}</div>`;
    }
  }
};

window.addEventListener('DOMContentLoaded', () => {
  App.init();
});

