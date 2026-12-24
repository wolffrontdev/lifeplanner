import { initSidebar, renderSidebar } from './sidebar.js';
import { loadState, signOut, syncState } from './data.js';
import { supabase } from './supabase.js';

const $ = (s) => document.querySelector(s);
const iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const today = day(0);
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const br = (s) => s ? s.split('-').reverse().slice(0, 2).join('/') : '';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

let S = {
  name: 'você',
  theme: null,
  tasks: [],
  events: [],
  tx: [],
  habits: [],
  goals: [],
};
let page = 'Início';
let sel = today;
let month = today.slice(0, 7);
let view = 'Lista';
let filter = 'Todos';
let dashboardPeriod = 'mes';
let mfaFactors = null;
let accountEmail = '';

async function save(msg) {
  try {
    await syncState(S);
    render();
    if (msg) {
      $('#toast').textContent = msg;
      clearTimeout(save.t);
      save.t = setTimeout(() => $('#toast').textContent = '', 2200);
    }
    return true;
  } catch (error) {
    $('#toast').textContent = `Não foi possível salvar: ${error.message}`;
    try {
      S = await loadState();
      render();
    } catch (loadError) {
      $('#toast').textContent = `Não foi possível carregar os dados: ${loadError.message}`;
    }
    return false;
  }
}

const F = {
  tasks: ['tarefa', [
    ['title', 'Título'],
    ['cat', 'Categoria', ['Pessoal', 'Trabalho', 'Estudos', 'Saúde', 'Finanças']],
    ['pri', 'Prioridade', ['Alta', 'Média', 'Baixa']],
    ['date', 'Prazo', 'date'],
    ['time', 'Horário', 'time'],
    ['status', 'Status', ['A fazer', 'Em andamento', 'Concluído']],
  ]],
  events: ['evento', [
    ['title', 'Título'],
    ['cat', 'Categoria', ['Pessoal', 'Trabalho', 'Saúde', 'Estudos']],
    ['date', 'Data', 'date'],
    ['time', 'Início', 'time'],
    ['end', 'Término', 'time'],
  ]],
  tx: ['movimentação', [
    ['title', 'Descrição'],
    ['type', 'Tipo', ['Despesa', 'Receita']],
    ['cat', 'Categoria', ['Moradia', 'Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Salário', 'Outros']],
    ['value', 'Valor (R$)', 'number'],
    ['date', 'Data ou vencimento', 'date'],
    ['paid', 'Pago ou recebido?', ['Sim', 'Não']],
  ]],
  habits: ['hábito', [['title', 'Nome']]],
  goals: ['meta', [
    ['title', 'Título'],
    ['desc', 'Descrição'],
    ['date', 'Prazo', 'date'],
    ['now', 'Progresso atual', 'number'],
    ['max', 'Alvo', 'number'],
  ]],
};

const CREATE_TYPES = {
  tasks: { icon: 'task_alt', label: 'Tarefa' },
  events: { icon: 'event', label: 'Evento' },
  tx: { icon: 'swap_horiz', label: 'Movimentação' },
  habits: { icon: 'repeat', label: 'Hábito' },
  goals: { icon: 'flag', label: 'Meta' },
};

function openCreatePopup() {
  const d = $('#dlg');
  d.className = 'create-dialog';
  d.innerHTML = `<div class="create-popup">
    <div class="create-popup-heading">
      <div><span>Adicionar ao planner</span><h2>Criar novo</h2></div>
      <button type="button" data-a="close" aria-label="Fechar">✕</button>
    </div>
    <div class="create-grid">${Object.keys(F).map((k) => {
      const type = CREATE_TYPES[k];
      return `<button type="button" data-a="new" data-k="${k}" class="create-option">
        <span class="material-symbols-outlined" aria-hidden="true">${type.icon}</span>
        <b>${type.label}</b>
      </button>`;
    }).join('')}</div>
  </div>`;
  if (!d.open) d.showModal();
}

