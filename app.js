const DB_STUDENTS = 'fitmuxpay_students';
const DB_EXPENSES = 'fitmuxpay_expenses';
const DB_PIX = 'fitmuxpay_pix';

const initStudents = [
  { id: 1, name: 'Carlos Eduardo', phone: '5511999999999', value: 250, dueDay: 10, paid: true },
  { id: 2, name: 'Mariana Costa', phone: '5511988888888', value: 300, dueDay: 15, paid: false },
  { id: 3, name: 'João Pedro', phone: '5511977777777', value: 200, dueDay: 5, paid: false }
];

const initExpenses = [
  { id: 101, title: 'Ginásio / Box', value: 180 },
  { id: 102, title: 'Ferramentas / Internet', value: 70 }
];

let tab = 'students';
let pix = localStorage.getItem(DB_PIX) || 'seuemail@pix.com';
let editPix = false;
let copied = false;
let openForm = false;
let editId = null;
let filterMode = 'all';
let search = '';
let sortMode = 'dueDay';
let zapMode = 'reminder';
let openJson = false;
let jsonDraft = '';
let notice = '';

function loadList(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(data) ? data : fallback;
  } catch {
    return fallback;
  }
}

let students = loadList(DB_STUDENTS, initStudents);
let expenses = loadList(DB_EXPENSES, initExpenses);

const brl = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function persist() {
  localStorage.setItem(DB_PIX, pix);
  localStorage.setItem(DB_STUDENTS, JSON.stringify(students));
  localStorage.setItem(DB_EXPENSES, JSON.stringify(expenses));
}

function flash(msg) {
  notice = msg;
  setTimeout(() => {
    notice = '';
    draw();
  }, 2400);
}

function dueBadge(s) {
  const today = new Date().getDate();
  const day = Number(s.dueDay);
  if (s.paid) return { t: 'Pago', bg: 'rgba(16,185,129,.16)', c: '#34d399' };
  if (day < today) return { t: `Atrasou dia ${day}`, bg: 'rgba(239,68,68,.18)', c: '#f87171' };
  if (day === today) return { t: 'Vence hoje', bg: 'rgba(251,191,36,.2)', c: '#fbbf24' };
  return { t: `Vence dia ${day}`, bg: 'rgba(56,189,248,.15)', c: '#38bdf8' };
}

function zapText(s) {
  const val = brl(s.value);
  const day = Number(s.dueDay);
  if (zapMode === 'today') {
    return `Olá, ${s.name}! A passar para lembrar que a sua mensalidade de Personal Trainer (${val}) vence *hoje* (dia ${day}).\n\nChave Pix:\n*${pix}*\n\nQualquer dúvida estou por aqui! 💪`;
  }
  if (zapMode === 'overdue') {
    return `Olá, ${s.name}! Tudo bem? Reparei que a mensalidade (${val}), com vencimento no dia ${day}, ainda consta em aberto.\n\nChave Pix:\n*${pix}*\n\nSe já tiver pago, avisa-me por aqui!`;
  }
  return `Olá, ${s.name}! Tudo bem? Lembrete da sua mensalidade de Personal Trainer (${val}), vencimento dia ${day}.\n\nChave Pix:\n*${pix}*\n\nÀ disposição! 💪`;
}

function filteredStudents() {
  return students
    .filter((s) => {
      if (filterMode === 'paid' && !s.paid) return false;
      if (filterMode === 'pending' && s.paid) return false;
      if (search.trim() && !s.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortMode === 'value') return Number(b.value) - Number(a.value);
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      return Number(a.dueDay) - Number(b.dueDay);
    });
}

