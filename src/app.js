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
const T = (title, cat, pri, date, time, status) => ({ title, cat, pri, date, time, status });
const M = (title, type, cat, value, date, paid = 'Sim') => ({ title, type, cat, value, date, paid });

function demo() {
  return {
    name: 'Rayka',
    tasks: [
      T('Estudar inglês', 'Estudos', 'Alta', today, '20:00', 'A fazer'),
      T('Treinar na academia', 'Saúde', 'Média', today, '18:00', 'Em andamento'),
      T('Tomar café', 'Pessoal', 'Baixa', today, '07:00', 'Concluído'),
      T('Pagar internet', 'Finanças', 'Alta', day(1), '', 'A fazer'),
      T('Organizar o quarto', 'Pessoal', 'Baixa', day(5), '', 'A fazer'),
      T('Enviar relatório', 'Trabalho', 'Alta', day(-1), '10:00', 'Concluído'),
    ],
    events: [
      { title: 'Reunião de trabalho', cat: 'Trabalho', date: today, time: '14:00', end: '15:00' },
      { title: 'Consulta médica', cat: 'Saúde', date: day(2), time: '09:00', end: '10:00' },
      { title: 'Jantar em família', cat: 'Pessoal', date: day(4), time: '19:00', end: '21:00' },
    ],
    tx: [
      M('Salário', 'Receita', 'Salário', 5000, today),
      M('Aluguel', 'Despesa', 'Moradia', 1500, today),
      M('Mercado', 'Despesa', 'Alimentação', 700, today),
      M('Combustível', 'Despesa', 'Transporte', 300, today),
      M('Cinema e passeios', 'Despesa', 'Lazer', 400, today),
      M('Farmácia', 'Despesa', 'Saúde', 250, today),
      M('Internet', 'Despesa', 'Moradia', 120, day(1), 'Não'),
      M('Salário anterior', 'Receita', 'Salário', 5000, day(-30)),
      M('Gastos anteriores', 'Despesa', 'Moradia', 3400, day(-30)),
    ],
    habits: ['Beber 2 L de água', 'Ler 20 minutos', 'Fazer exercícios', 'Dormir 8 horas', 'Estudar 30 minutos'].map((title, i) => ({
      title,
      days: Array.from({ length: 20 }, (_, k) => day(-k)).filter((_, k) => (k + i) % (i + 3) !== 2 && !(k === 0 && i > 2)),
    })),
    goals: [
      { title: 'Economizar R$ 10.000', desc: 'Reserva de emergência', date: '2027-12-31', now: 4500, max: 10000 },
      { title: 'Ler 12 livros', desc: 'No ano', date: '2027-12-31', now: 5, max: 12 },
      { title: 'Curso de inglês', desc: 'Nível intermediário', date: '2027-06-30', now: 70, max: 100 },
    ],
  };
}

let S;
let page = 'Início';
let sel = today;
let month = today.slice(0, 7);
let view = 'Lista';
let filter = 'Todos';
let dashboardPeriod = 'mes';

try {
  S = JSON.parse(localStorage.lifeplanner);
} catch (e) {
  S = null;
}
S = S || demo();

