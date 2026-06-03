// ============================================================
// MINHAS ENTREGAS CONFEITARIA — App Principal
// ============================================================

const DEFAULT_VALORES = {
  'Sapiranga':      20,
  'Dois Irmãos':    50,
  'Ivoti':          75,
  'Parobé':         75,
  'São Leopoldo':   75,
  'Morro Reuter':   75,
  'Nova Hartz':     60,
  'Novo Hamburgo':  60,
  'Estância Velha': 60,
  'Campo Bom':      45,
  'Araricá':        45
};

const App = {
  db: null,
  role: null,
  view: 'splash',
  deliveries: [],
  currentDelivery: null,
  cidadesValores: { ...DEFAULT_VALORES },
  filterStatus: 'all',
  filterDate: '',
  filterSearch: '',
  unsubscribe: null,

  // ─── INIT ─────────────────────────────────────────────────
  init() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const savedRole = sessionStorage.getItem('mec_role');
    if (savedRole) {
      this.role = savedRole;
      this.initFirebase();
      this.navigateTo('list');
    } else {
      this.render();
    }
  },

  initFirebase() {
    try {
      if (typeof firebase === 'undefined') {
        console.warn('Firebase not loaded, using localStorage fallback');
        this.db = null;
        this.loadFromLocal();
        return;
      }
      if (!firebase.apps.length) {
        // Se não configurou, usa localStorage
        if (!window.FIREBASE_CONFIG || !window.FIREBASE_CONFIG.apiKey || window.FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY') {
          this.db = null;
          this.loadFromLocal();
          return;
        }
        firebase.initializeApp(window.FIREBASE_CONFIG);
      }
      this.db = firebase.firestore();
      this.subscribeDeliveries();
      this.loadTabelaValores();
    } catch (e) {
      console.error('Firebase error:', e);
      this.db = null;
      this.loadFromLocal();
    }
  },

  subscribeDeliveries() {
    if (!this.db) return;
    if (this.unsubscribe) this.unsubscribe();
    this.unsubscribe = this.db.collection('entregas')
      .onSnapshot(snap => {
        this.deliveries = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (this.view === 'list') this.renderListContent();
      }, err => {
        console.error('Firestore error:', err);
        this.loadFromLocal();
      });
  },

  loadFromLocal() {
    try {
      this.deliveries = JSON.parse(localStorage.getItem('mec_deliveries') || '[]');
    } catch { this.deliveries = []; }
    try {
      const t = localStorage.getItem('mec_tabela_valores');
      if (t) this.cidadesValores = JSON.parse(t);
    } catch {}
    if (this.view === 'list') this.renderListContent();
  },

  saveToLocal() {
    localStorage.setItem('mec_deliveries', JSON.stringify(this.deliveries));
  },

  async loadTabelaValores() {
    if (this.db) {
      try {
        const doc = await this.db.collection('config').doc('tabela_valores').get();
        if (doc.exists) this.cidadesValores = doc.data();
      } catch (e) { console.warn('Tabela não carregada do Firebase:', e); }
    } else {
      try {
        const t = localStorage.getItem('mec_tabela_valores');
        if (t) this.cidadesValores = JSON.parse(t);
      } catch {}
    }
  },

  async saveTabelaValores() {
    if (this.db) {
      await this.db.collection('config').doc('tabela_valores').set(this.cidadesValores);
    } else {
      localStorage.setItem('mec_tabela_valores', JSON.stringify(this.cidadesValores));
    }
  },

  // ─── NAVIGATION ───────────────────────────────────────────
  navigateTo(view, data = null) {
    this.view = view;
    if (data) this.currentDelivery = data;
    this.render();
  },

  // ─── RENDER CONTROLLER ────────────────────────────────────
  render() {
    const app = document.getElementById('app');
    switch (this.view) {
      case 'splash': app.innerHTML = this.tmplSplash(); break;
      case 'list':   app.innerHTML = this.tmplList();   this.renderListContent(); break;
      case 'upload': app.innerHTML = this.tmplUpload(); this.bindUpload(); break;
      case 'form':   app.innerHTML = this.tmplForm();   break;
      case 'detail': app.innerHTML = this.tmplDetail(); break;
      case 'tabela': app.innerHTML = this.tmplTabela(); break;
    }
  },

  // ─── SPLASH ───────────────────────────────────────────────
  tmplSplash() {
    return `
      <div class="splash">
        <div class="splash-logo">🎂</div>
        <h2>Minhas Entregas<br>Confeitaria</h2>
        <p>Selecione seu perfil para continuar</p>
        <div class="role-cards">
          <div class="role-card" onclick="App.selectRole('owner')">
            <div class="role-icon">👩‍🍳</div>
            <div class="role-info">
              <div class="role-name">Sou a Confeiteira</div>
              <div class="role-desc">Cadastrar e gerenciar entregas</div>
            </div>
          </div>
          <div class="role-card" onclick="App.selectRole('driver')">
            <div class="role-icon">🛵</div>
            <div class="role-info">
              <div class="role-name">Sou o Entregador</div>
              <div class="role-desc">Ver lista de entregas do dia</div>
            </div>
          </div>
        </div>
      </div>`;
  },

  selectRole(role) {
    this.role = role;
    sessionStorage.setItem('mec_role', role);
    this.initFirebase();
    this.navigateTo('list');
  },

  // ─── LIST VIEW ────────────────────────────────────────────
  tmplList() {
    const isOwner = this.role === 'owner';
    return `
      <div class="topbar">
        <span style="font-size:24px">🎂</span>
        <h1>Minhas Entregas</h1>
        <button class="topbar-action" onclick="App.selectRole(App.role === 'owner' ? 'driver' : 'owner')">
          ${this.role === 'owner' ? '🛵' : '👩‍🍳'}
        </button>
      </div>
      ${!this.db && !this.isLocalMode() ? '<div class="main-content"><div class="setup-banner"><strong>⚠️ Modo Local</strong><p>Firebase não configurado. Dados salvos apenas neste dispositivo. Veja <strong>CONFIGURAR.md</strong> para configurar o banco online.</p></div></div>' : ''}
      <div class="main-content" id="list-main">
        <div class="filters" id="filters-block">
          <div class="filter-tabs" id="status-tabs">
            <div class="filter-tab ${this.filterStatus==='all'?'active':''}" onclick="App.setFilter('all')">Todas</div>
            <div class="filter-tab ${this.filterStatus==='pending'?'active':''}" onclick="App.setFilter('pending')">Pendente</div>
            <div class="filter-tab ${this.filterStatus==='en_route'?'active':''}" onclick="App.setFilter('en_route')">Em Rota</div>
            <div class="filter-tab ${this.filterStatus==='delivered'?'active':''}" onclick="App.setFilter('delivered')">Entregue</div>
            <div class="filter-tab ${this.filterStatus==='cancelled'?'active':''}" onclick="App.setFilter('cancelled')">Cancelada</div>
          </div>
          <input class="filter-search" type="text" placeholder="🔍 Buscar por nome..." value="${this.filterSearch}" oninput="App.setSearch(this.value)" />
          <div style="display:flex;gap:10px;margin-top:10px;align-items:center;">
            <label style="font-size:13px;color:var(--text-muted)">Data:</label>
            <input class="filter-search" type="date" style="max-width:160px" value="${this.filterDate}" onchange="App.setDateFilter(this.value)" />
            ${this.filterDate ? `<button class="btn btn-ghost btn-sm" onclick="App.setDateFilter('')">✕ Limpar</button>` : ''}
          </div>
        </div>
        <div id="deliveries-list"></div>
      </div>
      ${isOwner ? `<button class="fab" onclick="App.navigateTo('upload')" title="Nova entrega">+</button>` : ''}
      ${this.tmplBottomNav('list')}`;
  },

  isLocalMode() {
    return !this.db;
  },

  renderListContent() {
    const el = document.getElementById('deliveries-list');
    if (!el) return;

    let list = [...this.deliveries];

    if (this.filterStatus !== 'all') {
      list = list.filter(d => d.status === this.filterStatus);
    }
    if (this.filterDate) {
      list = list.filter(d => d.deliveryDate === this.filterDate);
    }
    if (this.filterSearch.trim()) {
      const q = this.filterSearch.toLowerCase();
      list = list.filter(d => (d.clientName || '').toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      const da = (a.deliveryDate || '') + (a.deliveryTime || '');
      const db2 = (b.deliveryDate || '') + (b.deliveryTime || '');
      return da.localeCompare(db2);
    });

    // ── Totalizador ──
    const totalValor = list.reduce((sum, d) => {
      const v = d.deliveryValue !== undefined ? Number(d.deliveryValue) : this.getValorEntrega(d.address);
      return sum + (v || 0);
    }, 0);
    const porStatus = { pending: 0, en_route: 0, delivered: 0, cancelled: 0 };
    list.forEach(d => { if (porStatus[d.status] !== undefined) porStatus[d.status]++; });

    const totHtml = `
      <div style="background:var(--primary);color:white;border-radius:var(--radius);padding:16px;margin-bottom:16px;box-shadow:var(--shadow);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:13px;opacity:0.85;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Total das entregas listadas</span>
          <span style="font-size:13px;opacity:0.85;">${list.length} entrega${list.length !== 1 ? 's' : ''}</span>
        </div>
        <div style="font-size:28px;font-weight:800;letter-spacing:-0.5px;">
          R$ ${totalValor.toFixed(2).replace('.', ',')}
        </div>
        <div style="display:flex;gap:12px;margin-top:10px;flex-wrap:wrap;">
          ${porStatus.pending   ? `<span style="font-size:12px;background:rgba(255,255,255,0.2);padding:3px 8px;border-radius:12px;">⏳ ${porStatus.pending} pendente${porStatus.pending!==1?'s':''}</span>` : ''}
          ${porStatus.en_route  ? `<span style="font-size:12px;background:rgba(255,255,255,0.2);padding:3px 8px;border-radius:12px;">🛵 ${porStatus.en_route} em rota</span>` : ''}
          ${porStatus.delivered ? `<span style="font-size:12px;background:rgba(255,255,255,0.2);padding:3px 8px;border-radius:12px;">✅ ${porStatus.delivered} entregue${porStatus.delivered!==1?'s':''}</span>` : ''}
          ${porStatus.cancelled ? `<span style="font-size:12px;background:rgba(255,255,255,0.2);padding:3px 8px;border-radius:12px;">❌ ${porStatus.cancelled} cancelada${porStatus.cancelled!==1?'s':''}</span>` : ''}
        </div>
      </div>`;

    if (!list.length) {
      el.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <div class="empty-title">Nenhuma entrega encontrada</div>
          <div class="empty-text">Ainda não há entregas cadastradas${this.role === 'owner' ? '.<br>Clique no + para adicionar.' : '.'}</div>
        </div>`;
      return;
    }

    let lastDate = '';
    let html = totHtml + `<div class="section-header"><span class="section-title">Entregas</span><span class="section-count">${list.length}</span></div>`;

    list.forEach(d => {
      if (d.deliveryDate && d.deliveryDate !== lastDate) {
        html += `<div class="date-divider">${this.formatDateLabel(d.deliveryDate)}</div>`;
        lastDate = d.deliveryDate;
      }
      html += this.tmplCard(d);
    });

    el.innerHTML = html;
  },

  tmplCard(d) {
    const statusLabels = { pending: 'Pendente', en_route: 'Em Rota', delivered: 'Entregue', cancelled: 'Cancelada' };
    return `
      <div class="delivery-card status-${d.status || 'pending'}" onclick="App.openDetail('${d.id}')">
        <div class="card-header">
          <span class="card-name">${this.esc(d.clientName || 'Sem nome')}</span>
          <span class="badge badge-${d.status || 'pending'}">${statusLabels[d.status] || 'Pendente'}</span>
        </div>
        <div class="card-address">📍 ${this.esc(d.address || 'Endereço não informado')}</div>
        <div class="card-footer">
          <span class="card-phone">📱 ${this.esc(d.phone || '—')}</span>
          <span style="display:flex;align-items:center;gap:6px;">
            ${this.fmtValorCard(d)}
            <span class="card-time">🕐 ${d.deliveryTime || '--:--'}</span>
          </span>
        </div>
      </div>`;
  },

  setFilter(status) {
    this.filterStatus = status;
    document.querySelectorAll('.filter-tab').forEach((t, i) => {
      t.classList.toggle('active', ['all','pending','en_route','delivered','cancelled'][i] === status);
    });
    this.renderListContent();
  },

  setSearch(val) {
    this.filterSearch = val;
    this.renderListContent();
  },

  setDateFilter(val) {
    this.filterDate = val;
    this.render();
  },

  openDetail(id) {
    const d = this.deliveries.find(x => x.id === id);
    if (d) { this.currentDelivery = d; this.navigateTo('detail'); }
  },

  // ─── UPLOAD VIEW ──────────────────────────────────────────
  tmplUpload() {
    return `
      <div class="topbar">
        <button class="topbar-back" onclick="App.navigateTo('list')">←</button>
        <h1>Nova Entrega</h1>
      </div>
      <div class="main-content">
        <p style="font-size:14px;color:var(--text-muted);margin-bottom:20px;">
          Tire uma foto ou envie uma imagem com os dados da entrega. O sistema vai ler as informações automaticamente.
        </p>
        <div class="upload-area" id="upload-area" onclick="document.getElementById('file-input').click()">
          <div class="upload-icon">📷</div>
          <div class="upload-text">Toque para tirar foto ou escolher imagem</div>
          <div class="upload-sub">Formatos: JPG, PNG, HEIC</div>
        </div>
        <input type="file" id="file-input" accept="image/*" capture="environment" style="display:none" onchange="App.handleFileSelect(this)">
        <img id="preview-img" class="upload-preview" style="display:none">
        <div class="upload-buttons" id="upload-buttons" style="display:none">
          <button class="btn btn-primary" onclick="App.runOCR()">🔍 Ler Dados da Imagem</button>
          <button class="btn btn-secondary" onclick="App.skipOCR()">✏️ Preencher Manualmente</button>
        </div>
        <p style="margin-top:20px;text-align:center;">
          <button class="btn btn-ghost" style="font-size:14px" onclick="App.skipOCR()">Pular foto e preencher manualmente</button>
        </p>
      </div>`;
  },

  bindUpload() {
    const area = document.getElementById('upload-area');
    area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('dragover'); });
    area.addEventListener('dragleave', () => area.classList.remove('dragover'));
    area.addEventListener('drop', e => {
      e.preventDefault(); area.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) this.loadImageFile(file);
    });
  },

  handleFileSelect(input) {
    const file = input.files[0];
    if (file) this.loadImageFile(file);
  },

  loadImageFile(file) {
    this._imageFile = file;
    const reader = new FileReader();
    reader.onload = e => {
      this._imageData = e.target.result;
      const img = document.getElementById('preview-img');
      img.src = e.target.result;
      img.style.display = 'block';
      document.getElementById('upload-area').style.display = 'none';
      document.getElementById('upload-buttons').style.display = 'flex';
    };
    reader.readAsDataURL(file);
  },

  // ─── OCR via Groq Vision ─────────────────────────────────
  async runOCR() {
    if (!window.GROQ_API_KEY) {
      this.toast('Chave Groq não configurada.', 'error');
      return;
    }

    document.getElementById('app').innerHTML = `
      <div class="topbar"><h1>Lendo com IA...</h1></div>
      <div class="main-content">
        <div class="ocr-loading">
          <div class="ocr-spinner">🤖</div>
          <p style="font-size:16px;font-weight:700;color:var(--primary)">IA está lendo o pedido...</p>
          <div class="ocr-status">Aguarde alguns segundos</div>
        </div>
      </div>`;

    try {
      const ano = new Date().getFullYear();
      const prompt = `Você é um assistente especializado em leitura de formulários de pedidos de entrega de confeitaria.

Analise esta imagem. Os LABELS estão impressos em preto (Nome:, Fone:, ENTREGAR:, Data:, Horário:). Os VALORES estão escritos à mão em caneta azul.

Extraia SOMENTE os valores manuscritos dos campos abaixo:
- clientName: valor manuscrito ao lado do label "Nome:"
- address: valor manuscrito ao lado de "ENTREGAR:" (pode ter 2 linhas — junte tudo em uma string)
- phone: valor manuscrito ao lado de "Fone:" (somente dígitos)
- deliveryDate: valor do campo "Data:" no formato YYYY-MM-DD. Se o ano não aparecer na imagem, use ${ano}
- deliveryTime: valor do campo "Horário:" no formato HH:MM (24h)
- observations: observações se houver, caso contrário string vazia

Atenção para abreviações de cidades no endereço — expanda automaticamente:
- "NH" → "Novo Hamburgo"
- "SAP" → "Sapiranga"
- "2 IRMÃOS" ou "2 IRMAOS" → "Dois Irmãos"

Retorne APENAS um objeto JSON válido e nada mais. Sem markdown, sem explicações.
Exemplo: {"clientName":"Rosiclei","address":"R. Liberato Susano, Vieira da Cunha, n°50, Sapiranga","phone":"91766230","deliveryDate":"${ano}-05-30","deliveryTime":"15:00","observations":""}`;

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${window.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-4-scout-17b-16e-instruct',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: this._imageData } }
            ]
          }],
          max_tokens: 1024,
          temperature: 0
        })
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Erro na API Groq');

      const raw = json.choices[0].message.content;
      console.log('[Groq] Resposta:', raw);

      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('IA não retornou dados estruturados');
      const extracted = JSON.parse(jsonMatch[0]);

      // Normaliza abreviações de cidade
      if (extracted.address) {
        extracted.address = extracted.address
          .replace(/\bNH\b/g, 'Novo Hamburgo')
          .replace(/\bSAP\b/gi, 'Sapiranga')
          .replace(/\b2\s*IRMA[ÃO]S?\b/gi, 'Dois Irmãos')
          .replace(/\bDois\s+Irmaos\b/gi, 'Dois Irmãos');
      }

      this.currentDelivery = { ...extracted, status: 'pending' };
      this.navigateTo('form');

    } catch (e) {
      console.error('Groq OCR error:', e);
      this.toast('Erro ao ler imagem: ' + e.message, 'error');
      this.currentDelivery = { status: 'pending' };
      this.navigateTo('form');
    }
  },

  skipOCR() {
    this.currentDelivery = { status: 'pending' };
    this.navigateTo('form');
  },

  parseOCRText(text) {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const data = {};
    const currentYear = new Date().getFullYear();
    this._ocrRawText = text;
    console.log('[OCR] Texto bruto:\n', text);

    const findLine = (pat) => lines.find(l => pat.test(l));
    const findIdx  = (pat) => lines.findIndex(l => pat.test(l));

    // ── NOME: linha que contém o label "nome" (impresso) ──
    const nomeLine = findLine(/\bnome\b/i);
    if (nomeLine) {
      let name = nomeLine.replace(/.*\bnome\b\s*[:=]?\s*/i, '');
      // Para antes do próximo campo na mesma linha
      name = name.split(/\bFone\b|\bDia\b|\bData\b|\bHor/i)[0];
      name = name.replace(/[^a-zA-ZÀ-ɏ\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (name.length > 1) data.clientName = name;
    }

    // ── FONE: linha com label "Fone" — extrai todos os dígitos após o label ──
    const foneLine = findLine(/\bFone\b/i);
    if (foneLine) {
      const afterFone = foneLine.replace(/.*\bFone\b\s*[:=]?\s*/i, '');
      const digits = (afterFone.match(/\d+/g) || []).join('');
      if (digits.length >= 5) data.phone = digits;
    }

    // ── HORÁRIO: linha com "Horário" — extrai dígitos antes de "Data" ──
    const horLine = findLine(/Hor[aá]rio/i);
    if (horLine) {
      const beforeData = horLine.replace(/.*Hor[aá]rio\s*[:=]?\s*/i, '').split(/\bData\b/i)[0];
      const hm = beforeData.match(/(\d{1,2})\s*[:h]?\s*(\d{2})/i);
      if (hm) {
        data.deliveryTime = `${hm[1].padStart(2, '0')}:${hm[2]}`;
      } else {
        // OCR colou tudo: extrai primeiros 4 dígitos como HHMM
        const digits = (beforeData.match(/\d+/g) || []).join('');
        if (digits.length >= 4) {
          data.deliveryTime = `${digits.slice(0,2)}:${digits.slice(2,4)}`;
        }
      }
    }

    // ── DATA: na mesma linha de Horário ou linha própria ──
    const dataLine = findLine(/\bData\b/i) || horLine;
    if (dataLine) {
      const afterData = dataLine.replace(/.*\bData\b\s*[:=]?\s*/i, '');
      const groups = afterData.match(/\d+/g) || [];
      if (groups.length >= 2) {
        const day   = groups[0].slice(0, 2).padStart(2, '0');
        const month = groups[1].slice(0, 2).padStart(2, '0');
        const d = parseInt(day), m = parseInt(month);
        if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
          data.deliveryDate = `${currentYear}-${month}-${day}`;
        }
      }
    }

    // ── ENDEREÇO: tenta "ENTREGAR" → fallback "DINHEIRO" → fallback "Cidade" ──
    const buildAddr = (startIdx, skipFirst) => {
      const parts = [];
      if (!skipFirst) {
        const same = lines[startIdx].replace(/^.*?(ENTREGAR|DINHEIRO)\s*[:=]?\s*/i, '').trim();
        if (same.length > 2 && !/DINHEIRO|CARTAO|CARTÃO/i.test(same)) parts.push(same);
      }
      for (let i = startIdx + 1; i < Math.min(startIdx + 5, lines.length); i++) {
        const l = lines[i];
        if (/^(CART[AÃ]O|DINHEIRO|Nome|Fone|Data|Hor[aá])/i.test(l)) break;
        if (/^\d{1,3}[,\.]\d{2}$/.test(l)) break;
        if (l.length > 2) parts.push(l.replace(/[=\-\+\*]+\s*$/, '').trim());
      }
      return parts.length ? parts.join(', ') : null;
    };

    const entIdx = findIdx(/ENTREGAR/i);
    if (entIdx >= 0) {
      data.address = buildAddr(entIdx, false);
    }

    if (!data.address) {
      const dinIdx = findIdx(/DINHEIRO/i);
      if (dinIdx >= 0) data.address = buildAddr(dinIdx, false);
    }

    if (!data.address) {
      // Última chance: linha com "Cidade" ou conteúdo de rua
      const cidLine = findLine(/Cidade|R\.\s|Rua\s|Av\.\s/i);
      if (cidLine) data.address = cidLine.replace(/[=\-\+\*]+/g, '').trim();
    }

    // ── OBSERVAÇÕES ──
    const obsM = text.match(/Obs[:\s](.+)/i);
    if (obsM) data.observations = obsM[1].trim();

    return data;
  },

  // ─── FORM VIEW ────────────────────────────────────────────
  tmplForm() {
    const d = this.currentDelivery || {};
    const isEdit = !!d.id;
    return `
      <div class="topbar">
        <button class="topbar-back" onclick="App.navigateTo(${isEdit ? "'detail'" : "'upload'"})">←</button>
        <h1>${isEdit ? 'Editar Entrega' : 'Nova Entrega'}</h1>
      </div>
      <div class="main-content">
        ${!isEdit && this._imageData ? `<img src="${this._imageData}" class="upload-preview" style="max-height:180px">` : ''}
        ${!isEdit && this._imageData ? '<p style="font-size:13px;color:var(--text-muted);text-align:center;margin-bottom:16px">Verifique e corrija os dados extraídos abaixo</p>' : ''}
        ${!isEdit && this._ocrRawText ? `
          <details style="margin-bottom:16px;background:#f3f4f6;border-radius:8px;padding:10px;">
            <summary style="font-size:12px;color:#6B7280;cursor:pointer;font-weight:600;">🔍 Ver texto lido pelo OCR (para diagnóstico)</summary>
            <pre style="font-size:11px;color:#374151;margin-top:8px;white-space:pre-wrap;word-break:break-word;">${this.esc(this._ocrRawText)}</pre>
          </details>` : ''}

        <div class="form-group">
          <label class="form-label">👤 Nome do Cliente *</label>
          <input class="form-input" id="f-name" type="text" placeholder="Ex: Maria Silva" value="${this.esc(d.clientName||'')}">
        </div>
        <div class="form-group">
          <label class="form-label">📍 Endereço Completo *</label>
          <textarea class="form-textarea" id="f-address" placeholder="Rua, número, bairro, cidade">${this.esc(d.address||'')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">📱 Telefone / WhatsApp</label>
          <input class="form-input" id="f-phone" type="tel" placeholder="(11) 99999-9999" value="${this.esc(d.phone||'')}">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">📅 Data da Entrega</label>
            <input class="form-input" id="f-date" type="date" value="${d.deliveryDate||''}">
          </div>
          <div class="form-group">
            <label class="form-label">🕐 Horário</label>
            <input class="form-input" id="f-time" type="time" value="${d.deliveryTime||''}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">📋 Observações</label>
          <textarea class="form-textarea" id="f-obs" placeholder="Ex: Bolo frágil, ligar antes de entregar...">${this.esc(d.observations||'')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">💰 Valor da Entrega (R$)</label>
          <input class="form-input" id="f-valor" type="number" min="0" step="0.01"
            placeholder="0,00"
            value="${d.deliveryValue !== undefined ? d.deliveryValue : this.getValorEntrega(d.address||'')}">
          <p style="font-size:12px;color:var(--text-muted);margin-top:4px">Preenchido automaticamente pela cidade. Altere se necessário.</p>
        </div>
        <div class="form-group">
          <label class="form-label">Status</label>
          <select class="form-select" id="f-status">
            <option value="pending" ${d.status==='pending'?'selected':''}>⏳ Pendente</option>
            <option value="en_route" ${d.status==='en_route'?'selected':''}>🛵 Em Rota</option>
            <option value="delivered" ${d.status==='delivered'?'selected':''}>✅ Entregue</option>
            <option value="cancelled" ${d.status==='cancelled'?'selected':''}>❌ Cancelada</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;margin-top:8px;">
          <button class="btn btn-primary btn-block" onclick="App.saveDelivery()">
            💾 ${isEdit ? 'Salvar Alterações' : 'Cadastrar Entrega'}
          </button>
        </div>
        ${isEdit ? `<div style="margin-top:12px"><button class="btn btn-danger btn-block" onclick="App.deleteDelivery('${d.id}')">🗑️ Excluir Entrega</button></div>` : ''}
      </div>`;
  },

  async saveDelivery() {
    const name = document.getElementById('f-name').value.trim();
    const address = document.getElementById('f-address').value.trim();
    if (!name) { this.toast('Informe o nome do cliente', 'error'); return; }
    if (!address) { this.toast('Informe o endereço', 'error'); return; }

    const delivery = {
      clientName: name,
      address,
      phone: document.getElementById('f-phone').value.trim(),
      deliveryDate: document.getElementById('f-date').value,
      deliveryTime: document.getElementById('f-time').value,
      observations: document.getElementById('f-obs').value.trim(),
      status: document.getElementById('f-status').value,
      updatedAt: new Date().toISOString()
    };

    // Valor da entrega: usa o campo editado ou calcula pela cidade
    const valorInput = document.getElementById('f-valor');
    delivery.deliveryValue = valorInput ? (parseFloat(valorInput.value) || 0) : this.getValorEntrega(delivery.address);

    // Comprime e salva a foto se houver (nova entrega)
    if (this._imageData && !this.currentDelivery?.id) {
      delivery.imageData = await this.compressImage(this._imageData, 800, 0.65);
    }

    this.showLoading(true);

    try {
      if (this.db) {
        if (this.currentDelivery?.id) {
          await this.db.collection('entregas').doc(this.currentDelivery.id).update(delivery);
        } else {
          delivery.createdAt = new Date().toISOString();
          const ref = await this.db.collection('entregas').add(delivery);
          delivery.id = ref.id;
        }
      } else {
        if (this.currentDelivery?.id) {
          const idx = this.deliveries.findIndex(d => d.id === this.currentDelivery.id);
          if (idx >= 0) this.deliveries[idx] = { ...this.deliveries[idx], ...delivery };
        } else {
          delivery.id = 'local_' + Date.now();
          delivery.createdAt = new Date().toISOString();
          this.deliveries.push(delivery);
        }
        this.saveToLocal();
      }
      this._imageData = null;
      this.toast('Entrega salva com sucesso!', 'success');
      this.navigateTo('list');
    } catch (e) {
      console.error(e);
      this.toast('Erro ao salvar. Tente novamente.', 'error');
    } finally {
      this.showLoading(false);
    }
  },

  fmtValorCard(d) {
    const v = d.deliveryValue !== undefined ? Number(d.deliveryValue) : this.getValorEntrega(d.address);
    if (v > 0) return '<span style="font-size:13px;font-weight:700;color:var(--primary)">R$ ' + v.toFixed(2).replace('.', ',') + '</span>';
    return '';
  },

  fmtValor(d) {
    const v = d.deliveryValue !== undefined ? Number(d.deliveryValue) : this.getValorEntrega(d.address);
    if (v > 0) return 'R$ ' + v.toFixed(2).replace('.', ',');
    return '<span style="color:var(--text-muted);font-size:15px;font-weight:500">Cidade não cadastrada</span>';
  },

  getValorEntrega(address) {
    if (!address) return 0;
    const normalize = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const addrNorm = normalize(address);
    for (const [cidade, valor] of Object.entries(this.cidadesValores)) {
      if (addrNorm.includes(normalize(cidade))) return Number(valor);
    }
    return 0;
  },

  compressImage(dataUrl, maxWidth = 800, quality = 0.65) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  },

  async deleteDelivery(id) {
    if (!confirm('Excluir esta entrega?')) return;
    this.showLoading(true);
    try {
      if (this.db) {
        await this.db.collection('entregas').doc(id).delete();
      } else {
        this.deliveries = this.deliveries.filter(d => d.id !== id);
        this.saveToLocal();
      }
      this.toast('Entrega excluída', 'info');
      this.navigateTo('list');
    } catch (e) {
      this.toast('Erro ao excluir', 'error');
    } finally {
      this.showLoading(false);
    }
  },

  // ─── DETAIL VIEW ──────────────────────────────────────────
  tmplDetail() {
    const d = this.currentDelivery;
    if (!d) return this.tmplList();
    const isOwner = this.role === 'owner';
    const mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(d.address || '')}`;
    const phone = (d.phone || '').replace(/\D/g, '');
    const waUrl = phone ? `https://wa.me/55${phone}` : null;
    const telUrl = phone ? `tel:+55${phone}` : null;

    const statusLabels = { pending: '⏳ Pendente', en_route: '🛵 Em Rota', delivered: '✅ Entregue', cancelled: '❌ Cancelada' };

    return `
      <div class="topbar">
        <button class="topbar-back" onclick="App.navigateTo('list')">←</button>
        <h1>Detalhes da Entrega</h1>
        ${isOwner ? `<button class="topbar-action" onclick="App.editDelivery()">Editar</button>` : ''}
      </div>
      <div class="main-content">
        ${d.imageData ? `<img src="${d.imageData}" style="width:100%;border-radius:14px;max-height:220px;object-fit:cover;margin-bottom:16px;box-shadow:0 2px 12px rgba(212,84,122,0.12)">` : ''}
        <div class="detail-card" style="margin-bottom:20px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <span style="font-size:20px;font-weight:800;color:var(--text)">${this.esc(d.clientName || 'Sem nome')}</span>
            <span class="badge badge-${d.status || 'pending'}">${statusLabels[d.status] || 'Pendente'}</span>
          </div>

          <div class="detail-row">
            <div class="detail-icon">📍</div>
            <div class="detail-content">
              <div class="detail-label">Endereço</div>
              <div class="detail-value">
                <a class="detail-link" href="${mapsUrl}" target="_blank" rel="noopener">${this.esc(d.address || '—')}</a>
              </div>
            </div>
          </div>
          <div class="detail-row">
            <div class="detail-icon">📱</div>
            <div class="detail-content">
              <div class="detail-label">Telefone</div>
              <div class="detail-value" style="display:flex;gap:10px;flex-wrap:wrap">
                ${telUrl ? `<a class="detail-link" href="${telUrl}">📞 Ligar</a>` : '<span>—</span>'}
                ${waUrl ? `<a class="detail-link" href="${waUrl}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
              </div>
            </div>
          </div>
          <div class="detail-row">
            <div class="detail-icon">📅</div>
            <div class="detail-content">
              <div class="detail-label">Data e Horário</div>
              <div class="detail-value">${this.formatDateLabel(d.deliveryDate)} ${d.deliveryTime ? '• ' + d.deliveryTime : ''}</div>
            </div>
          </div>
          <div class="detail-row">
            <div class="detail-icon">💰</div>
            <div class="detail-content">
              <div class="detail-label">Valor da Entrega</div>
              <div class="detail-value" style="font-size:18px;font-weight:800;color:var(--primary)">
                ${this.fmtValor(d)}
              </div>
            </div>
          </div>
          ${d.observations ? `
          <div class="detail-row">
            <div class="detail-icon">📋</div>
            <div class="detail-content">
              <div class="detail-label">Observações</div>
              <div class="detail-value">${this.esc(d.observations)}</div>
            </div>
          </div>` : ''}
        </div>

        <div class="detail-card" style="margin-bottom:20px">
          <div class="detail-section-title">Atualizar Status</div>
          <div class="status-selector">
            ${['pending','en_route','delivered','cancelled'].map(s => `
              <button class="status-btn ${d.status === s ? 'active-'+s : ''}"
                onclick="App.updateStatus('${d.id}', '${s}')">
                ${s === 'pending' ? '⏳ Pendente' : s === 'en_route' ? '🛵 Em Rota' : s === 'delivered' ? '✅ Entregue' : '❌ Cancelada'}
              </button>`).join('')}
          </div>
        </div>

        <div class="action-group">
          <a class="btn btn-primary" href="${mapsUrl}" target="_blank" rel="noopener">🗺️ Abrir no Maps</a>
          ${waUrl ? `<a class="btn btn-success" href="${waUrl}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}
        </div>
      </div>
      ${this.tmplBottomNav('detail')}`;
  },

  editDelivery() {
    this.navigateTo('form', this.currentDelivery);
  },

  async updateStatus(id, status) {
    this.showLoading(true);
    try {
      if (this.db) {
        await this.db.collection('entregas').doc(id).update({ status, updatedAt: new Date().toISOString() });
        const doc = await this.db.collection('entregas').doc(id).get();
        if (doc.exists) this.currentDelivery = { id: doc.id, ...doc.data() };
      } else {
        const idx = this.deliveries.findIndex(d => d.id === id);
        if (idx >= 0) {
          this.deliveries[idx].status = status;
          this.deliveries[idx].updatedAt = new Date().toISOString();
          this.saveToLocal();
          this.currentDelivery = this.deliveries[idx];
        }
      }
      this.toast('Status atualizado!', 'success');
      this.navigateTo('detail');
    } catch (e) {
      this.toast('Erro ao atualizar status', 'error');
      return;
    } finally {
      this.showLoading(false);
    }

    // Popups de WhatsApp para Em Rota e Entregue
    if (status === 'en_route' || status === 'delivered') {
      const d = this.currentDelivery;

      // Formata data DD/MM/YYYY
      let dataFmt = '';
      if (d.deliveryDate) {
        const [y, m, dia] = d.deliveryDate.split('-');
        dataFmt = `${dia}/${m}/${y}`;
      }

      const detalhes = [
        d.clientName  ? `Cliente: ${d.clientName}`   : '',
        d.address     ? `Endereço: ${d.address}`      : '',
        dataFmt       ? `Data: ${dataFmt}`             : '',
        d.deliveryTime ? `Horário: ${d.deliveryTime}` : ''
      ].filter(Boolean).join('\n');

      const msg = status === 'en_route'
        ? `Olá! Sua encomenda da Confeitaria Terezinha Doces e Salgados está em rota de entrega, até logo!\n\n${detalhes}`
        : `Olá! Sua encomenda da Confeitaria Terezinha Doces e Salgados foi entregue, obrigado pela preferência!\n\n${detalhes}`;

      const titulo        = status === 'en_route' ? '🛵 Em Rota' : '✅ Entregue';
      const clientePhone  = (d.phone || '').replace(/\D/g, '');
      const confeitariaPhone = '51994030038';

      await this.showWAModal(titulo, 'Deseja enviar mensagem para o cliente no WhatsApp?', msg, clientePhone);
      await this.showWAModal(titulo, 'Deseja enviar mensagem para a confeitaria no WhatsApp?', msg, confeitariaPhone);
    }
  },

  showWAModal(titulo, pergunta, mensagem, phone) {
    return new Promise(resolve => {
      const prev = document.getElementById('wa-modal');
      if (prev) prev.remove();

      const phoneClean = (phone || '').replace(/\D/g, '');
      const waUrl = phoneClean
        ? `https://wa.me/55${phoneClean}?text=${encodeURIComponent(mensagem)}`
        : null;

      const el = document.createElement('div');
      el.id = 'wa-modal';
      el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:500;padding:20px;';
      el.innerHTML = `
        <div style="background:#fff;border-radius:16px;padding:24px;max-width:340px;width:100%;box-shadow:0 8px 32px rgba(0,0,0,0.2);">
          <div style="font-size:18px;font-weight:800;color:#1A1A2E;margin-bottom:8px;">${titulo}</div>
          <div style="font-size:15px;color:#374151;margin-bottom:20px;">${pergunta}</div>
          ${!phoneClean ? '<p style="color:#EF4444;font-size:13px;margin-bottom:14px;">⚠️ Telefone não informado</p>' : ''}
          <div style="display:flex;gap:10px;">
            <button id="wa-nao" style="flex:1;padding:14px;border:2px solid #E5E7EB;border-radius:10px;background:#fff;font-size:15px;font-weight:600;cursor:pointer;color:#6B7280;">Não</button>
            ${waUrl ? `<a id="wa-sim" href="${waUrl}" target="_blank" rel="noopener"
              style="flex:1;padding:14px;border-radius:10px;background:#25D366;color:#fff;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none;display:flex;align-items:center;justify-content:center;gap:6px;">
              💬 Sim
            </a>` : ''}
          </div>
        </div>`;

      document.body.appendChild(el);

      const fechar = (val) => { el.remove(); resolve(val); };
      document.getElementById('wa-nao').addEventListener('click', () => fechar(false));
      if (waUrl) document.getElementById('wa-sim').addEventListener('click', () => setTimeout(() => fechar(true), 200));
      el.addEventListener('click', e => { if (e.target === el) fechar(false); });
    });
  },

  // ─── TABELA DE VALORES ────────────────────────────────────
  tmplTabela() {
    const rows = Object.entries(this.cidadesValores)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([cidade, valor]) => `
        <div class="tabela-row" id="row-${this.esc(cidade)}">
          <input class="form-input" value="${this.esc(cidade)}" placeholder="Cidade"
            style="flex:1" onchange="App._renameCity('${this.esc(cidade)}', this.value)">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-size:14px;color:var(--text-muted)">R$</span>
            <input class="form-input" type="number" min="0" value="${valor}"
              style="width:80px;text-align:right" onchange="App._setValor('${this.esc(cidade)}', this.value)">
            <button onclick="App._removeCidade('${this.esc(cidade)}')"
              style="background:none;border:none;cursor:pointer;font-size:20px;color:var(--error);padding:4px">✕</button>
          </div>
        </div>`).join('');

    return `
      <div class="topbar">
        <button class="topbar-back" onclick="App.navigateTo('list')">←</button>
        <h1>Valores de Entrega</h1>
      </div>
      <div class="main-content">
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">
          Configure o valor de frete por cidade. Alterações são aplicadas em novas entregas.
        </p>
        <div id="tabela-rows" style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px">
          ${rows}
        </div>
        <button class="btn btn-secondary btn-block" onclick="App._addCidade()" style="margin-bottom:12px">
          + Adicionar Cidade
        </button>
        <button class="btn btn-primary btn-block" onclick="App._saveTabela()">
          💾 Salvar Tabela
        </button>
      </div>
      ${this.tmplBottomNav('tabela')}`;
  },

  async _salvarValorEntrega(id, valor) {
    const v = parseFloat(valor) || 0;
    if (this.currentDelivery) this.currentDelivery.deliveryValue = v;
    try {
      if (this.db) {
        await this.db.collection('entregas').doc(id).update({ deliveryValue: v });
      } else {
        const idx = this.deliveries.findIndex(d => d.id === id);
        if (idx >= 0) { this.deliveries[idx].deliveryValue = v; this.saveToLocal(); }
      }
      this.toast('Valor atualizado!', 'success');
    } catch (e) { this.toast('Erro ao salvar valor', 'error'); }
  },

  _renameCity(oldName, newName) {
    newName = newName.trim();
    if (!newName || newName === oldName) return;
    const val = this.cidadesValores[oldName];
    delete this.cidadesValores[oldName];
    this.cidadesValores[newName] = val;
  },

  _setValor(cidade, valor) {
    this.cidadesValores[cidade] = Number(valor) || 0;
  },

  _removeCidade(cidade) {
    delete this.cidadesValores[cidade];
    this.navigateTo('tabela');
  },

  _addCidade() {
    const nome = prompt('Nome da cidade:');
    if (!nome || !nome.trim()) return;
    const valor = prompt(`Valor de entrega para ${nome.trim()} (R$):`);
    if (valor === null) return;
    this.cidadesValores[nome.trim()] = Number(valor) || 0;
    this.navigateTo('tabela');
  },

  async _saveTabela() {
    this.showLoading(true);
    try {
      await this.saveTabelaValores();
      this.toast('Tabela salva com sucesso!', 'success');
    } catch (e) {
      this.toast('Erro ao salvar tabela', 'error');
    } finally {
      this.showLoading(false);
    }
  },

  // ─── BOTTOM NAV ───────────────────────────────────────────
  tmplBottomNav(active) {
    return `
      <nav class="bottom-nav">
        <button class="nav-item ${active==='list'?'active':''}" onclick="App.navigateTo('list')">
          <span class="nav-icon">📦</span><span>Entregas</span>
        </button>
        ${this.role === 'owner' ? `
        <button class="nav-item ${active==='upload'?'active':''}" onclick="App.navigateTo('upload')">
          <span class="nav-icon">📷</span><span>Nova</span>
        </button>` : ''}
        <button class="nav-item ${active==='tabela'?'active':''}" onclick="App.navigateTo('tabela')">
          <span class="nav-icon">💰</span><span>Valores</span>
        </button>
        <button class="nav-item" onclick="App.selectRole(App.role === 'owner' ? 'driver' : 'owner')">
          <span class="nav-icon">${this.role === 'owner' ? '🛵' : '👩‍🍳'}</span>
          <span>${this.role === 'owner' ? 'Entregador' : 'Confeiteira'}</span>
        </button>
      </nav>`;
  },

  // ─── HELPERS ──────────────────────────────────────────────
  formatDateLabel(dateStr) {
    if (!dateStr) return '—';
    try {
      const [y, m, d] = dateStr.split('-');
      const date = new Date(+y, +m - 1, +d);
      const today = new Date(); today.setHours(0,0,0,0);
      const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
      if (date.getTime() === today.getTime()) return 'Hoje';
      if (date.getTime() === tomorrow.getTime()) return 'Amanhã';
      return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch { return dateStr; }
  },

  esc(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },

  showLoading(show) {
    let el = document.getElementById('loading-overlay');
    if (show && !el) {
      el = document.createElement('div');
      el.id = 'loading-overlay';
      el.className = 'loading-overlay';
      el.innerHTML = '<div class="loading-spinner">⚙️</div><p>Aguarde...</p>';
      document.body.appendChild(el);
    } else if (!show && el) {
      el.remove();
    }
  },

  toast(msg, type = 'info') {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = `toast ${type}`;
    requestAnimationFrame(() => { el.classList.add('show'); });
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3000);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
