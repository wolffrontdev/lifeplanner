const icons = {
  'Início': 'home', Planner: 'view_kanban', 'Calendário': 'calendar_month',
  Agenda: 'event_note', 'Finanças': 'account_balance_wallet', 'Hábitos': 'repeat',
  Metas: 'flag', Ajustes: 'settings'
};
const groups = [
  ['Visão geral', ['Início']],
  ['Organização', ['Planner', 'Calendário', 'Agenda']],
  ['Vida pessoal', ['Finanças', 'Hábitos', 'Metas']],
  ['Sistema', ['Ajustes']]
];
const icon = name => `<span class="side-icon material-symbols-outlined" aria-hidden="true">${name}</span>`;
const compactKey = 'lifeplanner.sidebar.compact';
const readCompact = () => {
  try { return localStorage.getItem(compactKey) === 'true'; } catch { return false; }
};
const setCompact = value => {
  document.body.classList.toggle('sidebar-compact', value);
  try { localStorage.setItem(compactKey, String(value)); } catch {}
  const button = document.querySelector('#sidebar-toggle');
  button.setAttribute('aria-label', value ? 'Expandir barra lateral' : 'Recolher barra lateral');
  button.setAttribute('aria-expanded', String(!value));
};
function closeMobile() {
  document.body.classList.remove('sidebar-open');
  document.querySelector('#mobile-menu').setAttribute('aria-expanded', 'false');
}
function openSearch() {
  const dialog = document.querySelector('#sidebar-search-dialog');
  if (!dialog.open) dialog.showModal();
  const input = dialog.querySelector('input');
  input.value = '';
  input.dispatchEvent(new Event('input'));
  input.focus();
}
export function renderSidebar(pages, current, name) {
  const nav = document.querySelector('#nav');
  nav.innerHTML = groups.map(([label, items]) => {
    const available = items.filter(p => pages.includes(p));
    if (!available.length) return '';
    return `<div class="side-group"><div class="side-group-label">${label}</div>${available.map(p =>
      `<button data-a="go" data-i="${p}" title="${p}" aria-label="${p}" ${p === current ? 'aria-current="page"' : ''} class="side-link ${p === current ? 'on' : ''}">${icon(icons[p])}<span class="side-text">${p}</span></button>`
    ).join('')}</div>`;
  }).join('');
  document.querySelector('#side-user-name').textContent = name || 'Você';
}
export function initSidebar() {
  setCompact(readCompact());
  document.querySelector('#sidebar-toggle').addEventListener('click', () => {
    if (matchMedia('(max-width: 760px)').matches) closeMobile();
    else setCompact(!document.body.classList.contains('sidebar-compact'));
  });
  document.querySelector('#mobile-menu').addEventListener('click', () => {
    const open = document.body.classList.toggle('sidebar-open');
    document.querySelector('#mobile-menu').setAttribute('aria-expanded', String(open));
  });
  document.querySelector('#sidebar-backdrop').addEventListener('click', closeMobile);
  document.querySelector('#sidebar-search').addEventListener('click', openSearch);
  document.querySelector('#mobile-search').addEventListener('click', openSearch);
  document.querySelector('#mobile-add').addEventListener('click', () => document.querySelector('#add').click());
  document.querySelector('#nav').addEventListener('click', e => { if (e.target.closest('[data-a="go"]')) closeMobile(); });
  const dialog = document.querySelector('#sidebar-search-dialog');
  const input = dialog.querySelector('input');
  const results = dialog.querySelector('#sidebar-results');
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const update = () => {
    const query = normalize(input.value.trim());
    const matches = Object.keys(icons).filter(p => normalize(p).includes(query));
    results.replaceChildren();
    for (const p of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = icon(icons[p]) + '<span>' + p + '</span>';
      button.addEventListener('click', () => {
        dialog.close();
        closeMobile();
        document.querySelector(`#nav [data-i="${p}"]`).click();
      });
      results.append(button);
    }
    if (!matches.length) results.textContent = 'Nenhuma seção encontrada.';
  };
  input.addEventListener('input', update);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); results.querySelector('button')?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); results.querySelector('button')?.focus(); }
  });
  dialog.querySelector('#close-sidebar-search').addEventListener('click', () => dialog.close());
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (!document.querySelector('#dlg').open) openSearch();
    }
    if (e.key === 'Escape') closeMobile();
  });
}