function form(k, i) {
  const d = $('#dlg');
  d.className = '';
  const o = i >= 0 ? S[k][i] : {};
  d.innerHTML = `<form><div class="form-heading">${i < 0 ? '<button type="button" data-a="back-create" aria-label="Voltar às opções"><span class="material-symbols-outlined" aria-hidden="true">arrow_back</span> Voltar</button>' : ''}<h2>${i >= 0 ? 'Editar' : 'Criar'} ${F[k][0]}</h2></div>${F[k][1].map(([n, l, t]) => `<label>${l}${Array.isArray(t) ? `<select name="${n}">${t.map((v) => `<option ${o[n] === v ? 'selected' : ''}>${v}</option>`).join('')}</select>` : `<input name="${n}" type="${t || 'text'}" ${t === 'number' ? 'min="0" step="0.01"' : ''} ${['title', 'value', 'max'].includes(n) || n === 'date' && k !== 'goals' ? 'required' : ''} value="${esc(o[n] ?? (n === 'date' ? sel : ''))}">`}</label>`).join('')}<div class="form-actions"><button class="pri">Salvar</button> <button type="button" data-a="close">Cancelar</button></div></form>`;
  d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (!v.title.trim()) {
      e.target.title.setCustomValidity('Escreva um título');
      return e.target.reportValidity();
    }
    if ('max' in v && !(+v.max > 0)) return;
    const n = { ...o, ...v };
    if (k === 'habits') n.days = o.days || [];
    i >= 0 ? S[k][i] = n : S[k].push(n);
    const saved = await save('Salvo');
    if (saved) d.close();
  };
  d.showModal();
}

const acts = (k, i) => `<button data-a="edit" data-k="${k}" data-i="${i}">Editar</button><button data-a="del" data-k="${k}" data-i="${i}" aria-label="Excluir">✕</button>`;
const card = (t, h, c = '') => `<section class="c ${c}"><h2>${t}</h2>${h}</section>`;
const empty = '<p><small>Nada por aqui. Use “+ Criar” para começar.</small></p>';

const task = (t) => {
  const i = S.tasks.indexOf(t);
  const ok = t.status === 'Concluído';
  return `<div class="row"><button data-a="done" data-i="${i}" aria-label="Concluir">${ok ? '✓' : '○'}</button><span class="${ok ? 'done' : ''}">${esc(t.title)}<small>${t.cat}, prioridade ${t.pri.toLowerCase()}, ${br(t.date)} ${t.time || ''}</small></span>${acts('tasks', i)}</div>`;
};

const streak = (h) => {
  let n = 0;
  let k = h.days.includes(today) ? 0 : 1;
  while (h.days.includes(day(-k - n))) n++;
  return n;
};

const habit = (h, full) => {
  const i = S.habits.indexOf(h);
  const l = Array.from({ length: 30 }, (_, k) => h.days.includes(day(k - 29)));
  return `<div class="row"><button data-a="habit" data-i="${i}">${h.days.includes(today) ? '✓' : '○'}</button><span>${esc(h.title)}<small>${streak(h)} dias seguidos, ${Math.round(l.filter(Boolean).length / .3)}% em 30 dias</small></span>${full ? acts('habits', i) + `<div class="hist" style="width:100%">${l.map((y) => `<i class="${y ? 'y' : ''}"></i>`).join('')}</div>` : ''}</div>`;
};

const pct = (g) => Math.min(100, Math.round(g.now / g.max * 100)) || 0;
const goals = (full) => S.goals.map((g, i) => `<div class="row"><span>${esc(g.title)}<small>${full ? esc(g.desc) + ', até ' + br(g.date) + ', ' : ''}${pct(g)}%</small><div class="bar"><i style="width:${pct(g)}%"></i></div></span>${full ? acts('goals', i) : ''}</div>`).join('') || empty;

