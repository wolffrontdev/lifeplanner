import { supabase } from './supabase.js';

const TABLES = {
  tasks: 'tasks',
  events: 'events',
  tx: 'transactions',
  habits: 'habits',
  goals: 'goals',
};

function withIds(state) {
  Object.keys(TABLES).forEach(key => {
    state[key] = state[key].map(item => ({
      ...item,
      id: item.id || crypto.randomUUID(),
    }));
  });
  return state;
}

function readLocalMigration() {
  const saved = localStorage.getItem('lifeplanner');
  if (!saved) return null;
  const parsed = JSON.parse(saved);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Os dados locais do LifePlanner estão inválidos.');
  }
  return parsed;
}

async function currentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('Sua sessão expirou. Entre novamente.');
  return data.user;
}

export async function loadState(demo) {
  const user = await currentUser();
  const local = readLocalMigration();
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('name, theme')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  const tableQueries = Object.values(TABLES).map(table =>
    supabase.from(table).select('*').eq('user_id', user.id)
  );
  const tableResults = await Promise.all(tableQueries);
  tableResults.forEach(({ error }) => {
    if (error) throw error;
  });

  if (profile) {
    const values = tableResults.map(({ data }) => data || []);
    const hasData = values.some(rows => rows.length);
    if (!hasData && local) {
      const state = withIds({
        name: profile.name || local.name || 'você',
        theme: profile.theme ?? local.theme ?? null,
        tasks: local.tasks || [],
        events: local.events || [],
        tx: local.tx || [],
        habits: local.habits || [],
        goals: local.goals || [],
      });
      await syncState(state, user);
      localStorage.removeItem('lifeplanner');
      return state;
    }
    return {
      name: profile.name || 'você',
      theme: profile.theme,
      tasks: values[0],
      events: values[1],
      tx: values[2],
      habits: values[3],
      goals: values[4],
    };
  }

  const state = withIds({
    name: local?.name || user.user_metadata?.name || 'você',
    theme: local?.theme || null,
    tasks: local?.tasks || [],
    events: local?.events || [],
    tx: local?.tx || [],
    habits: local?.habits || [],
    goals: local?.goals || [],
  });
  if (!local) {
    Object.assign(state, withIds(demo()));
    state.name = user.user_metadata?.name || state.name;
  }
  await syncState(state, user);
  localStorage.removeItem('lifeplanner');
  return state;
}

export async function syncState(state, knownUser) {
  const user = knownUser || await currentUser();
  withIds(state);

  const profile = await supabase.from('profiles').upsert({
    id: user.id,
    name: state.name || 'você',
    theme: state.theme || null,
  }, { onConflict: 'id' });
  if (profile.error) throw profile.error;

  for (const [key, table] of Object.entries(TABLES)) {
    const rows = state[key].map(item => ({ ...item, user_id: user.id }));
    if (rows.length) {
      const result = await supabase.from(table).upsert(rows, { onConflict: 'id' });
      if (result.error) throw result.error;
    }

    const existing = await supabase.from(table).select('id').eq('user_id', user.id);
    if (existing.error) throw existing.error;
    const currentIds = new Set(state[key].map(item => item.id));
    const removedIds = (existing.data || [])
      .map(item => item.id)
      .filter(id => !currentIds.has(id));
    if (removedIds.length) {
      const deleted = await supabase
        .from(table)
        .delete()
        .in('id', removedIds)
        .eq('user_id', user.id);
      if (deleted.error) throw deleted.error;
    }
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
