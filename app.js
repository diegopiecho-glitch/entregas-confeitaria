// ============================================================
// MINHAS ENTREGAS CONFEITARIA — App Principal
// ============================================================

const App = {
  db: null,
  role: null, // 'owner' | 'driver'
  view: 'splash',
  deliveries: [],
  currentDelivery: null,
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
    if (this.view === 'list') this.renderListContent();
  },

  saveToLocal() {
    localStorage.setItem('mec_deliveries', JSON.stringify(this.deliveries));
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
    let html = `<div class="section-header"><span class="section-title">Entregas</span><span class="section-count">${list.length}</span></div>`;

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
          <span class="card-time">🕐 ${d.deliveryTime || '--:--'}</span>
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

  // ─── OCR via Gemini Vision ────────────────────────────────
  async runOCR() {
    if (!window.GEMINI_API_KEY) {
      this.toast('Chave Gemini não configurada.', 'error');
      return;
    }

    document.getElementById('app').innerHTML = `
      <div class="topbar"><h1>Lendo com IA...</h1></div>
      <div class="main-content">
        <div class="ocr-loading">
          <div class="ocr-spinner">🤖</div>
          <p style="font-size:16px;font-weight:700;color:var(--primary)">Gemini está lendo o pedido...</p>
          <div class="ocr-status">Aguarde alguns segundos</div>
        </div>
      </div>`;

    try {
      const base64   = this._imageData.split(',')[1];
      const mimeType = this._imageData.match(/data:([^;]+);/)?.[1] || 'image/jpeg';
      const ano      = new Date().getFullYear();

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
- "2 IRMÃOS" ou "2 IRMAOS" ou "2 Irmãos" → "Dois Irmãos"

Retorne APENAS um objeto JSON válido e nada mais. Sem markdown, sem explicações.
Exemplo: {"clientName":"Rosiclei","address":"R. Liberato Susano, Vieira da Cunha, n°50, Sapiranga","phone":"91766230","deliveryDate":"${ano}-05-30","deliveryTime":"15:00","observations":""}`;

      const payload = JSON.stringify({
        contents: [{ parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: base64 } }
        ]}],
        generationConfig: { temperature: 0, maxOutputTokens: 1024 }
      });

      const MAX_TENTATIVAS = 4;
      let res, json;

      for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
        const statusEl = document.querySelector('.ocr-status');
        if (statusEl) statusEl.textContent = tentativa === 1 ? 'Aguarde alguns segundos...' : `Tentativa ${tentativa} de ${MAX_TENTATIVAS}...`;

        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': window.GEMINI_API_KEY
            },
            body: payload
          }
        );
        json = await res.json();

        if (res.ok) break;

        const msg = json.error?.message || '';
        const isBusy = msg.includes('demand') || msg.includes('overloaded') || msg.includes('retry') || msg.includes('503');

        if (!isBusy || tentativa === MAX_TENTATIVAS) {
          throw new Error(isBusy ? 'Gemini sobrecarregado. Tente novamente em alguns minutos.' : msg);
        }

        // Espera crescente: 3s, 5s, 8s
        const espera = [3000, 5000, 8000][tentativa - 1] || 8000;
        if (statusEl) statusEl.textContent = `Aguardando ${espera/1000}s antes de tentar novamente...`;
        await new Promise(r => setTimeout(r, espera));
      }

      if (!res.ok) throw new Error(json.error?.message || 'Erro na API Gemini');

      // Gemini 2.5 retorna partes de "thinking" (thought:true) + resposta final
      // Filtra apenas as partes de resposta (não-thinking)
      const parts = json.candidates[0].content.parts || [];
      const responseParts = parts.filter(p => !p.thought);
      const allText = responseParts.map(p => p.text || '').join('\n');
      console.log('[Gemini] Resposta final:', allText);

      // Extrai o objeto JSON completo (greedy: do primeiro { até o último })
      const jsonMatch = allText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        // Mostra o que o Gemini retornou para diagnóstico
        document.getElementById('app').innerHTML = `
          <div class="topbar"><button class="topbar-back" onclick="App.navigateTo('upload')">←</button><h1>Nova Entrega</h1></div>
          <div class="main-content">
            <div class="setup-banner">
              <strong>⚠️ Gemini não retornou JSON</strong>
              <p style="margin-top:8px;font-size:12px;word-break:break-all">${App.esc(allText.slice(0,300))}</p>
            </div>
            <button class="btn btn-primary btn-block" onclick="App.runOCR()">🔄 Tentar novamente</button>
            <br>
            <button class="btn btn-ghost btn-block" onclick="App.skipOCR()">✏️ Preencher manualmente</button>
          </div>`;
        return;
      }
      const extracted = JSON.parse(jsonMatch[0]);

      // Normaliza abreviações de cidade no endereço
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
      console.error('Gemini OCR error:', e);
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
        // Reload current delivery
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