function money() {
  const m = today.slice(0, 7);
  const sum = (type, mo = m, paid) => S.tx.filter((t) => t.type === type && t.date.startsWith(mo) && (!paid || t.paid === 'Sim')).reduce((s, t) => s + +t.value, 0);
  const bal = S.tx.reduce((s, t) => s + (t.paid === 'Sim' ? (t.type === 'Receita' ? 1 : -1) * t.value : 0), 0);
  const inc = sum('Receita');
  const out = sum('Despesa', m, 1);
  const cats = {};
  S.tx.filter((t) => t.type === 'Despesa' && t.date.startsWith(m) && t.paid === 'Sim').forEach((t) => cats[t.cat] = (cats[t.cat] || 0) + +t.value);
  let a = 0;
  const col = ['#e78da8', '#e1c2b2', '#8d67a8', '#f2b7c8', '#cfaf9f', '#b394c8', '#f7dce4'];
  const e = Object.entries(cats);
  const donut = e.length ? `<div class="donut" style="background:conic-gradient(${e.map(([, v], i) => `${col[i % 7]} ${a / out * 100}% ${(a += v) / out * 100}%`)})"></div>${e.map(([c, v], i) => `<div class="row"><b style="color:${col[i % 7]}">●</b><span>${c}</span>${brl(v)}</div>`).join('')}` : empty;
  const ms = [-2, -1, 0].map((n) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    return iso(d).slice(0, 7);
  });
  const mx = Math.max(1, ...ms.flatMap((x) => [sum('Receita', x), sum('Despesa', x)]));
  const bars = `<div class="cols">${ms.map((x) => `<div><i style="height:${sum('Receita', x) / mx * 100}px"></i><i style="height:${sum('Despesa', x) / mx * 100}px"></i><br>${x.slice(5)}/${x.slice(2, 4)}</div>`).join('')}</div><small>Verde: receitas. Lilás: despesas.</small>`;
  return { bal, inc, out, donut, bars };
}

function cal() {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const n = new Date(y, m, 0).getDate();
  return `<div class="row"><button data-a="month" data-i="-1" aria-label="Mês anterior">‹</button><span>${new Date(y, m - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span><button data-a="month" data-i="1" aria-label="Próximo mês">›</button></div><div class="cal">${[...'DSTQQSS'].map((d) => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(first)}${Array.from({ length: n }, (_, i) => {
    const d = month + '-' + String(i + 1).padStart(2, '0');
    return `<button data-a="day" data-i="${d}" class="${d === sel ? 'on' : ''}">${i + 1}<br>${S.events.filter((x) => x.date === d).map(() => '<i></i>').join('')}${S.tasks.filter((x) => x.date === d).map(() => '<i style="background:var(--secondary)"></i>').join('')}</button>`;
  }).join('')}</div>`;
}

function timeline() {
  const now = new Date().toTimeString().slice(0, 5);
  const l = [...S.events.map((x, i) => ({ ...x, k: 'events', i })), ...S.tasks.map((x, i) => ({ ...x, k: 'tasks', i }))].filter((x) => x.date === sel).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const next = sel === today && l.find((x) => x.time > now);
  return l.map((x) => `<div class="row"><b>${x.time || 'Sem hora'}</b><span>${esc(x.title)}<small>${x.cat}${x.end ? ', até ' + x.end : ''}${next && next.k === x.k && next.i === x.i ? ', próximo compromisso' : ''}</small></span>${acts(x.k, x.i)}</div>`).join('') || empty;
}

function dashboardData() {
  const m = money();
  const periodStart = new Date();
  periodStart.setDate(1);
  if (dashboardPeriod === 'trimestre') periodStart.setMonth(periodStart.getMonth() - 2);
  if (dashboardPeriod === 'ano') periodStart.setMonth(0);
  const periodTx = S.tx.filter((t) => dashboardPeriod === 'mes'
    ? t.date.startsWith(today.slice(0, 7))
    : dashboardPeriod === 'ano'
      ? t.date.startsWith(today.slice(0, 4))
      : t.date >= iso(periodStart));
  const inc = periodTx.filter((t) => t.type === 'Receita').reduce((s, t) => s + +t.value, 0);
  const out = periodTx.filter((t) => t.type === 'Despesa' && t.paid === 'Sim').reduce((s, t) => s + +t.value, 0);
  const saved = inc ? Math.round((inc - out) / inc * 100) : 0;
  const cats = {};
  S.tx.filter((t) => t.type === 'Despesa' && t.date.startsWith(today.slice(0, 7)) && t.paid === 'Sim').forEach((t) => cats[t.cat] = (cats[t.cat] || 0) + +t.value);
  const categoryRows = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const months = [-5, -4, -3, -2, -1, 0].map((n) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    const mo = iso(d).slice(0, 7);
    const income = S.tx.filter((t) => t.type === 'Receita' && t.date.startsWith(mo)).reduce((s, t) => s + +t.value, 0);
    const expense = S.tx.filter((t) => t.type === 'Despesa' && t.paid === 'Sim' && t.date.startsWith(mo)).reduce((s, t) => s + +t.value, 0);
    return { label: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), income, expense };
  });
  const max = Math.max(1, ...months.flatMap((x) => [x.income, x.expense]));
  return { m, inc, out, saved, categoryRows, months, max, pending: S.tx.filter((t) => t.type === 'Despesa' && t.paid === 'Não') };
}