function studentsView(rec, pend, exp, pct) {
  const today = new Date().getDate();
  const late = students.filter((s) => !s.paid && Number(s.dueDay) < today).length;
  const dueNow = students.filter((s) => !s.paid && Number(s.dueDay) === today).length;
  const editing = students.find((s) => s.id === editId) || null;
  const list = filteredStudents();

  return `
    <div class="hero-card">
      <div class="hero-top">
        <div>
          <span class="hero-label">Faturação Prevista no Mês</span>
          <div class="hero-amount">${brl(exp)}</div>
        </div>
        <div class="percent-badge">${pct}% recebido</div>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="mini-grid">
        <div class="mini-box"><span class="mini-label">● Recebido</span><strong class="mini-value green">${brl(rec)}</strong></div>
        <div class="mini-box"><span class="mini-label">● A Receber</span><strong class="mini-value amber">${brl(pend)}</strong></div>
      </div>
    </div>

    <div class="pix-card">
      <div class="pix-header">
        <span class="pix-title">⚡ Chave Pix para Cobrança</span>
        <div class="pix-actions">
          <button class="small-btn" id="bCopyPix">${copied ? 'Copiado!' : 'Copiar'}</button>
          <button class="small-btn" id="bEditPix">${editPix ? 'Concluir' : 'Alterar'}</button>
        </div>
      </div>
      ${editPix ? `<input id="iPix" type="text" value="${pix}" style="margin-top:10px" />` : `<div class="pix-key">${pix}</div>`}
    </div>

    <button class="primary-btn" id="bToggleForm">
      ${openForm ? '✕ Fechar Formulário' : editing ? '✏️ A Editar Aluno' : '+ Adicionar Novo Aluno'}
    </button>

    ${openForm ? `
      <form class="form-card" id="fStudent">
        <div class="form-header">
          <h3>${editing ? 'Editar Aluno' : 'Novo Aluno'}</h3>
          ${editing ? `<button type="button" class="small-btn" id="bCancelEdit">Cancelar</button>` : ''}
        </div>
        <input id="iName" type="text" value="${editing ? editing.name : ''}" placeholder="Nome do aluno" required />
        <input id="iPhone" type="tel" value="${editing ? editing.phone : ''}" placeholder="WhatsApp com DDD (ex: 11999999999)" required />
        <div class="row-2">
          <input id="iVal" type="number" step="0.01" value="${editing ? editing.value : ''}" placeholder="Valor (R$)" required />
          <input id="iDay" type="number" min="1" max="31" value="${editing ? editing.dueDay : ''}" placeholder="Dia venc. (1-31)" required />
        </div>
        <button class="save-btn" type="submit">${editing ? 'Guardar Alterações' : 'Guardar Aluno'}</button>
      </form>
    ` : ''}

    ${(late > 0 || dueNow > 0) ? `<div class="alert-strip">📌 Hoje: <strong>${dueNow}</strong> a vencer e <strong>${late}</strong> em atraso.</div>` : ''}

    <div class="search-sort-grid">
      <input id="iSearch" type="search" value="${search}" placeholder="Procurar aluno..." />
      <select id="sSort">
        <option value="dueDay" ${sortMode === 'dueDay' ? 'selected' : ''}>Ordenar: Vencimento</option>
        <option value="value" ${sortMode === 'value' ? 'selected' : ''}>Ordenar: Maior valor</option>
        <option value="name" ${sortMode === 'name' ? 'selected' : ''}>Ordenar: Nome A-Z</option>
      </select>
    </div>

    <div class="section-header">
      <h2>Alunos (${list.length})</h2>
      <div class="filter-group">
        <button class="filter-btn ${filterMode === 'all' ? 'active' : ''}" data-f="all">Todos</button>
        <button class="filter-btn ${filterMode === 'pending' ? 'active' : ''}" data-f="pending">Pendentes</button>
        <button class="filter-btn ${filterMode === 'paid' ? 'active' : ''}" data-f="paid">Pagos</button>
      </div>
    </div>

    <div class="pix-card" style="padding:10px 12px;">
      <div class="pix-header">
        <span class="pix-title">💬 Mensagem do WhatsApp:</span>
        <select id="sZap" style="width:auto;padding:5px 8px;font-size:12px;">
          <option value="reminder" ${zapMode === 'reminder' ? 'selected' : ''}>Lembrete</option>
          <option value="today" ${zapMode === 'today' ? 'selected' : ''}>Vence hoje</option>
          <option value="overdue" ${zapMode === 'overdue' ? 'selected' : ''}>Atrasado</option>
        </select>
      </div>
    </div>

    <div class="list">
      ${list.length === 0 ? `<div class="empty-state">Nenhum aluno encontrado.</div>` : list.map((s) => {
        const b = dueBadge(s);
        return `
          <div class="student-card">
            <div class="student-top">
              <div>
                <h3 class="student-name">${s.name}</h3>
                <div class="student-meta"><strong style="color:#f8fafc">${brl(s.value)}</strong> • +${s.phone} • Dia ${Number(s.dueDay)}</div>
              </div>
              <span class="badge" style="background:${b.bg};color:${b.c}">${b.t}</span>
            </div>
            <div class="actions-row">
              <button class="action-btn ${s.paid ? 'btn-pending' : 'btn-paid'}" data-paid="${s.id}">${s.paid ? '↩ Pendente' : '✓ Pago'}</button>
              ${!s.paid ? `<button class="zap-btn" data-zap="${s.id}">Cobrar no Zap</button>` : ''}
              <button class="icon-btn" data-edit="${s.id}">✏️</button>
              <button class="icon-btn" data-del="${s.id}">🗑️</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function financesView(rec, pend, exp) {
  const paidN = students.filter((s) => s.paid).length;
  const avg = students.length ? exp / students.length : 0;
  const out = expenses.reduce((a, x) => a + Number(x.value || 0), 0);
  const net = rec - out;

  return `
    <div class="hero-card">
      <div class="hero-top">
        <div>
          <span class="hero-label">Saldo Líquido (Recebido - Contas)</span>
          <div class="hero-amount ${net >= 0 ? 'green' : 'red'}">${brl(net)}</div>
        </div>
        <div class="percent-badge">${paidN}/${students.length} pagos</div>
      </div>
      <div class="mini-grid" style="margin-top:14px;">
        <div class="mini-box"><span class="mini-label">Total Recebido</span><strong class="mini-value green">${brl(rec)}</strong></div>
        <div class="mini-box"><span class="mini-label">Total de Contas</span><strong class="mini-value red">${brl(out)}</strong></div>
        <div class="mini-box"><span class="mini-label">Ainda a Receber</span><strong class="mini-value amber">${brl(pend)}</strong></div>
        <div class="mini-box"><span class="mini-label">Média por Aluno</span><strong class="mini-value">${brl(avg)}</strong></div>
      </div>
    </div>

    <div class="tools-card">
      <h3 class="tools-title">🧾 Adicionar Conta / Custo do Mês</h3>
      <form id="fExpense" style="display:flex;flex-direction:column;gap:10px;">
        <input id="iExpTitle" type="text" placeholder="Ex: Ginásio, luz, plataforma..." required />
        <div class="row-2">
          <input id="iExpVal" type="number" step="0.01" placeholder="Valor (R$)" required />
          <button class="save-btn" type="submit">+ Somar Conta</button>
        </div>
      </form>
    </div>

    <div class="section-header"><h2>Contas Lançadas (${expenses.length})</h2></div>
    <div class="list">
      ${expenses.length === 0 ? `<div class="empty-state">Nenhuma conta registada ainda.</div>` : expenses.map((x) => `
        <div class="expense-item">
          <span class="expense-name">${x.title}</span>
          <div class="expense-right">
            <strong class="red">${brl(x.value)}</strong>
            <button class="icon-btn" data-xdel="${x.id}">🗑️</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function bindEvents() {
  document.getElementById('bTabStudents').onclick = () => { tab = 'students'; draw(); };
  document.getElementById('bTabFinances').onclick = () => { tab = 'finances'; draw(); };

  const bCopyPix = document.getElementById('bCopyPix');
  if (bCopyPix) {
    bCopyPix.onclick = () => {
      navigator.clipboard?.writeText(pix).catch(() => {});
      copied = true;
      draw();
      setTimeout(() => { copied = false; draw(); }, 1800);
    };
  }

  const bEditPix = document.getElementById('bEditPix');
  if (bEditPix) {
    bEditPix.onclick = () => {
      if (editPix) {
        const val = document.getElementById('iPix')?.value.trim();
        if (val) { pix = val; persist(); flash('Chave Pix atualizada!'); }
      }
      editPix = !editPix;
      draw();
    };
  }

  const bToggleForm = document.getElementById('bToggleForm');
  if (bToggleForm) {
    bToggleForm.onclick = () => {
      openForm = !openForm;
      if (!openForm) editId = null;
      draw();
    };
  }

  const bCancelEdit = document.getElementById('bCancelEdit');
  if (bCancelEdit) {
    bCancelEdit.onclick = () => { editId = null; openForm = false; draw(); };
  }

  const fStudent = document.getElementById('fStudent');
  if (fStudent) {
    fStudent.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('iName').value.trim();
      const raw = document.getElementById('iPhone').value.replace(/\D/g, '');
      const value = Number(document.getElementById('iVal').value);
      const dueDay = Number(document.getElementById('iDay').value);
      if (!name || !raw || !value || !dueDay) return;
      const phone = raw.startsWith('55') ? raw : `55${raw}`;
      if (editId !== null) {
        students = students.map((s) => (s.id === editId ? { ...s, name, phone, value, dueDay } : s));
        flash('Dados do aluno atualizados!');
      } else {
        students.unshift({ id: Date.now(), name, phone, value, dueDay, paid: false });
        flash('Aluno registado!');
      }
      editId = null;
      openForm = false;
      persist();
      draw();
    };
  }

  const iSearch = document.getElementById('iSearch');
  if (iSearch) {
    iSearch.oninput = (e) => {
      search = e.target.value;
      draw();
      const el = document.getElementById('iSearch');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    };
  }

  const sSort = document.getElementById('sSort');
  if (sSort) sSort.onchange = (e) => { sortMode = e.target.value; draw(); };

  const sZap = document.getElementById('sZap');
  if (sZap) sZap.onchange = (e) => { zapMode = e.target.value; draw(); };

  document.querySelectorAll('[data-f]').forEach((b) => {
    b.onclick = () => { filterMode = b.getAttribute('data-f'); draw(); };
  });

  document.querySelectorAll('[data-paid]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.getAttribute('data-paid'));
      students = students.map((s) => (s.id === id ? { ...s, paid: !s.paid } : s));
      persist();
      draw();
    };
  });

  document.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => {
      editId = Number(b.getAttribute('data-edit'));
      openForm = true;
      draw();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });

  document.querySelectorAll('[data-zap]').forEach((b) => {
    b.onclick = () => {
      const s = students.find((x) => x.id === Number(b.getAttribute('data-zap')));
      if (!s) return;
      window.open(`https://wa.me/${s.phone}?text=${encodeURIComponent(zapText(s))}`, '_blank');
    };
  });

  document.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.getAttribute('data-del'));
      const target = students.find((s) => s.id === id);
      if (!window.confirm(`Desejas excluir ${target ? target.name : 'este aluno'}?`)) return;
      students = students.filter((s) => s.id !== id);
      if (editId === id) { editId = null; openForm = false; }
      persist();
      flash('Aluno excluído.');
      draw();
    };
  });

  const fExpense = document.getElementById('fExpense');
  if (fExpense) {
    fExpense.onsubmit = (e) => {
      e.preventDefault();
      const title = document.getElementById('iExpTitle').value.trim();
      const value = Number(document.getElementById('iExpVal').value);
      if (!title || !value) return;
      expenses.unshift({ id: Date.now(), title, value });
      persist();
      flash('Conta adicionada!');
      draw();
    };
  }

  document.querySelectorAll('[data-xdel]').forEach((b) => {
    b.onclick = () => {
      const id = Number(b.getAttribute('data-xdel'));
      if (!window.confirm('Desejas remover esta conta?')) return;
      expenses = expenses.filter((x) => x.id !== id);
      persist();
      flash('Conta removida.');
      draw();
    };
  });

  document.getElementById('bExport').onclick = () => {
    jsonDraft = JSON.stringify({ pix, students, expenses }, null, 2);
    openJson = true;
    navigator.clipboard?.writeText(jsonDraft).catch(() => {});
    flash('Cópia JSON gerada e copiada!');
    draw();
  };

  document.getElementById('bToggleJson').onclick = () => {
    openJson = !openJson;
    if (openJson && !jsonDraft) jsonDraft = JSON.stringify({ pix, students, expenses }, null, 2);
    draw();
  };

  const bImport = document.getElementById('bImport');
  if (bImport) {
    bImport.onclick = () => {
      try {
        const parsed = JSON.parse(document.getElementById('tJson').value);
        if (!Array.isArray(parsed.students)) { flash('JSON inválido: falta "students".'); return; }
        students = parsed.students;
        if (Array.isArray(parsed.expenses)) expenses = parsed.expenses;
        if (typeof parsed.pix === 'string' && parsed.pix.trim()) pix = parsed.pix.trim();
        persist();
        openJson = false;
        flash('Cópia restaurada com sucesso!');
        draw();
      } catch {
        flash('Erro ao ler o JSON.');
      }
    };
  }

  document.getElementById('bResetMonth').onclick = () => {
    if (!window.confirm('Desejas marcar todos os alunos como PENDENTES para iniciar um novo mês?')) return;
    students = students.map((s) => ({ ...s, paid: false }));
    persist();
    flash('Mês virado: todos os alunos voltaram para Pendente.');
    draw();
  };
}

