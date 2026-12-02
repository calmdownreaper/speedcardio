// Optional Google login + progress sync (Supabase). The site works unchanged without signing in:
// everything stays in localStorage, and signing in only mirrors the progress keys to the user's own rows.
import { getStreak, STREAK_KEY } from './streak.js';
import { openProfile } from './profile.js';

const SUPABASE_URL = 'https://vncmufkeixkwfzvkfzcy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MHa3GY74pOw5lZ_YGTaUBg_2PXzR234'; // publishable: safe in the browser, RLS protects the rows
const SDK = 'https://esm.sh/@supabase/supabase-js@2';

// Progress only. Theme, accent and mute stay per device.
const SYNC_RE = /^(typing1:|(sc2_|sg1_|sm2_)(progress|state_)|slides_stats_|aulas:|anatomy_language$|meaning_hints$|streak:v1$)/;
export const isSyncKey = key => SYNC_RE.test(key);

const isObj = v => Boolean(v && typeof v === 'object' && !Array.isArray(v));
const isSrs = v => isObj(v) && typeof v.due === 'string' && typeof v.box === 'number';

// Merge two parsed values, never losing progress. `a` is local, `b` is remote.
export function mergeValue(a, b) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (isSrs(a) && isSrs(b)) {
    const la = String(a.last || ''), lb = String(b.last || '');
    if (la !== lb) return la > lb ? a : b;
    return (b.attempts || 0) > (a.attempts || 0) ? b : a;
  }
  if (isObj(a) && isObj(b)) {
    const out = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = mergeValue(a[k], b[k]);
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const seen = new Set(), out = [];
    for (const x of [...a, ...b]) { const s = JSON.stringify(x); if (!seen.has(s)) { seen.add(s); out.push(x); } }
    return out;
  }
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
  return a; // plain conflict: this device wins
}

const parse = raw => { try { return JSON.parse(raw); } catch { return raw; } };
const ser = v => typeof v === 'string' ? v : JSON.stringify(v);

// Static markup, no user data: flame icon in currentColor.
const FLAME_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2c.6 3.2 2.6 4.9 4.3 6.6C18 10.3 19 12 19 14.5 19 18.6 15.9 22 12 22s-7-3.4-7-7.5c0-2.6 1.1-4.4 2.6-5.9.2 1.7 1 3 2.2 3.8C9.6 7.4 10.4 4.6 12 2z"/></svg>';

if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') boot();