function mfaSection() {
  if (mfaFactors === null) return '<p>Carregando autenticação em duas etapas...</p>';
  const enabled = mfaFactors.some(factor => factor.status === 'verified');
  return enabled
    ? '<p>A autenticação em duas etapas está ativada.</p><button data-a="mfa-disable">Desativar A2F</button>'
    : '<p>A autenticação em duas etapas é opcional. Ative-a para proteger sua conta com um aplicativo autenticador.</p><button data-a="mfa-enroll">Ativar A2F</button>';
}

async function loadMfaStatus() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) {
    mfaFactors = [];
    const section = $('#mfa-section');
    if (section) section.innerHTML = `<p>Não foi possível verificar a A2F: ${esc(error.message)}</p>`;
    return;
  }
  mfaFactors = data.totp;
  const section = $('#mfa-section');
  if (section) section.innerHTML = mfaSection();
}

const P = {
  'Início'() {
    const m = money();
    const d = dashboardData();
    const greeting = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite';
    const pending = S.tasks.filter(t => t.status !== 'Concluído').length;
    const completed = S.tasks.filter(t => t.date === today && t.status === 'Concluído').length;
    const habitsDone = S.habits.filter(h => h.days.includes(today)).length;
    const tiles = [
      ['Tarefas abertas', pending, 'task_alt', 'violet', 'Planner', completed + ' concluídas hoje'],
      ['Hábitos de hoje', habitsDone + '/' + S.habits.length, 'local_fire_department', 'peach', 'Hábitos', 'Acompanhamento diário'],
      ['Metas ativas', S.goals.length, 'flag', 'mint', 'Metas', 'Acompanhar progresso'],
      ['Agenda de hoje', S.events.filter(e => e.date === today).length, 'calendar_today', 'blue', 'Agenda', 'Compromissos do dia']
    ];
    const chart = d.months.map(x => `<div class="spectra-month"><div class="spectra-bars"><i style="height:${x.income / d.max * 100}%"></i><i style="height:${x.expense / d.max * 100}%"></i></div><small>${esc(x.label)}</small></div>`).join('');
    const todayTasks = S.tasks.filter(t => t.date === today).map(t => {
      const i = S.tasks.indexOf(t);
      return `<div class="spectra-task"><button data-a="done" data-i="${i}" aria-label="Alternar conclusão">${t.status === 'Concluído' ? '✓' : '○'}</button><span><b>${esc(t.title)}</b><small>${esc(t.cat)} · ${esc(t.time || 'Sem horário')}</small></span><em>${esc(t.status)}</em></div>`;
    }).join('') || empty;
    const categories = d.categoryRows.map(([name, value], i) => `<div class="spectra-category"><div><b>${esc(name)}</b><span>${brl(value)}</span></div><div class="spectra-track"><i class="tone-${i}" style="width:${d.out ? value / d.out * 100 : 0}%"></i></div></div>`).join('') || empty;
    return `<section class="spectra">
      <div class="spectra-intro"><h1>${greeting}, ${esc(S.name)}</h1><p>Seu painel pessoal para acompanhar finanças, tarefas e objetivos.</p></div>
      <div class="spectra-top">
        <article class="spectra-panel balance-panel"><div class="panel-label"><span>Saldo disponível</span><span class="currency">🇧🇷 BRL</span></div>
          <strong class="balance-value">${brl(m.bal)}</strong><p class="balance-note"><b>${d.saved}%</b> poupado no período</p>
          <div class="balance-actions"><button data-a="new" data-k="tx">⇄ &nbsp; Movimentar</button><button data-a="go" data-i="Finanças">Ver finanças</button></div>
          <div class="wallets"><div class="panel-label"><b>Resumo do mês</b><span>BRL</span></div><div class="wallet-grid">
            <div><small>↙ Entradas</small><b>${brl(m.inc)}</b></div><div><small>↗ Saídas</small><b>${brl(m.out)}</b></div><div><small>◷ Pendentes</small><b>${d.pending.length}</b></div>
          </div></div>
        </article>
        <article class="spectra-panel graph-panel"><div class="panel-label"><div><h2>Fluxo de caixa</h2><small>Últimos 6 meses</small></div><button data-a="go" data-i="Finanças" aria-label="Abrir finanças">↗</button></div>
          <div class="spectra-legend"><span><i></i> Entradas</span><span><i></i> Saídas</span></div><div class="spectra-chart">${chart}</div>
        </article>
      </div>
      <div class="section-title"><h2>Visão geral</h2><span>Seu dia em números</span></div>
      <div class="spectra-tiles">${tiles.map(([label, val, icon, color, target, sub]) => `<button class="stat-tile ${color}" data-a="go" data-i="${target}"><span class="tile-icon material-symbols-outlined">${icon}</span><span class="tile-label">${label}</span><strong>${val}</strong><small>${sub}</small></button>`).join('')}</div>
      <div class="spectra-bottom"><article class="spectra-panel"><div class="panel-label"><h2>Tarefas de hoje</h2><button data-a="go" data-i="Planner">Abrir planner ↗</button></div>${todayTasks}</article>
      <article class="spectra-panel"><div class="panel-label"><h2>Gastos por categoria</h2></div>${categories}</article></div>
    </section>`;
  },

  Planner() {
    const l = S.tasks.filter((t) => filter === 'Todos' || t.status === filter);
    return `<h1>Planner</h1><p><select id="filter" aria-label="Status">${['Todos', 'A fazer', 'Em andamento', 'Concluído'].map((v) => `<option ${v === filter ? 'selected' : ''}>${v}</option>`).join('')}</select> <button data-a="view">Ver ${view === 'Lista' ? 'quadro' : 'lista'}</button></p><br><div class="g">${view === 'Lista' ? card('Tarefas', l.map(task).join('') || empty, 's4') : ['A fazer', 'Em andamento', 'Concluído'].map((s) => card(s, l.filter((t) => t.status === s).map(task).join('') || empty, 's4')).join('')}</div>`;
  },
  'Calendário'() {
    return `<h1>Calendário</h1><div class="g">${card('Mês', cal(), 's4')}${card('Dia ' + br(sel), timeline(), 's4')}</div>`;
  },
  Agenda() {
    return `<h1>Agenda</h1><p><input type="date" id="date" value="${sel}" aria-label="Data"></p><br><div class="c">${timeline()}</div>`;
  },
  'Finanças'() {
    const m = money();
    const u = m.inc ? Math.round(m.out / m.inc * 100) : 0;
    return `<h1>Finanças</h1><div class="g">${card('Saldo atual', `<p class="big">${brl(m.bal)}</p>`, 's2 lime')}${card('Orçamento usado', `<p class="big">${u}%</p><div class="bar"><i style="width:${Math.min(u, 100)}%"></i></div><small>Restam ${brl(m.inc - m.out)} das receitas do mês</small>`, 's2')}${card('Por categoria', m.donut, 's2')}${card('Comparação mensal', m.bars, 's2')}${card('Movimentações e contas', S.tx.map((t, i) => `<div class="row"><span>${esc(t.title)}<small>${t.cat}, ${br(t.date)}${t.paid === 'Não' ? (t.date <= day(3) ? ', ⚠ vence em breve ou venceu' : ', pendente') : ''}</small></span><b>${t.type === 'Receita' ? '+' : '−'} ${brl(t.value)}</b>${acts('tx', i)}</div>`).join('') || empty, 's4')}</div>`;
  },
  'Hábitos'() {
    return `<h1>Hábitos</h1><div class="c">${S.habits.map((h) => habit(h, 1)).join('') || empty}</div>`;
  },
  Metas() {
    return `<h1>Metas</h1><div class="c">${goals(1)}</div>`;
  },
  Ajustes() {
    const initials = (S.name || 'Você').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const counts = [['Tarefas', S.tasks.length, 'task_alt'], ['Eventos', S.events.length, 'event'], ['Hábitos', S.habits.length, 'repeat'], ['Metas', S.goals.length, 'flag']];
    const activeTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const sidebarCompact = document.body.classList.contains('sidebar-compact');
    return `<section class="settings-page">
      <div class="settings-intro"><div><span class="settings-eyebrow">PREFERÊNCIAS DO PLANNER</span><h1>Ajustes</h1><p>Personalize seu espaço e cuide dos seus dados.</p></div><span class="settings-intro-icon material-symbols-outlined" aria-hidden="true">settings</span></div>
      <div class="settings-layout">
        <div class="settings-column">
          <section class="settings-card settings-profile">
            <div class="settings-card-heading"><span class="settings-card-icon"><span class="material-symbols-outlined" aria-hidden="true">person</span></span><div><h2>Você</h2><p>Seu perfil e acesso à conta.</p></div></div>
            <div class="settings-avatar-row"><span class="settings-avatar">${esc(initials || 'V')}</span><div><b>${esc(S.name || 'Você')}</b><small>Perfil pessoal</small></div><span class="settings-account-pill">Conta ativa</span></div>
            <label class="settings-field" for="settings-name"><span><b>Nome</b><small>Usado na saudação do painel</small></span><input id="settings-name" value="${esc(S.name)}" maxlength="60" autocomplete="name"></label>
            <div class="settings-field"><span><b>E-mail</b><small>Conta conectada</small></span><span class="settings-value">${esc(accountEmail || 'E-mail não disponível')}</span></div>
            <div class="settings-security"><div><span class="material-symbols-outlined" aria-hidden="true">verified_user</span><span><b>Autenticação em duas etapas</b><small>Proteja o acesso à sua conta.</small></span></div><div id="mfa-section">${mfaSection()}</div></div>
          </section>
          <section class="settings-card settings-data-card">
            <div class="settings-card-heading"><span class="settings-card-icon"><span class="material-symbols-outlined" aria-hidden="true">database</span></span><div><h2>Seus dados</h2><p>Faça uma cópia ou restaure o planner.</p></div></div>
            <p class="settings-data-note"><span class="material-symbols-outlined" aria-hidden="true">info</span> O backup reúne tarefas, eventos, finanças, hábitos e metas em um arquivo JSON.</p>
            <div class="settings-action-row"><div><b>Backup</b><small>Salve uma cópia dos seus dados.</small></div><button type="button" class="settings-secondary-button" data-a="export-data"><span class="material-symbols-outlined" aria-hidden="true">download</span> Exportar</button></div>
            <div class="settings-action-row"><div><b>Restaurar backup</b><small>Carregue um arquivo exportado pelo LifePlanner.</small></div><button type="button" class="settings-secondary-button" data-a="import-data"><span class="material-symbols-outlined" aria-hidden="true">upload</span> Importar</button><input id="settings-import-file" type="file" accept="application/json,.json" hidden></div>
            <div class="settings-danger-actions"><button type="button" data-a="clear"><span class="material-symbols-outlined" aria-hidden="true">delete_outline</span>Apagar dados</button></div>
            <button type="button" class="settings-signout" data-a="logout"><span class="material-symbols-outlined" aria-hidden="true">logout</span>Sair da conta</button>
          </section>
        </div>
        <div class="settings-column">
          <section class="settings-card">
            <div class="settings-card-heading"><span class="settings-card-icon"><span class="material-symbols-outlined" aria-hidden="true">dashboard</span></span><div><h2>Seu planner</h2><p>Um resumo do que você acompanha.</p></div></div>
            <div class="settings-count-grid">${counts.map(([label, count, icon]) => `<div class="settings-count"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span><b>${count}</b><small>${label}</small></div>`).join('')}</div>
            <div class="settings-info-row"><span><b>Moeda</b><small>Usada nos registros financeiros</small></span><span class="settings-value">R$ · BRL</span></div>
            <div class="settings-info-row"><span><b>Conta conectada</b><small>Seus dados ficam vinculados à sua conta.</small></span><span class="settings-status"><i></i> Ativa</span></div>
          </section>
          <section class="settings-card">
            <div class="settings-card-heading"><span class="settings-card-icon"><span class="material-symbols-outlined" aria-hidden="true">palette</span></span><div><h2>Como aparece</h2><p>Preferências visuais deste dispositivo.</p></div></div>
            <div class="settings-setting-label"><b>Tema</b><small>Escolha o modo de exibição.</small></div>
            <div class="settings-choice-grid">
              <button type="button" class="settings-choice ${activeTheme === 'light' ? 'selected' : ''}" data-a="set-theme" data-i="light" aria-pressed="${activeTheme === 'light'}"><span class="settings-choice-preview light-preview"><i></i><i></i><i></i></span><span><b>Claro</b><small>Suave e iluminado</small></span><span class="settings-check material-symbols-outlined" aria-hidden="true">${activeTheme === 'light' ? 'check_circle' : 'radio_button_unchecked'}</span></button>
              <button type="button" class="settings-choice ${activeTheme === 'dark' ? 'selected' : ''}" data-a="set-theme" data-i="dark" aria-pressed="${activeTheme === 'dark'}"><span class="settings-choice-preview dark-preview"><i></i><i></i><i></i></span><span><b>Escuro</b><small>Menos brilho à noite</small></span><span class="settings-check material-symbols-outlined" aria-hidden="true">${activeTheme === 'dark' ? 'check_circle' : 'radio_button_unchecked'}</span></button>
            </div>
            <button class="settings-toggle-row" type="button" data-a="sidebar-mode" aria-pressed="${sidebarCompact}"><span class="settings-toggle-icon material-symbols-outlined" aria-hidden="true">view_sidebar</span><span><b>Barra lateral compacta</b><small>${sidebarCompact ? 'Mostrando apenas os ícones' : 'Mostrando ícones e nomes'}</small></span><span class="settings-switch ${sidebarCompact ? 'on' : ''}" aria-hidden="true"><i></i></span></button>
          </section>
        </div>
      </div>
    </section>`;
  },
};

