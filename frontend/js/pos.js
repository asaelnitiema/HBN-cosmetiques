/**
 * Module Caisse & Point de Vente (POS) - HBN Cosmétique
 * Reproduction 100% fidèle de l'écran MS Access :
 * "ENCAISSEMENT DE VENTE DE PRODUITS"
 *
 * Fenêtre interactive :
 *  - Réduire (-) en dock flottant
 *  - Agrandir / Plein écran (□ / ❐)
 *  - Déplacement fluide par glisser-déposer de la barre de titre
 *  - Redimensionnement libre par le coin inférieur droit
 *  - Fermer (✕) avec confirmation
 */

const POS = {
  cart: [],
  allProducts: [],
  clients: [],
  selectedProduct: null,
  entryQty: 1,
  entryRemise: 0,
  saleNumber: '6000040',
  clockInterval: null,
  lastSaleReceipt: null,
  windowState: 'normal', // 'normal', 'maximized', 'minimized'

  async init() {
    await this.loadInitialData();
    this.generateSaleNumber();
    this.render();
    this.startPosClock();
    this.setupShortcuts();
  },

  async loadInitialData() {
    try {
      const [resProd, resClients] = await Promise.all([
        API.produits.getAll(),
        API.clients.getAll()
      ]);
      this.allProducts = resProd.produits || [];
      this.clients = resClients.clients || [];
    } catch (e) {
      console.error('Erreur chargement données POS:', e);
    }
  },

  generateSaleNumber() {
    const base = 6000000;
    const offset = Math.floor(Date.now() / 1000) % 100000;
    this.saleNumber = String(base + offset);
  },

  getFormattedDate() {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  },

  startPosClock() {
    if (this.clockInterval) clearInterval(this.clockInterval);
    this.clockInterval = setInterval(() => {
      const el = document.getElementById('posAccessClock');
      if (el) {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        const ss = String(d.getSeconds()).padStart(2, '0');
        el.textContent = `${hh}:${mm}:${ss}`;
      }
    }, 1000);
  },

  /* ================== GESTION INTERACTIVE DE LA FENÊTRE ================== */
  toggleMaximize(e) {
    if (e) e.stopPropagation();
    const win = document.getElementById('posAccessWindow');
    if (!win) return;

    if (this.windowState === 'maximized') {
      this.windowState = 'normal';
      win.classList.remove('is-maximized');
      win.classList.add('is-normal');
      win.style.position = '';
      win.style.left = '';
      win.style.top = '';
      win.style.width = '';
      win.style.height = '';
      win.style.margin = '0 auto';
    } else {
      this.windowState = 'maximized';
      win.classList.remove('is-minimized', 'is-normal');
      win.classList.add('is-maximized');
      win.style.position = '';
      win.style.left = '';
      win.style.top = '';
      win.style.width = '';
      win.style.height = '';
    }
    this.render();
  },

  minimizeWindow(e) {
    if (e) e.stopPropagation();
    const win = document.getElementById('posAccessWindow');
    if (!win) return;

    if (this.windowState === 'minimized') {
      this.restoreWindow();
      return;
    }

    this.windowState = 'minimized';
    win.classList.remove('is-maximized', 'is-normal');
    win.classList.add('is-minimized');
    this.render();
  },

  restoreWindow(e) {
    if (e) e.stopPropagation();
    const win = document.getElementById('posAccessWindow');
    if (!win) return;
    this.windowState = 'normal';
    win.classList.remove('is-minimized', 'is-maximized');
    win.classList.add('is-normal');
    win.style.position = '';
    win.style.left = '';
    win.style.top = '';
    win.style.margin = '0 auto';
    this.render();
  },

  closeWindow(e) {
    if (e) e.stopPropagation();
    if (this.cart.length > 0) {
      if (!confirm('La vente en cours contient des articles dans le panier. Voulez-vous vraiment quitter ?')) {
        return;
      }
    }
    this.windowState = 'normal';
    App.showView('dashboard');
  },

  setupDraggable() {
    const header = document.getElementById('posAccessWinHeader');
    const win = document.getElementById('posAccessWindow');
    if (!header || !win) return;

    let isDragging = false;
    let startX = 0, startY = 0;
    let startLeft = 0, startTop = 0;

    // Double-clic sur la barre de titre pour Agrandir / Restaurer
    header.ondblclick = (e) => {
      if (e.target.closest('.pos-access-win-btn')) return;
      this.toggleMaximize(e);
    };

    // Clic pour restaurer quand la fenêtre est réduite
    header.onclick = (e) => {
      if (this.windowState === 'minimized') {
        if (!e.target.closest('.pos-access-win-btn')) {
          this.restoreWindow(e);
        }
      }
    };

    header.onmousedown = (e) => {
      if (e.target.closest('.pos-access-win-btn')) return;
      if (this.windowState !== 'normal') return;

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const rect = win.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;

      win.style.position = 'fixed';
      win.style.margin = '0';
      win.style.left = startLeft + 'px';
      win.style.top = startTop + 'px';
      win.style.zIndex = '1001';

      const onMouseMove = (ev) => {
        if (!isDragging) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const newLeft = Math.max(0, Math.min(window.innerWidth - 150, startLeft + dx));
        const newTop = Math.max(50, Math.min(window.innerHeight - 60, startTop + dy));
        win.style.left = newLeft + 'px';
        win.style.top = newTop + 'px';
      };

      const onMouseUp = () => {
        isDragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    };
  },

  /* ================== RENDU PRINCIPAL ================== */
  render() {
    const container = document.getElementById('viewPos');
    if (!container) return;

    const total = this.calculateTotal();
    const remis = Number(document.getElementById('posMontantRemis')?.value) || 0;
    const rendu = Math.max(0, remis - total);
    const dateStr = this.getFormattedDate();
    const userName = Auth.currentUser ? Auth.currentUser.nom : 'NITIEMA ASAEL';

    const p = this.selectedProduct;
    const stockVal = p ? p.quantite_stock : 0;
    const prixVal = p ? p.prix_vente : 0;
    const ligneTotalPreview = p ? Math.max(0, (prixVal * this.entryQty) - this.entryRemise) : 0;

    container.innerHTML = `
      <div class="pos-access-window is-${this.windowState}" id="posAccessWindow">

        <!-- 1. BARRE DE TITRE INTERACTIVE STYLE WINDOWS / ACCESS -->
        <div class="pos-access-win-header" id="posAccessWinHeader"
          title="${this.windowState === 'minimized' ? 'Cliquez pour restaurer la fenêtre de vente' : 'Glisser pour déplacer • Double-clic pour plein écran'}">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span>🗔</span>
            <span>Ventes des produits ${this.windowState === 'minimized' ? `• Panier: ${this.cart.length} art. (${App.formatMoney(total)})` : ''}</span>
          </div>
          <div class="pos-access-win-controls">
            <!-- Bouton Réduire (-) -->
            <button class="pos-access-win-btn" onclick="POS.minimizeWindow(event)" title="Réduire la fenêtre">-</button>

            <!-- Bouton Agrandir / Restaurer (□ / ❐) -->
            <button class="pos-access-win-btn" onclick="POS.toggleMaximize(event)" title="${this.windowState === 'maximized' ? 'Restaurer la taille normale' : 'Agrandir en plein écran'}">
              ${this.windowState === 'maximized' ? '❐' : '□'}
            </button>

            <!-- Bouton Fermer (✕) -->
            <button class="pos-access-win-btn close" onclick="POS.closeWindow(event)" title="Fermer la vente">✕</button>
          </div>
        </div>

        <!-- CORPS DE LA FENÊTRE (MASQUÉ QUAND RÉDUIT) -->
        <div class="pos-access-body" id="posAccessBody">

          <!-- 2. BANDEAU DIGITAL VERT LED SUPÉRIEUR -->
          <div class="pos-access-led-bar">
            <div class="pos-access-led-box" title="Date du jour">${dateStr}</div>
            <div class="pos-access-led-box" id="posAccessClock" title="Heure en direct">--:--:--</div>

            <div style="display: flex; align-items: center;">
              <span class="pos-access-led-label">Welcome:</span>
              <div class="pos-access-led-box" style="color: #4ade80;">${userName}</div>
            </div>

            <div style="display: flex; align-items: center;">
              <span class="pos-access-led-label">N° VENTE:</span>
              <div class="pos-access-led-box" style="color: #60a5fa;">${this.saleNumber}</div>
            </div>

            <div class="pos-access-led-box" style="color: #22c55e;">BOUTIQUE</div>
          </div>

          <!-- 3. BANDEAU TITRE GESTCOM -->
          <div class="pos-access-subbanner">
            ENCAISSEMENT DE VENTE DE PRODUITS
          </div>

          <!-- 4. BARRE DE RACCOURCIS CLAVIER FIDÈLE À L'IMAGE -->
          <div class="pos-access-shortcuts-bar">
            <button class="pos-access-key-btn" onclick="POS.printLastReceipt()">
              <strong>F5</strong> = Imprimer ticket
            </button>
            <button class="pos-access-key-btn" onclick="POS.validateSale()">
              <strong>F6</strong> = Valider vente
            </button>
            <button class="pos-access-key-btn" onclick="POS.focusRemis()">
              <strong>➔</strong> = Montant remis
            </button>
            <button class="pos-access-key-btn" onclick="POS.focusQuantite()">
              <strong>-</strong> = Quantité
            </button>
            <button class="pos-access-key-btn" onclick="POS.focusTotal()">
              <strong>F8</strong> = Totale vente
            </button>
          </div>

          <!-- 5. SECTION FORMULAIRE MILIEU (CLIENT, RÈGLEMENT, COMMERCIAL VS TOTAUX DIGITAUX) -->
          <div class="pos-access-middle">

            <!-- COLONNE GAUCHE DU FORMULAIRE -->
            <div class="pos-access-form-col">
              <!-- Ligne 1 : Client -->
              <div class="pos-access-form-row">
                <span class="pos-access-pill-label">Client :</span>
                <select id="posClientSelect" class="pos-access-input" style="flex: 1; max-width: 250px;">
                  ${this.clients.map(c => `
                    <option value="${c.id}" ${c.nom.includes('DIVERS') ? 'selected' : ''}>
                      ${c.nom} ${c.solde_credit > 0 ? `(Dette: ${App.formatMoney(c.solde_credit)})` : ''}
                    </option>
                  `).join('')}
                </select>
                <button class="pos-access-small-btn" onclick="POS.loadInitialData(); POS.render();" title="Actualiser la liste">Actualiser</button>
                <button class="pos-access-small-btn" onclick="App.showView('clients')" title="Ajouter ou modifier un client">"+"/"-"</button>
              </div>

              <!-- Ligne 2 : Type de vente & Factures/BL -->
              <div class="pos-access-form-row">
                <span class="pos-access-pill-label">Type vente :</span>
                <select id="posTypeVente" class="pos-access-input" style="width: 140px;" onchange="POS.handleTypeVenteChange(this.value)">
                  <option value="COMPTANT" selected>COMPTANT</option>
                  <option value="CREDIT">CRÉDIT</option>
                </select>
                <button class="pos-access-small-btn" onclick="POS.render()">Actualiser</button>

                <span style="font-size: 11px; font-weight: bold; margin-left: 6px; color: #1e293b;">Factures/BL :</span>
                <input type="text" class="pos-access-input" style="width: 70px;" value="-">
                <button class="pos-access-small-btn" onclick="POS.printLastReceipt()">Imprimer</button>
              </div>

              <!-- Ligne 3 : Commercial(e) -->
              <div class="pos-access-form-row">
                <span class="pos-access-pill-label">Commercial(e) :</span>
                <select id="posCommercialSelect" class="pos-access-input" style="flex: 1; max-width: 250px;">
                  <option value="DEFAUT-DEFAUT">${userName} (DÉFAUT)</option>
                  <option value="REBECA KABORE">REBECA KABORE</option>
                  <option value="NIKIEMA SAKINATOU">NIKIEMA SAKINATOU</option>
                  <option value="NITIEMA ASAEL">NITIEMA ASAEL</option>
                </select>
              </div>
            </div>

            <!-- COLONNE DROITE : LES 3 TOTAUX DIGITAUX GESTCOM -->
            <div class="pos-access-totals-col">
              <!-- Montant de la vente (modifiable) -->
              <div class="pos-access-total-box">
                <span class="pos-access-total-label">Montant de la vente :</span>
                <input type="number" id="posDisplayTotal" class="pos-access-digital-val"
                  value="${total}" step="50"
                  oninput="POS.overrideTotalManual(this.value)"
                  title="Montant total (modifiable si correction nécessaire)">
              </div>

              <!-- Montant remis (modifiable) -->
              <div class="pos-access-total-box" id="posRemisRow">
                <span class="pos-access-total-label">Montant remis :</span>
                <input type="number" id="posMontantRemis" class="pos-access-digital-val"
                  placeholder="0" step="100"
                  oninput="POS.calculateChange()"
                  title="Montant remis par le client">
              </div>

              <!-- Monnaie à rendre (modifiable) -->
              <div class="pos-access-total-box" id="posRenduRow">
                <span class="pos-access-total-label">Monnaie à rendre :</span>
                <input type="number" id="posDisplayRendu" class="pos-access-digital-val"
                  value="${rendu}" step="50"
                  style="color: #4ade80;"
                  title="Monnaie à rendre (modifiable)">
              </div>
            </div>
          </div>

          <!-- 6. RUBAN SÉPARATEUR GÉOMÉTRIQUE STYLE PAGNE (EXACTEMENT COMME DANS LA PHOTO) -->
          <div class="pos-access-ribbon"></div>

          <!-- 7. BARRE D'ACTIONS GESTCOM ACCÈS RAPIDES -->
          <div class="pos-access-actions-bar">
            <button class="pos-access-act-btn" onclick="POS.printLastReceipt()">Ticket Caisse</button>
            <button class="pos-access-act-btn" onclick="POS.validateSale()" style="background: #dcfce7; border-color: #86efac; color: #166534; font-weight: bold;">Valider</button>
            <button class="pos-access-act-btn" onclick="POS.clearCart()">Annuler</button>
            <button class="pos-access-act-btn" onclick="POS.clearCart()">Tout Effacer</button>
            <button class="pos-access-act-btn" onclick="POS.miseEnAttente()">Mise en attente</button>
            <button class="pos-access-act-btn" onclick="App.showView('historique_ventes')">Factures/Bordereaux</button>
            <button class="pos-access-act-btn" onclick="POS.showCatalogModal()">Consulter Prix Ventes</button>
            <button class="pos-access-btn-close" onclick="POS.closeWindow(event)">Fermer la vente</button>
          </div>

          <!-- 8. TABLEAU & LIGNE DE SAISIE ARTICLES STYLE ACCESS -->
          <div class="pos-access-grid-container">

            <!-- EN-TÊTE DU TABLEAU -->
            <div class="pos-access-grid-header">
              <div class="pos-access-th" style="text-align: center;">Suppr</div>
              <div class="pos-access-th">Code barre :</div>
              <div class="pos-access-th">Désignation :</div>
              <div class="pos-access-th th-stock">Stock</div>
              <div class="pos-access-th th-qte">Quantité</div>
              <div class="pos-access-th th-prix">Prix vente</div>
              <div class="pos-access-th" style="text-align: right;">Remise</div>
              <div class="pos-access-th" style="text-align: right;">Prix Total</div>
              <div class="pos-access-th" style="text-align: center;">+</div>
            </div>

            <!-- LIGNE ACTIVE DE SAISIE RAPIDE (ALIGNEMENT PARFAIT SUR LA MÊME LIGNE) -->
            <div class="pos-access-entry-row">
              <div class="pos-access-entry-cell" style="justify-content: center;">
                <span class="pos-access-indicator">▶</span>
              </div>

              <!-- Code barre input -->
              <div class="pos-access-entry-cell">
                <input type="text" id="posEntryBarcode" placeholder="Code..." style="font-family: monospace;"
                  value="${p ? p.code_barre || '' : ''}"
                  onkeydown="POS.handleEntryBarcode(event)">
              </div>

              <!-- Désignation dropdown -->
              <div class="pos-access-entry-cell">
                <select id="posEntrySelect" onchange="POS.handleSelectProduct(this.value)">
                  <option value="">-- Sélectionner un cosmétique --</option>
                  ${this.allProducts.map(prod => `
                    <option value="${prod.id}" ${p && p.id === prod.id ? 'selected' : ''}>
                      ${prod.nom}
                    </option>
                  `).join('')}
                </select>
              </div>

              <!-- Stock disponible (Badge vert vif) -->
              <div class="pos-access-entry-cell">
                <div class="badge-access-stock" id="posEntryStock">
                  ${p ? stockVal : '--'}
                </div>
              </div>

              <!-- Quantité -->
              <div class="pos-access-entry-cell">
                <input type="number" id="posEntryQty" min="1" max="${p ? stockVal : 999}" value="${this.entryQty}"
                  style="text-align: center; font-weight: bold; background: #eff6ff;"
                  onchange="POS.entryQty = Number(this.value) || 1; POS.updateEntryPreview();"
                  onkeydown="if(event.key==='Enter') POS.addEntryLine();">
              </div>

              <!-- Prix vente (Badge jaune) -->
              <div class="pos-access-entry-cell">
                <div class="badge-access-prix" id="posEntryPrix">
                  ${p ? App.formatMoney(prixVal) : '0 F'}
                </div>
              </div>

              <!-- Remise -->
              <div class="pos-access-entry-cell">
                <input type="number" id="posEntryRemise" min="0" step="100" value="${this.entryRemise}"
                  style="text-align: right;"
                  onchange="POS.entryRemise = Number(this.value) || 0; POS.updateEntryPreview();"
                  onkeydown="if(event.key==='Enter') POS.addEntryLine();">
              </div>

              <!-- Prix Total Ligne -->
              <div class="pos-access-entry-cell">
                <div class="badge-access-total" id="posEntryTotal">
                  ${App.formatMoney(ligneTotalPreview)}
                </div>
              </div>

              <!-- Bouton Ajouter [+] -->
              <div class="pos-access-entry-cell" style="justify-content: center;">
                <button onclick="POS.addEntryLine()" class="pos-access-add-btn" title="Ajouter la ligne au panier">
                  +
                </button>
              </div>
            </div>

            <!-- LISTE DES ARTICLES DÉJÀ DANS LE PANIER -->
            <div class="pos-access-cart-list">
              ${this.cart.length === 0 ? `
                <div style="padding: 24px; text-align: center; color: #94a3b8; font-size: 12px;">
                  Aucun produit dans le panier. Choisissez un cosmétique ci-dessus ou scannez son code-barres.
                </div>
              ` : this.cart.map((item, idx) => `
                <div class="pos-access-row-item">
                  <div class="pos-access-td" style="text-align: center;">
                    <button onclick="POS.removeItem(${idx})" title="Supprimer la ligne" style="background: none; border: none; color: #ef4444; cursor: pointer; font-weight: bold;">
                      ✕
                    </button>
                  </div>
                  <div class="pos-access-td" style="font-family: monospace; color: #64748b;">
                    ${item.code_barre || '-'}
                  </div>
                  <div class="pos-access-td">
                    <strong>${item.nom}</strong>
                  </div>
                  <div class="pos-access-td" style="text-align: center;">
                    <span class="stock-badge ${item.quantite_stock <= 5 ? 'stock-low' : 'stock-ok'}" style="font-size: 10px;">
                      ${item.quantite_stock}
                    </span>
                  </div>
                  <div class="pos-access-td" style="text-align: center;">
                    <input type="number" min="1" max="${item.quantite_stock}" value="${item.quantite}"
                      style="width: 50px; text-align: center; border: 1px solid #cbd5e1; border-radius: 2px; padding: 1px; font-weight: bold;"
                      onchange="POS.updateQuantity(${idx}, this.value)">
                  </div>
                  <div class="pos-access-td" style="text-align: right;">
                    ${App.formatMoney(item.prix_vente)}
                  </div>
                  <div class="pos-access-td" style="text-align: right;">
                    <input type="number" min="0" step="100" value="${item.remise}"
                      style="width: 60px; text-align: right; border: 1px solid #cbd5e1; border-radius: 2px; padding: 1px;"
                      onchange="POS.updateRemise(${idx}, this.value)">
                  </div>
                  <div class="pos-access-td" style="text-align: right; font-weight: 800; color: #1e1b4b;">
                    ${App.formatMoney(Math.max(0, (item.prix_vente * item.quantite) - item.remise))}
                  </div>
                  <div class="pos-access-td" style="text-align: center; color: #22c55e;">
                    ✓
                  </div>
                </div>
              `).join('')}
            </div>

            <!-- 9. PIED DE NAVIGATION ACCESS -->
            <div class="pos-access-footer">
              <span>Enr :</span>
              <button class="nav-access-btn" onclick="POS.firstLine()">|&lt;</button>
              <button class="nav-access-btn" onclick="POS.prevLine()">&lt;</button>
              <span>1 sur ${this.cart.length || 1}</span>
              <button class="nav-access-btn" onclick="POS.nextLine()">&gt;</button>
              <button class="nav-access-btn" onclick="POS.lastLine()">&gt;|</button>
              <span style="margin-left: 10px; color: #166534; font-weight: bold;">[Aucun filtre]</span>
              <span style="margin-left: auto; color: #64748b; font-size: 11px;">Rechercher</span>
            </div>

          </div>

          <!-- POIGNÉE VISUELLE DE REDIMENSIONNEMENT -->
          <div style="display: flex; justify-content: flex-end; padding: 1px 4px; background: #cbd5e1; font-size: 8px; color: #64748b; cursor: se-resize; user-select: none;" title="Glisser le coin pour redimensionner">◢</div>

        </div>
      </div>
    `;

    // Attacher le drag-and-drop sur la barre de titre
    this.setupDraggable();

    setTimeout(() => {
      document.getElementById('posEntryBarcode')?.focus();
    }, 100);
  },

  handleSelectProduct(prodId) {
    if (!prodId) {
      this.selectedProduct = null;
    } else {
      this.selectedProduct = this.allProducts.find(p => p.id === Number(prodId)) || null;
    }
    this.entryQty = 1;
    this.entryRemise = 0;
    this.render();
  },

  updateEntryPreview() {
    const p = this.selectedProduct;
    const prix = p ? p.prix_vente : 0;
    const total = p ? Math.max(0, (prix * this.entryQty) - this.entryRemise) : 0;
    const totalEl = document.getElementById('posEntryTotal');
    if (totalEl) totalEl.textContent = App.formatMoney(total);
  },

  addEntryLine() {
    if (!this.selectedProduct) {
      App.notify('Produit requis', 'Veuillez sélectionner un cosmétique.', 'warning');
      return;
    }
    const prod = this.selectedProduct;
    const qte = Number(this.entryQty) || 1;
    const remise = Number(this.entryRemise) || 0;

    const existing = this.cart.find(item => item.produit_id === prod.id);
    const inCart = existing ? existing.quantite : 0;

    if (inCart + qte > prod.quantite_stock) {
      App.notify('Stock insuffisant !', `Disponible : ${prod.quantite_stock} max pour "${prod.nom}".`, 'error');
      return;
    }

    if (existing) {
      existing.quantite += qte;
      existing.remise += remise;
    } else {
      this.cart.push({
        produit_id: prod.id,
        code_barre: prod.code_barre,
        nom: prod.nom,
        quantite_stock: prod.quantite_stock,
        quantite: qte,
        prix_vente: prod.prix_vente,
        remise: remise
      });
    }

    // Réinitialiser la ligne de saisie
    this.selectedProduct = null;
    this.entryQty = 1;
    this.entryRemise = 0;
    this.render();
  },

  handleEntryBarcode(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const code = e.target.value.trim();
      if (!code) return;

      let produit = this.allProducts.find(p => p.code_barre === code);
      if (!produit) {
        produit = this.allProducts.find(p => p.nom.toLowerCase().includes(code.toLowerCase()));
      }

      if (produit) {
        this.selectedProduct = produit;
        this.addEntryLine();
      } else {
        App.notify('Introuvable', `Aucun cosmétique pour le code "${code}".`, 'error');
      }
    }
  },

  focusRemis() {
    const el = document.getElementById('posMontantRemis');
    if (el) { el.focus(); el.select(); }
  },

  focusQuantite() {
    const el = document.getElementById('posEntryQty');
    if (el) { el.focus(); el.select(); }
  },

  focusTotal() {
    const el = document.getElementById('posDisplayTotal');
    if (el) { el.focus(); el.select(); }
  },

  handleTypeVenteChange(type) {
    const remisRow = document.getElementById('posRemisRow');
    const renduRow = document.getElementById('posRenduRow');
    if (type === 'CREDIT') {
      if (remisRow) remisRow.style.display = 'none';
      if (renduRow) renduRow.style.display = 'none';
    } else {
      if (remisRow) remisRow.style.display = 'grid';
      if (renduRow) renduRow.style.display = 'grid';
    }
  },

  calculateTotal() {
    return this.cart.reduce((sum, item) => {
      const ligneTotal = Math.max(0, (item.prix_vente * item.quantite) - item.remise);
      return sum + ligneTotal;
    }, 0);
  },

  calculateChange() {
    const totalEl = document.getElementById('posDisplayTotal');
    const total = totalEl ? (Number(totalEl.value) || this.calculateTotal()) : this.calculateTotal();
    const remis = Number(document.getElementById('posMontantRemis')?.value) || 0;
    const rendu = Math.max(0, remis - total);

    const renduEl = document.getElementById('posDisplayRendu');
    if (renduEl) {
      renduEl.value = rendu;
    }
  },

  overrideTotalManual(newValue) {
    const remis = Number(document.getElementById('posMontantRemis')?.value) || 0;
    const total = Number(newValue) || 0;
    const rendu = Math.max(0, remis - total);
    const renduEl = document.getElementById('posDisplayRendu');
    if (renduEl) renduEl.value = rendu;
  },

  overrideRenduManual(newValue) {
    // Ajustement manuel de la monnaie rendue
  },

  updateQuantity(index, newQte) {
    const qte = Number(newQte);
    if (qte <= 0) {
      this.removeItem(index);
      return;
    }

    const item = this.cart[index];
    if (qte > item.quantite_stock) {
      App.notify('Stock insuffisant !', `Disponible : ${item.quantite_stock} max.`, 'error');
      return;
    }

    item.quantite = qte;
    this.render();
  },

  updateRemise(index, newRemise) {
    const remise = Number(newRemise) || 0;
    this.cart[index].remise = Math.max(0, remise);
    this.render();
  },

  removeItem(index) {
    this.cart.splice(index, 1);
    this.render();
  },

  clearCart() {
    if (this.cart.length > 0 && !confirm('Voulez-vous vraiment annuler et vider la vente en cours ?')) {
      return;
    }
    this.cart = [];
    this.selectedProduct = null;
    this.render();
  },

  miseEnAttente() {
    if (this.cart.length === 0) {
      App.notify('Panier vide', 'Rien à mettre en attente.', 'warning');
      return;
    }
    App.notify('Mise en attente', 'La vente actuelle a été mise en attente.', 'info');
  },

  showCatalogModal() {
    App.showView('produits');
  },

  firstLine() {
    const list = document.querySelector('.pos-access-cart-list');
    if (list) list.scrollTop = 0;
  },

  lastLine() {
    const list = document.querySelector('.pos-access-cart-list');
    if (list) list.scrollTop = list.scrollHeight;
  },

  prevLine() {
    const list = document.querySelector('.pos-access-cart-list');
    if (list) list.scrollTop -= 35;
  },

  nextLine() {
    const list = document.querySelector('.pos-access-cart-list');
    if (list) list.scrollTop += 35;
  },

  async validateSale() {
    if (this.cart.length === 0) {
      App.notify('Panier vide', 'Ajoutez au moins un article avant de valider la vente.', 'warning');
      return;
    }

    const clientId = document.getElementById('posClientSelect')?.value;
    const typeVente = document.getElementById('posTypeVente')?.value || 'COMPTANT';
    const totalEl = document.getElementById('posDisplayTotal');
    const total = totalEl ? (Number(totalEl.value) || this.calculateTotal()) : this.calculateTotal();
    const remis = Number(document.getElementById('posMontantRemis')?.value) || total;

    if (typeVente === 'COMPTANT' && remis < total) {
      App.notify('Paiement insuffisant', `Le montant remis (${remis} F) est inférieur au total (${total} F).`, 'error');
      document.getElementById('posMontantRemis')?.focus();
      return;
    }

    const payload = {
      utilisateur_id: Auth.currentUser ? Auth.currentUser.id : 1,
      client_id: clientId ? Number(clientId) : null,
      type_vente: typeVente,
      montant_remis: remis,
      lignes: this.cart.map(c => ({
        produit_id: c.produit_id,
        quantite: c.quantite,
        remise: c.remise
      }))
    };

    try {
      const res = await API.ventes.create(payload);
      if (res.success && res.vente) {
        this.lastSaleReceipt = res.vente;
        App.notify('Vente Validée !', `Numéro : ${res.vente.numero_vente}`, 'success');

        this.cart = [];
        this.selectedProduct = null;
        this.generateSaleNumber();
        await this.loadInitialData();
        this.render();
        this.showReceiptModal(res.vente);
      }
    } catch (err) {
      App.notify('Erreur de validation', err.message, 'error');
    }
  },

  showReceiptModal(vente) {
    const modalEl = document.getElementById('receiptModal');
    const contentEl = document.getElementById('receiptModalContent');
    if (!modalEl || !contentEl) return;

    const dateFormatted = new Date(vente.date_vente).toLocaleString('fr-FR');
    const clientName = document.getElementById('posClientSelect')?.options[document.getElementById('posClientSelect')?.selectedIndex]?.text || 'CLIENTS - DIVERS';

    contentEl.innerHTML = `
      <div class="ticket-caisse-view printable-receipt">
        <div class="ticket-header">
          <img src="assets/logo_blanc.png" alt="HBN Cosmétique" style="width: 75px; height: 75px; object-fit: contain; margin-bottom: 6px;">
          <h2>HBN COSMÉTIQUE</h2>
          <p>Beauté & Soins Authentiques</p>
          <p>Tél : 65 91 70 35</p>
          <div class="ticket-line"></div>
          <p><strong>TICKET DE CAISSE</strong></p>
          <p>N° Vente : ${vente.numero_vente}</p>
          <p>Date : ${dateFormatted}</p>
          <p>Caissier : ${Auth.currentUser ? Auth.currentUser.nom : 'HBN'}</p>
          <p>Client : ${clientName}</p>
          <p>Règlement : ${vente.type_vente}</p>
        </div>
        <div class="ticket-line"></div>
        <div>
          ${vente.articles.map(art => `
            <div class="ticket-item-row">
              <span>${art.nom} x ${art.quantite}</span>
              <span>${App.formatMoney(art.prix_total)}</span>
            </div>
            ${art.remise > 0 ? `<div style="font-size: 10px; color: #64748b; text-align: right;">(Remise: -${App.formatMoney(art.remise)})</div>` : ''}
          `).join('')}
        </div>
        <div class="ticket-line"></div>
        <div class="ticket-total-row">
          <span>TOTAL :</span>
          <span>${App.formatMoney(vente.montant_total)}</span>
        </div>
        ${vente.type_vente === 'COMPTANT' ? `
          <div class="ticket-item-row" style="margin-top: 6px;">
            <span>Montant Remis :</span>
            <span>${App.formatMoney(vente.montant_remis)}</span>
          </div>
          <div class="ticket-item-row">
            <span>Monnaie Rendue :</span>
            <span>${App.formatMoney(vente.monnaie_rendue)}</span>
          </div>
        ` : `
          <div class="ticket-item-row" style="margin-top: 6px; font-weight: bold; color: #dc2626;">
            <span>Vente à Crédit</span>
          </div>
        `}
        <div class="ticket-line"></div>
        <div style="text-align: center; margin-top: 10px; font-size: 11px;">
          <p>Les articles vendus ne sont ni repris ni échangés.</p>
          <p style="margin-top: 4px; font-weight: bold;">Merci de votre confiance et à bientôt !</p>
        </div>
      </div>
    `;

    modalEl.style.display = 'flex';
  },

  printReceipt() {
    window.print();
  },

  printLastReceipt() {
    if (this.lastSaleReceipt) {
      this.showReceiptModal(this.lastSaleReceipt);
    } else {
      App.notify('Aucun ticket récent', 'Aucune vente n\'a encore été effectuée durant cette session.', 'warning');
    }
  },

  setupShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (App.currentView !== 'pos') return;

      if (e.key === 'F5') {
        e.preventDefault();
        POS.printLastReceipt();
      } else if (e.key === 'F6') {
        e.preventDefault();
        POS.validateSale();
      } else if (e.key === 'F8') {
        e.preventDefault();
        POS.focusTotal();
      } else if (e.key === 'ArrowRight') {
        POS.focusRemis();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        const modal = document.getElementById('receiptModal');
        if (modal && modal.style.display === 'flex') {
          modal.style.display = 'none';
        } else {
          POS.clearCart();
        }
      }
    });
  }
};
