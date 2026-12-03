/**
 * Module Client API REST (Fetch)
 * Système HBN Cosmétique
 */

const API = {
  baseUrl: (window.location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api'),

  async request(endpoint, options = {}) {
    try {
      const url = `${this.baseUrl}${endpoint}`;

      // Injecter l'ID utilisateur connecté dans chaque requête pour le contrôle d'accès
      const userHeaders = {};
      if (typeof Auth !== 'undefined' && Auth.currentUser) {
        userHeaders['X-User-Id'] = String(Auth.currentUser.id);
        userHeaders['X-User-Role'] = Auth.currentUser.role;
      }

      const headers = {
        'Content-Type': 'application/json',
        ...userHeaders,
        ...(options.headers || {})
      };

      const config = {
        ...options,
        headers
      };

      if (options.body && typeof options.body === 'object') {
        config.body = JSON.stringify(options.body);
      }

      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Erreur serveur (${response.status})`);
      }

      return data;
    } catch (error) {
      console.error(`[API Error] ${endpoint}:`, error);
      if (error.message.includes('Failed to fetch') || error.name === 'TypeError') {
        throw new Error("Serveur local non détecté. Veuillez démarrer LANCER_APPLICATION.bat puis actualiser la page.");
      }
      throw error;
    }
  },

  // Authentification & Utilisateurs
  auth: {
    login: (nom, motDePasse) => API.request('/auth/login', { method: 'POST', body: { nom, motDePasse } }),
    register: (nom, motDePasse, role) => API.request('/auth/register', { method: 'POST', body: { nom, motDePasse, role } }),
    getUsers: () => API.request('/utilisateurs'),
    createUser: (data) => API.request('/utilisateurs', { method: 'POST', body: data }),
    updateUser: (id, data) => API.request(`/utilisateurs/${id}`, { method: 'PUT', body: data }),
    deleteUser: (id) => API.request(`/utilisateurs/${id}`, { method: 'DELETE' })
  },

  // Produits & Stocks
  produits: {
    getAll: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return API.request(`/produits${q ? '?' + q : ''}`);
    },
    getById: (id) => API.request(`/produits/${id}`),
    getByCodeBarre: (code) => API.request(`/produits/codebarre/${encodeURIComponent(code)}`),
    create: (data) => API.request('/produits', { method: 'POST', body: data }),
    update: (id, data) => API.request(`/produits/${id}`, { method: 'PUT', body: data }),
    delete: (id) => API.request(`/produits/${id}`, { method: 'DELETE' }),
    getAlertes: () => API.request('/produits/alertes'),
    getCategories: () => API.request('/categories'),
    createCategorie: (data) => API.request('/categories', { method: 'POST', body: data })
  },

  // Ventes & POS
  ventes: {
    create: (data) => API.request('/ventes', { method: 'POST', body: data }),
    getAll: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return API.request(`/ventes${q ? '?' + q : ''}`);
    },
    getById: (id) => API.request(`/ventes/${id}`),
    annuler: (id) => API.request(`/ventes/${id}/annuler`, { method: 'POST' })
  },

  // Caisse & Arrêt des Caisses
  caisse: {
    getSession: (userId) => API.request(`/caisse/session/${userId}`),
    getArret: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return API.request(`/caisse/arret${q ? '?' + q : ''}`);
    },
    addMouvement: (data) => API.request('/caisse/mouvements', { method: 'POST', body: data }),
    cloturer: (data) => API.request('/caisse/cloturer', { method: 'POST', body: data })
  },

  // Achats Fournisseurs
  achats: {
    create: (data) => API.request('/achats', { method: 'POST', body: data }),
    getAll: () => API.request('/achats'),
    getById: (id) => API.request(`/achats/${id}`)
  },

  // Clients
  clients: {
    getAll: () => API.request('/clients'),
    create: (data) => API.request('/clients', { method: 'POST', body: data }),
    update: (id, data) => API.request(`/clients/${id}`, { method: 'PUT', body: data })
  },

  // Fournisseurs
  fournisseurs: {
    getAll: () => API.request('/fournisseurs'),
    create: (data) => API.request('/fournisseurs', { method: 'POST', body: data }),
    update: (id, data) => API.request(`/fournisseurs/${id}`, { method: 'PUT', body: data })
  },

  // Rapports & Tableau de bord
  rapports: {
    getDashboard: () => API.request('/rapports/dashboard')
  }
};