function draw() {
  const rec = students.filter((s) => s.paid).reduce((a, s) => a + Number(s.value || 0), 0);
  const pend = students.filter((s) => !s.paid).reduce((a, s) => a + Number(s.value || 0), 0);
  const exp = rec + pend;
  const pct = exp > 0 ? Math.min(100, Math.round((rec / exp) * 100)) : 0;

  document.getElementById('app').innerHTML = `
    <div class="container">
      <div class="pill">MVP • FITMUXPAY</div>
      <h1 class="logo">Fitmux<span>pay</span></h1>
      <p class="subtitle">Gestão de mensalidades e cobranças via WhatsApp</p>
      <div class="tabs-nav">
        <button class="tab-btn ${tab === 'students' ? 'active' : ''}" id="bTabStudents">👥 Alunos (${students.length})</button>
        <button class="tab-btn ${tab === 'finances' ? 'active' : ''}" id="bTabFinances">💰 Ganhos & Contas</button>
      </div>
      ${tab === 'students' ? studentsView(rec, pend, exp, pct) : financesView(rec, pend, exp)}
      <div class="tools-card">
        <h3 class="tools-title">⚙️ Ciclo Mensal e Cópia de Segurança</h3>
        <div class="tools-grid">
          <button class="tool-btn" id="bExport">Copiar JSON</button>
          <button class="tool-btn" id="bToggleJson">${openJson ? 'Fechar JSON' : 'Colar / Restaurar JSON'}</button>
        </div>
        ${openJson ? `
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">
            <textarea id="tJson" placeholder="Cola aqui uma cópia JSON guardada...">${jsonDraft}</textarea>
            <button class="save-btn" id="bImport">Restaurar Cópia</button>
          </div>
        ` : ''}
        <button class="danger-btn" id="bResetMonth">🔄 Virar o Mês (Marcar Todos como Pendentes)</button>
        ${notice ? `<div class="feedback-banner">${notice}</div>` : ''}
      </div>
    </div>
  `;
  bindEvents();
}

draw();