function save(msg) {
  try {
    localStorage.lifeplanner = JSON.stringify(S);
  } catch (e) {
    msg = 'Não foi possível salvar neste navegador';
  }
  render();
  if (msg) {
    $('#toast').textContent = msg;
    clearTimeout(save.t);
    save.t = setTimeout(() => $('#toast').textContent = '', 2200);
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

function form(k, i) {
  const d = $('#dlg');
  const o = i >= 0 ? S[k][i] : {};
  d.innerHTML = `<form><h2>${i >= 0 ? 'Editar' : 'Criar'} ${F[k][0]}</h2>${F[k][1].map(([n, l, t]) => `<label>${l}${Array.isArray(t) ? `<select name="${n}">${t.map((v) => `<option ${o[n] === v ? 'selected' : ''}>${v}</option>`).join('')}</select>` : `<input name="${n}" type="${t || 'text'}" ${t === 'number' ? 'min="0" step="0.01"' : ''} ${['title', 'value', 'max'].includes(n) || n === 'date' && k !== 'goals' ? 'required' : ''} value="${esc(o[n] ?? (n === 'date' ? sel : ''))}">`}</label>`).join('')}<button class="pri">Salvar</button> <button type="button" data-a="close">Cancelar</button></form>`;
  d.querySelector('form').onsubmit = (e) => {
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
    d.close();
    save('Salvo');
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

const P = {
  'Início'() {
    const d = dashboardData();
    const reserve = S.goals[0];
    const periodLabels = { mes: 'Dezembro', trimestre: 'Trimestre', ano: 'Ano' };
    const categoryBars = d.categoryRows.map(([name, value], i) => `<div class="category-row"><div><span>${esc(name)}</span><b>${brl(value)}</b></div><div class="category-track"><i class="category-${i}" style="width:${d.out ? Math.round(value / d.out * 100) : 0}%"></i></div></div>`).join('') || empty;
    const chart = d.months.map((x) => `<div class="cashflow-month"><div class="cashflow-bars"><i class="income" style="height:${x.income / d.max * 100}%"></i><i class="expense" style="height:${x.expense / d.max * 100}%"></i></div><small>${esc(x.label)}</small></div>`).join('');
    const bills = d.pending.map((t) => {
      const i = S.tx.indexOf(t);
      return `<div class="bill-row"><button data-a="paid" data-i="${i}" aria-label="Marcar ${esc(t.title)} como paga">○</button><span>${esc(t.title)}<small>Vence ${br(t.date)} · ${esc(t.cat)}</small></span><b>${brl(t.value)}</b></div>`;
    }).join('') || empty;
    const goalCards = S.goals.slice(0, 2).map((g) => `<article class="dashboard-card goal-card"><div><span class="material-symbols-outlined" aria-hidden="true">${g.title.toLowerCase().includes('econom') ? 'savings' : 'flag'}</span><b>${esc(g.title)}</b><em>${pct(g)}%</em></div><small>${brl(g.now)} de ${brl(g.max)}</small><div class="category-track"><i style="width:${pct(g)}%"></i></div></article>`).join('') || empty;
    return `<section class="finance-dashboard">
      <div class="dashboard-heading"><div><h1>Dashboard Financeiro</h1><p>Organização financeira, fluxo de caixa e metas · ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p></div><div class="period-selector" role="tablist" aria-label="Período do dashboard">${Object.keys(periodLabels).map((p) => `<button data-a="period" data-i="${p}" class="${p === dashboardPeriod ? 'on' : ''}" role="tab" aria-selected="${p === dashboardPeriod}">${periodLabels[p]}</button>`).join('')}</div></div>
      <div class="finance-top-grid">
        <article class="dashboard-hero"><div><h2>Saldo disponível</h2><span>${d.saved}% poupado</span></div><p>${brl(d.m.bal)}</p><small>Gastos do período: ${brl(d.out)}</small></article>
        <div class="finance-kpis"><article class="dashboard-card"><small><span class="material-symbols-outlined success" aria-hidden="true">arrow_downward</span>Entradas</small><p>${brl(d.inc)}</p><em>Renda do período</em></article><article class="dashboard-card"><small><span class="material-symbols-outlined error" aria-hidden="true">arrow_upward</span>Saídas</small><p>${brl(d.out)}</p><em>${d.inc ? Math.round(d.out / d.inc * 100) : 0}% usado</em></article></div>
        <article class="dashboard-card reserve-card"><div><small>Reserva de emergência</small><span class="material-symbols-outlined" aria-hidden="true">savings</span></div><p>${brl(reserve?.now || 0)}</p><div class="category-track"><i style="width:${reserve ? pct(reserve) : 0}%"></i></div><em>${reserve ? pct(reserve) : 0}% de ${brl(reserve?.max || 0)}</em></article>
      </div>
      <div class="finance-middle-grid">
        <article class="dashboard-card cashflow-card"><div class="dashboard-card-heading"><div><h2>Fluxo de caixa mensal</h2><p>Entradas e saídas nos últimos 6 meses</p></div><div class="chart-legend"><span><i class="income"></i>Entradas</span><span><i class="expense"></i>Saídas</span></div></div><div class="cashflow-chart">${chart}</div></article>
        <article class="dashboard-card"><div class="dashboard-card-heading"><h2>Orçamento por categoria</h2><span>${d.inc ? Math.round(d.out / d.inc * 100) : 0}% usado</span></div>${categoryBars}</article>
      </div>
      <div class="finance-bottom-grid">
        <article class="dashboard-card"><div class="dashboard-card-heading"><h2>Contas a pagar</h2><span>${d.pending.length} pendentes</span></div>${bills}</article>
        <article class="dashboard-card"><h2>Caixinhas e metas</h2>${goalCards}</article>
      </div>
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
    return `<h1>Ajustes</h1><div class="c"><p><label>Seu nome <input id="name" value="${esc(S.name)}"></label></p><br><button data-a="theme">Alternar tema claro ou escuro</button> <button data-a="clear">Apagar todos os dados</button> <button data-a="demo">Restaurar demonstração</button></div>`;
  },
};

function render() {
  $('#nav').innerHTML = Object.keys(P).map((p) => `<button data-a="go" data-i="${p}" class="${p === page ? 'on' : ''}">${p}</button>`).join('');
  $('#header-date').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  S.name = esc(S.name).length ? S.name : 'você';
  const html = P[page]();
  $('#main').innerHTML = page === 'Início' ? html.replace(', ' + S.name + '!', ', ' + esc(S.name) + '!') : html;
}

document.onclick = (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) {
    if (e.target.id === 'add') {
      const d = $('#dlg');
      d.innerHTML = '<h2>O que você quer criar?</h2>' + Object.keys(F).map((k) => `<button data-a="new" data-k="${k}">${F[k][0]}</button> `).join('') + '<button data-a="close">Cancelar</button>';
      d.showModal();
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
  else if (a === 'new') {
    $('#dlg').close();
    form(k, -1);
  } else if (a === 'edit') form(k, +i);
  else if (a === 'del') {
    if (confirmar()) {
      S[k].splice(i, 1);
      save('Excluído');
    }
  } else if (a === 'done') {
    const t = S.tasks[i];
    t.status = t.status === 'Concluído' ? 'A fazer' : 'Concluído';
    save();
  } else if (a === 'habit') {
    const h = S.habits[i];
    h.days = h.days.includes(today) ? h.days.filter((d) => d !== today) : [...h.days, today];
    save();
  } else if (a === 'paid') {
    S.tx[i].paid = S.tx[i].paid === 'Sim' ? 'Não' : 'Sim';
    save();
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
    const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
    r.dataset.theme = S.theme = dark ? 'light' : 'dark';
    save();
  } else if (a === 'clear') {
    if (confirmar()) {
      S = { name: S.name, theme: S.theme, tasks: [], events: [], tx: [], habits: [], goals: [] };
      save('Dados apagados');
    }
  } else if (a === 'demo') {
    if (confirmar()) {
      S = demo();
      save('Demonstração restaurada');
    }
  }
};

document.onchange = (e) => {
  const { id, value } = e.target;
  if (id === 'filter') {
    filter = value;
    render();
  }
  if (id === 'date' && value) {
    sel = value;
    render();
  }
  if (id === 'name') {
    S.name = value.trim() || 'você';
    save('Salvo');
  }
};

if (S.theme) document.documentElement.dataset.theme = S.theme;
render();