function boot() {
  const pt = (localStorage.getItem('anatomy_language') || navigator.language || '').toLowerCase().startsWith('pt');
  const T = (en, p) => pt ? p : en;
  const rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
  const dirty = new Set();
  let client = null, user = null, timer = null, syncing = false;
  // First name of the signed-in user, or the sign-in label when signed out.
  const nameOf = () => (user?.user_metadata?.name || user?.email || T('Signed in', 'Conectado')).split(' ')[0];

  // ---- UI: one small pill, bottom-right ----
  const style = document.createElement('style');
  style.textContent = `.sync-pill{position:fixed;right:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;border:1px solid rgba(128,128,128,.4);background:rgba(20,20,24,.88);color:#eee;font:500 12px/1.2 system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(6px)}.sync-pill:hover{border-color:#8ab4ff}.sync-pill small{opacity:.7;font-weight:400}.sync-pill .sync-streak{display:inline-flex;align-items:center;gap:3px;color:#ffb35c}.sync-pill .sync-streak b{font-variant-numeric:tabular-nums;font-weight:600}.sync-pill:focus-visible{outline:2px solid #8ab4ff;outline-offset:2px}`;
  const pill = document.createElement('button');
  pill.className = 'sync-pill'; pill.type = 'button';
  pill.setAttribute('aria-haspopup', 'dialog');
  let status = { label: T('Sign in', 'Entrar'), sub: '' };
  // Flame + streak number + account label. Re-rendered on every status change and on every streak write.
  const render = () => {
    const streak = document.createElement('span');
    streak.className = 'sync-streak';
    streak.title = T('Daily review streak', 'Sequência de revisões diárias');
    streak.innerHTML = FLAME_SVG;
    const n = document.createElement('b');
    n.textContent = String(getStreak().current);
    streak.append(n);
    const label = document.createElement('span');
    label.textContent = status.label;
    pill.replaceChildren(streak, label);
    if (status.sub) { const sub = document.createElement('small'); sub.textContent = status.sub; pill.append(sub); }
  };
  const paint = (label, sub = '') => { status = { label, sub }; render(); };
  const mount = () => { document.head.append(style); document.body.append(pill); };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  paint(T('Sign in', 'Entrar'));

  // ---- track local changes ----
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === localStorage && isSyncKey(k)) { dirty.add(k); schedule(); }
    if (this === localStorage && k === STREAK_KEY) render(); // refresh the pill's number after a review
  };
  Storage.prototype.removeItem = function (k) {
    rawRemove.call(this, k); // deletions are not propagated: a reset on one device must not erase another's progress
  };
  const schedule = () => { if (!user) return; clearTimeout(timer); timer = setTimeout(push, 2500); };

  const localKeys = () => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (isSyncKey(k)) out.push(k); } return out; };

  async function push(all = false) {
    if (!client || !user || syncing) return;
    const keys = all ? localKeys() : [...dirty];
    if (!keys.length) return;
    keys.forEach(k => dirty.delete(k));
    const rows = keys.map(key => ({ user_id: user.id, key, value: parse(localStorage.getItem(key)), updated_at: new Date().toISOString() }))
      .filter(r => r.value !== null && r.value !== undefined);
    if (!rows.length) return;
    const { error } = await client.from('progress').upsert(rows, { onConflict: 'user_id,key' });
    if (error) { keys.forEach(k => dirty.add(k)); console.warn('sync push', error.message); paint(T('Sync error', 'Erro de sync'), T('retrying', 'tentando de novo')); setTimeout(schedule, 15000); }
    else paint(nameOf(), T('synced', 'sincronizado'));
  }

  // Pull everything, merge into localStorage, push the merged result back. Returns true if local data changed.
  async function pullMerge() {
    const { data, error } = await client.from('progress').select('key,value');
    if (error) { console.warn('sync pull', error.message); return false; }
    let changed = false;
    for (const { key, value } of data) {
      if (!isSyncKey(key)) continue;
      const rawLocal = localStorage.getItem(key);
      const merged = mergeValue(rawLocal === null ? undefined : parse(rawLocal), value);
      const text = ser(merged);
      if (text !== rawLocal) { rawSet.call(localStorage, key, text); changed = true; }
    }
    return changed;
  }

  async function onSignedIn(session) {
    user = session.user;
    paint(nameOf(), T('syncing…', 'sincronizando…'));
    syncing = true;
    const changed = await pullMerge();
    syncing = false;
    await push(true);
    if (changed && !sessionStorage.getItem('sync:reloaded')) { sessionStorage.setItem('sync:reloaded', '1'); location.reload(); return; }
    sessionStorage.removeItem('sync:reloaded');
  }

  const signIn = async () => {
    if (!client) return;
    await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname + location.search } });
  };
  const signOut = async () => {
    if (!client || !user) return;
    if (!confirm(T('Sign out? Your progress stays on this device.', 'Sair? Seu progresso continua neste aparelho.'))) return;
    await push();
    await client.auth.signOut();
  };

  // Erase all progress (including streak). Remote rows go first: if they cannot be deleted, local data is kept,
  // because the next login merge would otherwise restore everything from the server.
  async function resetAllProgress() {
    if (client && user) {
      const { error } = await client.from('progress').delete().eq('user_id', user.id);
      if (error) {
        console.warn('sync reset', error.message);
        alert(T('Could not erase your progress in your account, so nothing was deleted on this device. Check your connection and try again.',
          'Não foi possível apagar seu progresso na conta, então nada foi apagado neste aparelho. Verifique a conexão e tente de novo.'));
        return false;
      }
    }
    clearTimeout(timer);
    dirty.clear();
    for (const k of localKeys()) rawRemove.call(localStorage, k);
    location.reload();
    return true;
  }

  pill.addEventListener('click', () => {
    openProfile({ user, pt, onSignIn: signIn, onSignOut: signOut, onReset: resetAllProgress });
  });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });

  import(SDK).then(({ createClient }) => {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    client.auth.onAuthStateChange((event, session) => {
      if (session?.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && !user) setTimeout(() => onSignedIn(session), 0);
      if (event === 'SIGNED_OUT') { user = null; paint(T('Sign in', 'Entrar')); }
    });
  }).catch(e => { console.warn('sync unavailable', e); pill.hidden = true; });
}
