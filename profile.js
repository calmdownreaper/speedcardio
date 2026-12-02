// "User" modal: account header, review streak card, sign in / sign out, and a two-step progress reset.
// Opened from the sync pill in sync.js. Uses the native <dialog> element (Escape and backdrop close it).
import { getStreak } from './streak.js';

const STYLE = `
.profile-dialog{padding:0;width:min(420px,calc(100vw - 32px));max-width:420px;border:1px solid var(--line,#24262c);border-radius:20px;background:var(--surface,#101114);color:var(--ink,#f1f3f7);font:14px/1.4 system-ui,-apple-system,sans-serif}
.profile-dialog::backdrop{background:rgb(6 7 9 / .6)}
.profile-dialog[open]{animation:profile-in 160ms ease-out}
@keyframes profile-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.profile-dialog[open]{animation:none}.profile-dialog .btn{transition:none}}
.profile-inner{padding:20px;display:grid;gap:16px}
.profile-head{display:flex;align-items:center;gap:12px}
.profile-avatar{width:48px;height:48px;border-radius:50%;flex:none;display:grid;place-items:center;overflow:hidden;background:var(--accent,#8ab4ff);color:#0b0c0f;font-weight:600;font-size:16px}
.profile-avatar img{width:100%;height:100%;object-fit:cover}
.profile-who{min-width:0}
.profile-who h2{margin:0;font-size:17px;font-weight:600;overflow-wrap:anywhere}
.profile-who p{margin:2px 0 0;color:var(--mute,#9399a6);overflow-wrap:anywhere}
.profile-card{border-radius:16px;padding:16px;background:#171920;background:color-mix(in srgb,var(--surface,#101114) 88%,var(--ink,#f1f3f7) 12%);border:1px solid var(--line,#24262c)}
.profile-streak{display:flex;align-items:center;gap:12px}
.profile-flame{width:44px;height:44px;border-radius:14px;flex:none;display:grid;place-items:center;color:#ffb35c;background:rgb(255 179 92 / .12)}
.profile-big{font-size:36px;font-weight:600;line-height:1;font-variant-numeric:tabular-nums}
.profile-muted{color:var(--mute,#9399a6);font-size:12px}
.profile-stats{display:flex;gap:24px;margin-top:14px}
.profile-stat-value{font-size:18px;font-weight:600;font-variant-numeric:tabular-nums}
.profile-week{display:flex;justify-content:space-between;gap:4px;margin-top:16px}
.profile-day{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:600;color:var(--mute,#9399a6);border:1px solid var(--line,#24262c)}
.profile-day.on{background:var(--good,#3ddc84);border-color:transparent;color:#06140c}
.profile-day.today{box-shadow:0 0 0 2px var(--accent,#8ab4ff)}
.profile-today{margin:12px 0 0;font-size:13px;color:var(--soft,#c8ccd6)}
.profile-today.done{color:var(--good,#3ddc84)}
.profile-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.profile-actions .profile-close{margin-left:auto}
.btn{height:40px;padding:0 16px;border-radius:12px;border:1px solid transparent;font:500 14px/1 system-ui,-apple-system,sans-serif;cursor:pointer;transition:background-color 150ms,border-color 150ms,color 150ms,opacity 150ms}
.btn:focus-visible{outline:2px solid var(--accent,#8ab4ff);outline-offset:2px}
.btn[disabled]{opacity:.45;cursor:not-allowed}
.btn.primary{width:100%;background:var(--accent,#8ab4ff);color:#0b0c0f}
.btn.secondary{background:transparent;border-color:var(--line,#24262c);color:var(--ink,#f1f3f7)}
.btn.secondary:hover:not([disabled]){border-color:var(--mute,#9399a6)}
.btn.danger{background:var(--bad-soft,#35151b);color:var(--bad,#ff5a6a)}
.profile-danger{border-top:1px solid var(--line,#24262c);padding-top:16px;display:grid;gap:12px}
.profile-danger p{margin:0;color:var(--soft,#c8ccd6)}
.profile-confirm{display:grid;gap:10px}
.profile-confirm[hidden]{display:none}
.profile-confirm label{display:grid;gap:6px;font-size:12px;color:var(--mute,#9399a6)}
.profile-confirm input{height:40px;border-radius:12px;border:1px solid var(--line,#24262c);background:transparent;color:var(--ink,#f1f3f7);padding:0 12px;font:inherit;letter-spacing:.08em}
.profile-confirm input:focus-visible{outline:2px solid var(--accent,#8ab4ff);outline-offset:1px}
`;

let styled = false;
const injectStyle = () => {
  if (styled) return;
  styled = true;
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
};

const el = (tag, cls = '', text = '') => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};

const FLAME_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2c.6 3.2 2.6 4.9 4.3 6.6C18 10.3 19 12 19 14.5 19 18.6 15.9 22 12 22s-7-3.4-7-7.5c0-2.6 1.1-4.4 2.6-5.9.2 1.7 1 3 2.2 3.8C9.6 7.4 10.4 4.6 12 2z"/></svg>';

// Initials for the avatar fallback: first letters of the first two words of the name or e-mail.
const initialsOf = text => text.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