function render() {
  renderSidebar(Object.keys(P), page, S.name);
  $('#header-date').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  S.name = esc(S.name).length ? S.name : 'você';
  const html = P[page]();
  $('#main').innerHTML = page === 'Início' ? html.replace(', ' + S.name + '!', ', ' + esc(S.name) + '!') : html;
  if (page === 'Ajustes') loadMfaStatus();
}

document.onclick = async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) {
    if (e.target.closest('#add')) {
      openCreatePopup();
    }
    return;
  }
  const { a, k, i } = b.dataset;
  const confirmar = () => {
    if (b.dataset.ok) return true;
    b.dataset.ok = 1;
    b.textContent = 'Confirmar?';
    return false;
  };
  if (a === 'go') {
    page = i;
    render();
  } else if (a === 'period') {
    dashboardPeriod = i;
    render();
  } else if (a === 'close') $('#dlg').close();
  else if (a === 'back-create') openCreatePopup();
  else if (a === 'new') {
    $('#dlg').close();
    form(k, -1);
  } else if (a === 'edit') form(k, +i);
  else if (a === 'del') {
    if (confirmar()) {
      S[k].splice(i, 1);
      await save('Excluído');
    }
  } else if (a === 'done') {
    const t = S.tasks[i];
    t.status = t.status === 'Concluído' ? 'A fazer' : 'Concluído';
    await save();
  } else if (a === 'habit') {
    const h = S.habits[i];
    h.days = h.days.includes(today) ? h.days.filter((d) => d !== today) : [...h.days, today];
    await save();
  } else if (a === 'paid') {
    S.tx[i].paid = S.tx[i].paid === 'Sim' ? 'Não' : 'Sim';
    await save();
  } else if (a === 'view') {
    view = view === 'Lista' ? 'Quadro' : 'Lista';
    render();
  } else if (a === 'day') {
    sel = i;
    render();
  } else if (a === 'month') {
    const [y, m] = month.split('-').map(Number);
    month = iso(new Date(y, m - 1 + +i, 1)).slice(0, 7);
    render();
  } else if (a === 'theme') {
    const r = document.documentElement;
    const dark = r.dataset.theme !== 'light';
    r.dataset.theme = S.theme = dark ? 'light' : 'dark';
    await save();
  } else if (a === 'set-theme') {
    document.documentElement.dataset.theme = S.theme = i;
    await save('Tema atualizado');
  } else if (a === 'sidebar-mode') {
    $('#sidebar-toggle')?.click();
    render();
  } else if (a === 'export-data') {
    const payload = { app: 'LifePlanner', version: 1, exportedAt: new Date().toISOString(), data: S };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lifeplanner-backup-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
    $('#toast').textContent = 'Backup exportado';
  } else if (a === 'import-data') {
    $('#settings-import-file')?.click();
  } else if (a === 'clear') {
    if (confirmar()) {
      S = { name: S.name, theme: S.theme, tasks: [], events: [], tx: [], habits: [], goals: [] };
      await save('Dados apagados');
    }
  } else if (a === 'mfa-enroll') {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'LifePlanner',
    });
    if (error) {
      $('#toast').textContent = `Não foi possível ativar a A2F: ${error.message}`;
      return;
    }
    const d = $('#dlg');
    d.className = '';
    d.innerHTML = `<form><h2>Ativar autenticação em duas etapas</h2><p>Escaneie o QR code no aplicativo autenticador.</p><img class="mfa-qr" src="${esc(data.totp.qr_code)}" alt="QR code para autenticação em duas etapas"><p>Ou use esta chave: <code>${esc(data.totp.secret)}</code></p><label>Código de seis dígitos<input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button class="pri">Confirmar</button> <button type="button" data-a="close">Cancelar</button></form>`;
    d.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const code = new FormData(e.target).get('code');
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: data.id,
      });
      if (challengeError) {
        $('#toast').textContent = `Não foi possível iniciar a A2F: ${challengeError.message}`;
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: data.id,
        challengeId: challengeData.id,
        code,
      });
      if (verifyError) {
        $('#toast').textContent = 'Código inválido. Tente novamente.';
        return;
      }
      d.close();
      await loadMfaStatus();
      $('#toast').textContent = 'A2F ativada';
    };
    d.showModal();
  } else if (a === 'mfa-disable') {
    if (confirmar()) {
      const factor = mfaFactors?.find(item => item.status === 'verified');
      if (!factor) {
        $('#toast').textContent = 'Nenhum fator A2F ativo foi encontrado.';
        return;
      }
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (error) {
        $('#toast').textContent = `Não foi possível desativar a A2F: ${error.message}`;
        return;
      }
      await loadMfaStatus();
      $('#toast').textContent = 'A2F desativada';
    }
  } else if (a === 'logout') {
    try {
      await signOut();
      location.replace('/login.html');
    } catch (error) {
      $('#toast').textContent = `Não foi possível sair: ${error.message}`;
    }
  }
};

