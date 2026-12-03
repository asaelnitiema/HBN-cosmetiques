/**
 * Module d'Authentification & Gestion de Session
 * Système HBN Cosmétique (Inspiré de l'écran "Connexion à GestCom")
 *
 * Contrôle d'accès par rôle :
 *   ADMINISTRATEUR → accès complet à tous les modules
 *   VENDEUR         → accès uniquement à la Caisse / Point de Vente (POS)
 */

const Auth = {
  currentUser: null,
  isRegisterMode: false,

  // Vues autorisées selon le rôle
  ACCESS_RULES: {
    ADMINISTRATEUR: ['dashboard', 'pos', 'arret_caisse', 'produits', 'achats', 'clients', 'fournisseurs', 'historique_ventes', 'utilisateurs'],
    VENDEUR:        ['pos']
  },

  init() {
    // Toujours exiger une authentification à chaque lancement de l'application
    try {
      localStorage.removeItem('hbn_user');
      sessionStorage.removeItem('hbn_user');
    } catch (e) {}

    this.currentUser = null;
    this.updateHeaderUser();
    this.applyRoleRestrictions();

    // Masquer toutes les vues jusqu'à identification réussie
    document.querySelectorAll('.app-view').forEach(viewEl => {
      viewEl.style.display = 'none';
    });

    // Afficher immédiatement l'écran de connexion
    this.showLoginModal();
  },

  /**
   * Vérifie si le rôle courant peut accéder à une vue donnée.
   */
  canAccess(viewName) {
    if (!this.currentUser) return false;
    const role = this.currentUser.role;
    const allowed = this.ACCESS_RULES[role] || [];
    return allowed.includes(viewName);
  },

  /**
   * Masque les onglets de navigation non autorisés et ajoute
   * un badge "ADMIN" sur les onglets réservés à l'administrateur.
   */
  applyRoleRestrictions() {
    const isAdmin = this.isAdmin();

    document.querySelectorAll('.nav-tab').forEach(btn => {
      const view = btn.getAttribute('data-view');
      if (!view) return;

      if (!this.currentUser) {
        // Personne n'est connecté : désactiver la navigation
        btn.setAttribute('disabled', 'true');
        btn.style.opacity = '0.6';
        return;
      }

      btn.style.opacity = '1';

      if (isAdmin) {
        // Administrateur : tout visible
        btn.style.display = '';
        btn.removeAttribute('disabled');
        btn.title = '';
      } else {
        // Vendeur : masquer tout sauf le POS
        if (view === 'pos') {
          btn.style.display = '';
          btn.removeAttribute('disabled');
          btn.title = '';
        } else {
          btn.style.display = 'none';
        }
      }
    });

    // Afficher une bannière d'information pour le vendeur
    this.updateVendeurBanner();
  },

  /**
   * Affiche une bannière discrète indiquant le mode vendeur restreint.
   */
  updateVendeurBanner() {
    let banner = document.getElementById('vendeurModeBanner');

    if (this.currentUser && !this.isAdmin()) {
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'vendeurModeBanner';
        banner.style.cssText = `
          background: linear-gradient(90deg, #2554a0, #1d4277);
          color: #ffffff;
          text-align: center;
          padding: 6px 20px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.5px;
          border-bottom: 1px solid #1d4277;
        `;
        banner.innerHTML = `
          🔒 Mode Vendeur — Accès limité à la Caisse & Point de Vente.
          Contactez votre administrateur pour accéder aux autres modules.
        `;
        // Insérer après la barre de navigation
        const nav = document.querySelector('.nav-ribbon');
        if (nav && nav.parentNode) {
          nav.parentNode.insertBefore(banner, nav.nextSibling);
        }
      }
    } else {
      // Supprimer la bannière si l'admin se reconnecte ou si personne n'est connecté
      if (banner) banner.remove();
    }
  },

  async showLoginModal() {
    const modalEl = document.getElementById('loginModal');
    if (!modalEl) return;

    modalEl.style.display = 'flex';
    this.setRegisterMode(false);

    // Charger les utilisateurs pour suggestions et clics rapides
    try {
      const res = await API.auth.getUsers();
      const datalist = document.getElementById('usersDataList');
      const quickContainer = document.getElementById('quickUsersContainer');

      if (res && res.users) {
        const activeUsers = res.users.filter(u => u.actif);

        if (datalist) {
          datalist.innerHTML = activeUsers.map(u => `<option value="${u.nom}">${u.role}</option>`).join('');
        }

        if (quickContainer) {
          quickContainer.innerHTML = activeUsers.map(u => {
            const isAdm = u.role === 'ADMINISTRATEUR';
            const icon = isAdm ? '👑' : '💼';
            const badgeBg = isAdm ? '#fef3c7' : '#e0e7ff';
            const badgeBorder = isAdm ? '#f59e0b' : '#6366f1';
            const badgeColor = isAdm ? '#92400e' : '#3730a3';
            const roleLabel = isAdm ? 'Admin' : 'Vendeur';
            return `
              <button type="button" onclick="Auth.selectQuickUser('${u.nom.replace(/'/g, "\\'")}')" 
                style="background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder}; padding: 6px 12px; border-radius: 6px; font-size: 11px; cursor: pointer; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.06);"
                title="Cliquer pour vous connecter en tant que ${u.nom}">
                ${icon} <span>${u.nom}</span> <span style="font-size: 10px; font-weight: 500; opacity: 0.85;">(${roleLabel})</span>
              </button>
            `;
          }).join('');
        }

        const nameInput = document.getElementById('loginUsernameInput');
        if (nameInput) {
          nameInput.value = ''; // Laisser vide : l'utilisateur choisit son compte
        }
      }
    } catch (e) {
      console.warn('Note: Le serveur API n\'a pas encore répondu ou page ouverte directement.', e);
    }

    const passInput = document.getElementById('loginPasswordInput');
    if (passInput) {
      passInput.value = '';
    }

    const nameInput = document.getElementById('loginUsernameInput');
    if (nameInput) {
      setTimeout(() => nameInput.focus(), 150);
    }
  },

  selectQuickUser(nom) {
    const nameInput = document.getElementById('loginUsernameInput');
    const passInput = document.getElementById('loginPasswordInput');
    if (nameInput) nameInput.value = nom;
    if (passInput) {
      passInput.value = '';
      passInput.focus();
    }
  },

  toggleRegisterMode() {
    this.setRegisterMode(!this.isRegisterMode);
  },

  setRegisterMode(isRegister) {
    this.isRegisterMode = isRegister;
    const roleField = document.getElementById('registerRoleField');
    const submitBtn = document.getElementById('loginSubmitBtn');
    const toggleLink = document.getElementById('toggleRegisterLink');
    const errorEl = document.getElementById('loginError');

    if (errorEl) errorEl.textContent = '';

    if (isRegister) {
      if (roleField) roleField.style.display = 'block';
      if (submitBtn) {
        submitBtn.textContent = 'Créer mon Compte et Entrer';
        submitBtn.className = 'btn btn-success';
      }
      if (toggleLink) {
        toggleLink.textContent = '← Déjà un compte ? Cliquez ici pour vous connecter';
      }
    } else {
      if (roleField) roleField.style.display = 'none';
      if (submitBtn) {
        submitBtn.textContent = 'Se Connecter';
        submitBtn.className = 'btn btn-primary';
      }
      if (toggleLink) {
        toggleLink.textContent = '+ Nouveau compte ? Cliquez ici pour vous inscrire';
      }
    }
  },

  async handleLogin(e) {
    if (e) e.preventDefault();

    const nameInput = document.getElementById('loginUsernameInput');
    const passInput = document.getElementById('loginPasswordInput');
    const roleSelect = document.getElementById('registerRoleSelect');
    const errorEl = document.getElementById('loginError');

    const nom = nameInput ? nameInput.value.trim() : '';
    const motDePasse = passInput ? passInput.value.trim() : '';
    const role = roleSelect ? roleSelect.value : 'ADMINISTRATEUR';

    if (!nom || !motDePasse) {
      if (errorEl) errorEl.textContent = 'Veuillez saisir votre nom et votre mot de passe.';
      return;
    }

    try {
      if (errorEl) errorEl.textContent = this.isRegisterMode ? 'Création du compte en cours...' : 'Connexion en cours...';

      let res;
      if (this.isRegisterMode) {
        res = await API.auth.register(nom, motDePasse, role);
      } else {
        res = await API.auth.login(nom, motDePasse);
      }

      if (res && res.success && res.user) {
        this.currentUser = res.user;
        // Ne PAS persister dans localStorage pour forcer la connexion à chaque relance
        try {
          localStorage.removeItem('hbn_user');
          sessionStorage.removeItem('hbn_user');
        } catch (e) {}

        const modalEl = document.getElementById('loginModal');
        if (modalEl) modalEl.style.display = 'none';

        this.updateHeaderUser();
        this.applyRoleRestrictions();

        // Message de bienvenue adapté au rôle
        const msg = res.user.role === 'VENDEUR'
          ? `Bienvenue ${res.user.nom} ! Accès Caisse uniquement.`
          : `Bienvenue ${res.user.nom} ! Accès administrateur complet.`;
        App.notify('Connexion réussie', msg, 'success');

        // Redirection selon rôle
        const startView = this.isAdmin() ? 'dashboard' : 'pos';
        App.showView(startView);
      }
    } catch (err) {
      if (errorEl) {
        errorEl.textContent = err.message || 'Identifiants invalides.';
      }
    }
  },

  logout() {
    this.currentUser = null;
    try {
      localStorage.removeItem('hbn_user');
      sessionStorage.removeItem('hbn_user');
    } catch (e) {}

    this.updateHeaderUser();

    // Masquer toutes les vues actives en arrière-plan
    document.querySelectorAll('.app-view').forEach(viewEl => {
      viewEl.style.display = 'none';
    });

    // Désactiver la navigation
    this.applyRoleRestrictions();

    // Supprimer la bannière vendeur si présente
    const banner = document.getElementById('vendeurModeBanner');
    if (banner) banner.remove();

    this.showLoginModal();
  },

  updateHeaderUser() {
    const nameEl = document.getElementById('headerUserName');
    const roleEl = document.getElementById('headerUserRole');

    if (this.currentUser) {
      if (nameEl) nameEl.textContent = this.currentUser.nom;
      if (roleEl) {
        roleEl.textContent = this.currentUser.role;
        roleEl.className = `user-role-pill role-${this.currentUser.role.toLowerCase()}`;
      }
    } else {
      if (nameEl) nameEl.textContent = 'Non connecté';
      if (roleEl) {
        roleEl.textContent = 'INVITÉ';
        roleEl.className = 'user-role-pill';
      }
    }
  },

  isAdmin() {
    return this.currentUser && this.currentUser.role === 'ADMINISTRATEUR';
  }
};