export function openProfile({ user = null, pt = false, onSignIn, onSignOut, onReset } = {}) {
  const T = (en, p) => pt ? p : en;
  injectStyle();

  const returnFocus = document.activeElement;
  const meta = user?.user_metadata || {};
  const name = meta.full_name || meta.name || '';
  const email = user?.email || '';

  const dialog = el('dialog', 'profile-dialog');
  dialog.setAttribute('aria-labelledby', 'profile-title');
  const inner = el('div', 'profile-inner');
  dialog.append(inner);

  // ---- header: avatar, name, e-mail or sign-in prompt ----
  const head = el('div', 'profile-head');
  const avatar = el('div', 'profile-avatar', initialsOf(name || email || 'G'));
  avatar.setAttribute('aria-hidden', 'true');
  if (meta.avatar_url) {
    const img = el('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.src = meta.avatar_url;
    img.onerror = () => { img.remove(); avatar.textContent = initialsOf(name || email || 'G'); };
    avatar.append(img);
  }
  const who = el('div', 'profile-who');
  const title = el('h2', '', name || (user ? email : T('Guest', 'Visitante')));
  title.id = 'profile-title';
  who.append(title, el('p', '', user ? email : T('Not signed in', 'Não conectado')));
  head.append(avatar, who);
  inner.append(head);

  // ---- sign in (only when signed out) ----
  if (!user) {
    const signInBtn = el('button', 'btn primary', T('Sign in with Google', 'Entrar com Google'));
    signInBtn.type = 'button';
    signInBtn.addEventListener('click', async () => { close(); await onSignIn?.(); });
    inner.append(signInBtn);
  }

  // ---- streak card ----
  const streak = getStreak();
  const card = el('section', 'profile-card');
  card.setAttribute('aria-label', T('Review streak', 'Sequência de revisões'));
  const top = el('div', 'profile-streak');
  const flame = el('div', 'profile-flame');
  flame.innerHTML = FLAME_SVG;
  const big = el('div');
  big.append(el('div', 'profile-big', String(streak.current)));
  big.append(el('div', 'profile-muted', T('day streak', 'dias seguidos')));
  top.append(flame, big);

  const stats = el('div', 'profile-stats');
  for (const [label, value] of [[T('Best', 'Melhor'), streak.best], [T('Reviews', 'Revisões'), streak.total]]) {
    const stat = el('div');
    stat.append(el('div', 'profile-muted', label), el('div', 'profile-stat-value', String(value)));
    stats.append(stat);
  }

  const weekday = new Intl.DateTimeFormat(pt ? 'pt-BR' : 'en', { weekday: 'narrow' });
  const week = el('div', 'profile-week');
  week.setAttribute('role', 'list');
  for (const { day, count } of streak.last7) {
    const [y, m, d] = day.split('-').map(Number);
    const cell = el('div', 'profile-day', weekday.format(new Date(y, m - 1, d, 12)));
    cell.setAttribute('role', 'listitem');
    cell.setAttribute('aria-label', `${day}: ${count}`);
    if (count >= 1) cell.classList.add('on');
    if (day === streak.last7[6].day) cell.classList.add('today');
    week.append(cell);
  }

  const todayLine = el('p', `profile-today${streak.today ? ' done' : ''}`,
    streak.today ? T('Reviewed today ✓', 'Revisado hoje ✓') : T('Not reviewed yet today', 'Ainda não revisado hoje'));
  card.append(top, stats, week, todayLine);
  inner.append(card);

  // ---- footer: sign out, close ----
  const actions = el('div', 'profile-actions');
  if (user) {
    const signOutBtn = el('button', 'btn secondary', T('Sign out', 'Sair'));
    signOutBtn.type = 'button';
    signOutBtn.addEventListener('click', async () => { close(); await onSignOut?.(); });
    actions.append(signOutBtn);
  }
  const closeBtn = el('button', 'btn secondary profile-close', T('Close', 'Fechar'));
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', () => close());
  actions.append(closeBtn);
  inner.append(actions);

  // ---- danger zone: reset all progress, two steps ----
  const danger = el('div', 'profile-danger');
  const resetOpen = el('button', 'btn danger', T('Reset all progress', 'Apagar todo o progresso'));
  resetOpen.type = 'button';
  const confirmBox = el('div', 'profile-confirm');
  confirmBox.hidden = true;
  const word = T('RESET', 'APAGAR');
  const warning = el('p', '', T(
    'This erases learned items, reviews, lessons and streak on this device and in your account. This cannot be undone.',
    'Isso apaga os itens aprendidos, as revisões, as aulas e a sequência neste aparelho e na sua conta. Não dá para desfazer.'));
  const inputLabel = el('label', '', T(`Type ${word} to confirm`, `Digite ${word} para confirmar`));
  const input = el('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  inputLabel.append(input);
  const eraseBtn = el('button', 'btn danger', T('Erase everything', 'Apagar tudo'));
  eraseBtn.type = 'button';
  eraseBtn.disabled = true;
  confirmBox.append(warning, inputLabel, eraseBtn);
  danger.append(resetOpen, confirmBox);
  inner.append(danger);

  resetOpen.addEventListener('click', () => {
    confirmBox.hidden = false;
    resetOpen.hidden = true;
    input.focus();
  });
  input.addEventListener('input', () => { eraseBtn.disabled = input.value.trim().toUpperCase() !== word; });
  eraseBtn.addEventListener('click', async () => {
    if (input.value.trim().toUpperCase() !== word) return;
    eraseBtn.disabled = true;
    try {
      const ok = await onReset?.();
      if (ok === false) { eraseBtn.disabled = false; return; } // reset was refused (e.g. remote delete failed): stay open
      close();
    } catch (err) {
      console.warn('profile reset', err);
      eraseBtn.disabled = false;
    }
  });

  // ---- open / close ----
  let closed = false;
  function close() { if (!closed && dialog.open) dialog.close(); }
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); }); // backdrop click
  dialog.addEventListener('close', () => {
    closed = true;
    dialog.remove();
    if (returnFocus && typeof returnFocus.focus === 'function' && returnFocus.isConnected) returnFocus.focus();
  });

  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('button')?.focus(); // first control
  return { close };
}