document.onchange = async (e) => {
  const { id, value } = e.target;
  if (id === 'filter') {
    filter = value;
    render();
  }
  if (id === 'date' && value) {
    sel = value;
    render();
  }
  if (id === 'name' || id === 'settings-name') {
    S.name = value.trim() || 'você';
    await save('Salvo');
  }
  if (id === 'settings-import-file' && e.target.files?.[0]) {
    try {
      const imported = JSON.parse(await e.target.files[0].text());
      const candidate = imported?.data;
      const keys = ['tasks', 'events', 'tx', 'habits', 'goals'];
      if (imported?.app !== 'LifePlanner' || !candidate || keys.some(key => !Array.isArray(candidate[key]))) {
        throw new Error('Esse arquivo não parece ser um backup válido do LifePlanner.');
      }
      if (!window.confirm('Importar este backup substituirá os dados atuais do planner. Continuar?')) return;
      S = {
        name: typeof candidate.name === 'string' ? candidate.name.slice(0, 60) : 'você',
        theme: ['light', 'dark'].includes(candidate.theme) ? candidate.theme : null,
        tasks: candidate.tasks,
        events: candidate.events,
        tx: candidate.tx,
        habits: candidate.habits,
        goals: candidate.goals,
      };
      if (S.theme) document.documentElement.dataset.theme = S.theme;
      else delete document.documentElement.dataset.theme;
      const importedSuccessfully = await save('Backup restaurado');
      if (!importedSuccessfully) return;
    } catch (error) {
      $('#toast').textContent = `Não foi possível importar: ${error.message}`;
    } finally {
      e.target.value = '';
    }
  }
};

async function boot() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      showGuestMessage();
      return;
    }
    accountEmail = data.session.user.email || '';
    S = await loadState();
    if (S.theme) document.documentElement.dataset.theme = S.theme;
    initSidebar();
    render();
  } catch (error) {
    $('#main').innerHTML = `<section class="c"><h1>Não foi possível abrir o LifePlanner</h1><p>${esc(error.message)}</p><a href="/login.html">Voltar para o login</a></section>`;
  }
}

function showGuestMessage() {
  $('#main').innerHTML = `<section class="guest-access">
    <span class="material-symbols-outlined" aria-hidden="true">account_circle</span>
    <div><h1>Você ainda não tem uma conta?</h1><p>Crie sua conta para acessar o Dashboard e salvar seus dados com segurança.</p></div>
    <a href="/login.html">Criar conta ou entrar</a>
  </section>`;
}

supabase.auth.onAuthStateChange((_event, session) => {
  if (!session) showGuestMessage();
});

boot();
