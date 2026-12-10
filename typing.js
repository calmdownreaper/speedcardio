// Generic typing-drill engine (Learn / Test / Explore), modelled on samplesize1.
//
// API
//   import { mountTyping, normalize, judge, tolerance } from './typing.js';
//   mountTyping(rootElement, { subject: 'gastro', decks: [deck, ...], lang: 'en' | 'pt-BR', onExit })
//
// Deck format
//   {
//     id: 'stomach',
//     title: ['Stomach', 'Estômago'],
//     stop: ['plexus'],                 // optional extra words ignored when grading
//     sets: [{
//       id: 'parts', title: ['Parts', 'Partes'],
//       items: [{
//         id: 'cardia',
//         q: ['Region next to the oesophageal opening?', 'Região junto ao óstio esofágico?'],
//         a: [['cardia', 'cárdia']],       // one entry per required answer: [en, pt, ...aliases]
//       }],                                 // an item with 3 entries needs all 3, in any order
//     }],
//   }
// Answers are accepted in either language. Progress is stored per subject, deck and language.
import { correctSound } from './sound.js?v=150';
import { mountRewards } from './rewards.js?v=152';
import { recordReview } from './streak.js';

const TYPE_STOP = new Set(['artery', 'arteries', 'arterial', 'a', 'vein', 'veins', 'venous', 'v', 'nerve', 'nerves', 'n',
  'muscle', 'muscles', 'm', 'arteria', 'arterias', 'veia', 'veias', 'nervo', 'nervos', 'musculo', 'musculos']);
const BASE_STOP = [...TYPE_STOP, 'the', 'of', 'and', 'de', 'do', 'da', 'dos', 'das', 'e', 'o', 'os', 'as'];

export function normalize(text, stop = new Set(BASE_STOP)) {
  return String(text ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '').split(/[^a-z0-9]+/).filter(word => word && !stop.has(word)).join('')
    // An answer made only of stop words ("V" = segment V, "A", "E"…) keeps its words instead of vanishing.
    || (stop.size ? normalize(text, new Set()) : '');
}

// Optimal string alignment distance: insertions, deletions, substitutions, and swapped neighbours count 1.
export function distance(a, b) {
  const rows = a.length + 1, cols = b.length + 1;
  const d = Array.from({ length: rows }, (_, i) => { const row = new Array(cols).fill(0); row[0] = i; return row; });
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[rows - 1][cols - 1];
}

export const tolerance = length => length <= 6 ? 0 : length <= 10 ? 1 : length <= 16 ? 2 : 3;

// candidates: [{ slot, keys: [normalized] }]; universe: every normalized answer key in the deck.
// Accepts when the closest candidate is within tolerance and no other structure is as close.
export function judge(input, candidates, universe, stop) {
  const x = normalize(input, stop);
  if (!x) return { ok: false, empty: true };
  let best = null;
  for (const c of candidates) for (const key of c.keys) {
    const d = distance(x, key);
    if (!best || d < best.d) best = { slot: c.slot, key, d };
  }
  if (!best || best.d > tolerance(best.key.length)) return { ok: false };
  const own = new Set(candidates.find(c => c.slot === best.slot).keys);
  for (const key of universe) if (!own.has(key) && distance(x, key) <= best.d) return { ok: false, ambiguous: true };
  return { ok: true, slot: best.slot, exact: best.d === 0 };
}

const HINT_FULL = 0, HINT_FIRST = 1, HINT_LENGTH = 2, HINT_NONE = 3;
const NEW_GAP_ACTIVE = 5; // how many items may be "in flight" before a new one is introduced
const AIDED_GAP = 3, RELEARN_GAP = 8;

// ---------- Spaced review across days ----------
// srs[key] = { box, due: 'YYYY-MM-DD', last, attempts, lapses }, stored next to learned/weak/best.
// A learned item returns after 1, 3, 7, 16 and 35 days; "Review today" asks the due ones with no help.
const INTERVALS_T = [1, 3, 7, 16, 35];
const REVIEW_MAX = 30;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = v => Boolean(v && typeof v === 'object' && !Array.isArray(v));
const okDay = v => typeof v === 'string' && DAY_RE.test(v);
export function day(offset = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}
// grade: 'new' (just learned) | 'good' (no help, no miss) | 'hard' (clue used) | 'miss'.
export function srsGrade(entry, grade, now = new Date()) {
  const today = day(0, now);
  const prior = entry && typeof entry === 'object' ? entry : null;
  const count = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
  let box = Math.min(count(prior?.box), INTERVALS_T.length - 1);
  let gap = 1;
  if (grade === 'new') box = 0;
  else if (grade === 'miss') box = 0;
  else if (grade === 'good') { box = Math.min(INTERVALS_T.length - 1, box + 1); gap = INTERVALS_T[box]; }
  return {
    box, due: day(gap, now), last: today,
    attempts: count(prior?.attempts) + 1,
    lapses: count(prior?.lapses) + (grade === 'miss' ? 1 : 0),
  };
}
// Learned keys that are due (a learned item without a record is due today), most overdue first.
export function dueKeys(data, keys, today = day()) {
  const learned = isObj(data?.learned) ? data.learned : {}, srs = isObj(data?.srs) ? data.srs : {};
  const dueOf = k => okDay(srs[k]?.due) ? srs[k].due : today;
  return keys.filter(k => learned[k] && dueOf(k) <= today)
    .map((k, i) => ({ k, i, due: dueOf(k) }))
    .sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.i - b.i).map(x => x.k);
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Progress keys of a set, reverse cards included.
const setKeys = s => s.items.flatMap(it => it.rev ? [`${s.id}:${it.id}`, `${s.id}:${it.id}~r`] : [`${s.id}:${it.id}`]);
// Keeps a card and its reverse from landing next to each other.
const pairOf = (a, b) => a && b && (a.revOf === b.key || b.revOf === a.key);
function spreadPairs(list) {
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i < list.length; i++) {
    if (!pairOf(list[i - 1], list[i])) continue;
    const j = list.findIndex((x, k) => Math.abs(k - i) > 1 && !pairOf(list[k - 1], list[i]) && !pairOf(list[i], list[k + 1]) && !pairOf(list[i - 1], x) && !pairOf(x, list[i + 1]));
    if (j >= 0) [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const clock = secs => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

function template(answer, level) {
  if (level === HINT_FULL) return answer;
  if (level === HINT_NONE) return '';
  let first = level === HINT_FIRST;
  return [...answer].map(ch => {
    if (!/[\p{L}\p{N}]/u.test(ch)) return ch;
    if (first) { first = false; return ch; }
    return '_';
  }).join('');
}

export function mountTyping(root, { subject, decks, lang = 'en', onExit, onItem } = {}) {
  const pt = lang === 'pt-BR';
  const T = (en, ptText) => pt ? ptText : en;
  const L = pair => Array.isArray(pair) ? (pt ? pair[1] ?? pair[0] : pair[0]) : pair;
  let timer = null, previewTimer = null, introTimer = null, lastPreviewAt = 0;
  let deck = null, prepared = null, rw = null, shellAC = null;

  function prepare(d) {
    const stop = new Set([...BASE_STOP, ...(d.stop || []).map(w => normalize(w, new Set()))]);
    const noTypeStop = new Set([...stop].filter(w => !TYPE_STOP.has(w)));
    const items = [];
    const buildSlots = (item, activeStop) => item.a.map((names, slot) => ({
      slot, label: pt ? names[1] ?? names[0] : names[0],
      keys: [...new Set(names.map(n => normalize(n, activeStop)).filter(Boolean))],
    }));
    const hasSlotCollision = slots => {
      const seen = new Set();
      for (const s of slots) for (const k of s.keys) { if (seen.has(k)) return true; seen.add(k); }
      return false;
    };
    const mk = (item, set) => {
      let slots = buildSlots(item, stop), itemStop = null;
      if (slots.length > 1 && hasSlotCollision(slots)) { slots = buildSlots(item, noTypeStop); itemStop = noTypeStop; }
      return { ...item, key: `${set.id}:${item.id}`, set, slots, ...(itemStop ? { itemStop } : {}) };
    };
    // `rev: { q, a, info? }` adds the reverse card (answer → question) as an item of its own.
    // In learn it unlocks only once the forward card is learned; in test both are shuffled apart.
    d.sets.forEach(set => set.items.forEach(item => {
      const fwd = mk(item, set); delete fwd.rev; items.push(fwd);
      if (item.rev) items.push({ ...mk({ ...item, ...item.rev, id: `${item.id}~r`, rev: undefined }, set), revOf: fwd.key });
    }));
    const universe = new Set(items.flatMap(item => item.slots.flatMap(s => s.keys)));
    return { stop, items, universe };
  }

  const storeKeyFor = d => `typing1:${subject}:${d.id}:${lang}`;
  const storeKey = () => storeKeyFor(deck);
  function loadFor(d) { try { const p = JSON.parse(localStorage.getItem(storeKeyFor(d))); return isObj(p) ? p : {}; } catch { return {}; } }
  function load() { return loadFor(deck); }
  function saveFor(d, data) { try { localStorage.setItem(storeKeyFor(d), JSON.stringify(data)); } catch { /* session only */ } }
  function save(data) { saveFor(deck, data); }
  const learnedMap = () => load().learned || {};

  function stopTimer() {
    rw?.destroy(); rw = null;
    if (timer) clearInterval(timer); timer = null;
    if (previewTimer) clearTimeout(previewTimer); previewTimer = null;
    if (introTimer) clearTimeout(introTimer); introTimer = null;
    shellAC?.abort(); shellAC = null;
  }
  function schedulePreview(fn) {
    if (previewTimer) clearTimeout(previewTimer);
    const wait = 100 - (Date.now() - lastPreviewAt);
    if (wait <= 0) { lastPreviewAt = Date.now(); previewTimer = null; fn(); return; }
    previewTimer = setTimeout(() => { lastPreviewAt = Date.now(); previewTimer = null; fn(); }, wait);
  }

  // ---------- deck list / deck home ----------
  // Numeric percent for a 0..1 fraction: one decimal below 10%, whole numbers from 10% up.
  const pctNumber = f => { const p = f * 100; return p < 10 ? Math.round(p * 10) / 10 : Math.round(p); };
  // Thin per-deck rail. The fill starts at 0% and showDecks() eases it to `f` once it is in the DOM.
  const deckRail = f => `<span class="ty-rail thin" aria-hidden="true"><span class="ty-rail-fill" data-fill="${f.toFixed(4)}" style="transform:scaleX(0)"></span></span>`;
  function showDecks() {
    stopTimer();
    onItem?.(null, { mode: 'idle' });
    if (decks.length === 1) return showDeck(decks[0]);
    const loc = pt ? 'pt-BR' : 'en-US';
    const fmtPct = f => {
      const p = f * 100;
      return `${new Intl.NumberFormat(loc, { maximumFractionDigits: p < 10 ? 1 : 0 }).format(p)}%`;
    };
    // Read each deck's storage once; the per-deck cards, the totals and the global due count all reuse these reads.
    const dataByDeck = new Map(decks.map(d => [d, loadFor(d)]));
    const stats = decks.map(d => {
      const learned = dataByDeck.get(d).learned || {};
      const keys = d.sets.flatMap(setKeys);
      const done = keys.filter(k => learned[k]).length;
      return {
        done, total: keys.length,
        isDone: keys.length > 0 && done === keys.length,
        dueN: dueKeys(dataByDeck.get(d), keys).length,
      };
    });
    const totalDone = stats.reduce((n, s) => n + s.done, 0);
    const totalItems = stats.reduce((n, s) => n + s.total, 0);
    const decksDone = stats.filter(s => s.isDone).length;
    const frac = totalItems ? totalDone / totalItems : 0;
    const allDue = globalDue(dataByDeck).length;
    const deckCards = decks.map((d, i) => {
      const s = stats[i];
      const f = s.total ? s.done / s.total : 0;
      return `<li><button class="ty-deck${s.isDone ? ' is-done' : ''}" data-deck="${i}"><span class="ty-deck-main"><span class="ty-deck-title">${esc(L(d.title))}</span>${deckRail(f)}</span><span class="ty-deck-meta">${s.dueN ? `<span class="ty-deck-due" title="${s.dueN} ${T('due today', 'para revisar hoje')}">${s.dueN}</span>` : ''}<span class="ty-deck-count">${s.isDone ? '✓' : `${s.done}<span class="ty-deck-total">/${s.total}</span>`}</span></span></button></li>`;
    }).join('');
    const overallLabel = T('Overall progress', 'Progresso geral');
    const summary = `<section class="ty-summary">
      <div class="ty-summary-top"><span class="ty-summary-label">${overallLabel}</span><span class="ty-summary-raw">${totalDone.toLocaleString(loc)} / ${totalItems.toLocaleString(loc)} ${T('items learned', 'itens aprendidos')}</span></div>
      <div class="ty-summary-value">${fmtPct(frac)}</div>
      <div class="ty-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pctNumber(frac)}" aria-valuetext="${fmtPct(frac)}" aria-label="${overallLabel}"><span class="ty-rail-fill" data-fill="${frac.toFixed(4)}" style="transform:scaleX(0)"></span></div>
      <div class="ty-summary-foot"><span>${decksDone} / ${decks.length} ${T('decks completed', 'decks concluídos')}</span><span class="ty-pill">${allDue} ${T('due today', 'para revisar hoje')}</span></div>
    </section>`;
    root.innerHTML = `<div class="ty-wrap"><header class="ty-head">${onExit ? `<button class="ty-back" data-act="exit">← ${T('Back', 'Voltar')}</button>` : ''}<h1>${T('Typing drills', 'Treino de digitação')}</h1></header>
      ${summary}
      ${allDue ? `<div class="ty-actions"><button class="ty-btn primary" data-act="review-all">${T('Review everything due', 'Revisar tudo')} (${allDue})</button></div>` : ''}<ul class="ty-decks">${deckCards}</ul></div>`;
    // Commit the 0% starting state, then ease every rail fill to its value (CSS handles reduced motion).
    void root.offsetWidth;
    root.querySelectorAll('[data-fill]').forEach(el => { el.style.transform = `scaleX(${el.dataset.fill})`; });
    root.querySelector('[data-act="exit"]')?.addEventListener('click', onExit);
    root.querySelector('[data-act="review-all"]')?.addEventListener('click', startGlobalReview);
    root.querySelectorAll('[data-deck]').forEach(b => {
      const d = decks[+b.dataset.deck];
      const previewDeck = () => schedulePreview(() => onItem?.(null, { mode: 'preview', deck: d, label: L(d.title) }));
      b.addEventListener('click', () => showDeck(d));
      b.addEventListener('mouseenter', previewDeck);
      b.addEventListener('focus', previewDeck);
    });
  }

  function showDeck(d, chosen) {
    stopTimer();
    deck = d; prepared = prepare(d);
    onItem?.(null, { mode: 'idle', deck: d });
    const learned = learnedMap();
    const data = load();
    const selected = chosen || new Set(d.sets.map(s => s.id));
    const setRow = set => {
      const sk = setKeys(set), total = sk.length, done = sk.filter(k => learned[k]).length;
      return `<li class="ty-set ${done === total ? 'is-done' : ''}"><label><input type="checkbox" data-set="${esc(set.id)}" ${selected.has(set.id) ? 'checked' : ''}>
        <span class="ty-set-name">${esc(L(set.title))}</span><span class="ty-set-count">${done}/${total}</span></label></li>`;
    };
    const dueNow = dueKeys(data, prepared.items.map(item => item.key));
    const allLearned = prepared.items.filter(item => learned[item.key]).length;
    const progress = prepared.items.length ? allLearned / prepared.items.length : 0;
    const best = data.best?.[[...selected].sort().join(',')];
    root.innerHTML = `<div class="ty-wrap">
      <header class="ty-head">${onExit || decks.length > 1 ? `<button class="ty-back" data-act="back">← ${T('Back', 'Voltar')}</button>` : ''}
        <h1>${esc(L(d.title))}</h1>
        <div class="ty-progress-wrap"><div class="ty-progress"><div class="ty-progress-fill" style="--progress:${progress}"></div></div><span class="ty-progress-label">${allLearned}/${prepared.items.length} ${T('learned', 'aprendidos')}</span></div></header>
      <ul class="ty-sets">${d.sets.map(setRow).join('')}</ul>
      <div class="ty-actions">
        ${dueNow.length ? `<button class="ty-btn primary" data-act="review">${T('Review today', 'Revisar hoje')} (${dueNow.length})</button>` : ''}
        <button class="ty-btn${dueNow.length ? '' : ' primary'}" data-act="learn">${T('Start learning', 'Começar a aprender')}</button>
        <button class="ty-btn" data-act="test">${T('Take test', 'Fazer teste')}</button>
        <button class="ty-btn" data-act="explore">${T('Browse terms', 'Ver termos')}</button>
      </div>
      ${best ? `<p class="ty-best">${T('Best test for this selection', 'Melhor teste nesta seleção')}: ${Number(best.pct) || 0}%, ${clock(Number(best.secs) || 0)}${Number(best.pct) >= 90 ? `, ${T('passed (≥ 90%)', 'aprovado (≥ 90%)')}` : ''}</p>` : ''}
      <button class="ty-link" data-act="reset">${T('Reset progress for this deck', 'Zerar progresso deste deck')}</button>
    </div>`;
    const pick = () => new Set([...root.querySelectorAll('[data-set]:checked')].map(i => i.dataset.set));
    root.querySelectorAll('[data-set]').forEach(i => i.addEventListener('change', () => showDeck(d, pick())));
    root.querySelectorAll('.ty-set').forEach((li, idx) => {
      const set = d.sets[idx];
      const previewSet = () => schedulePreview(() => {
        const focus = [...new Set(set.items.flatMap(it => it.d3?.focus || []))];
        onItem?.(focus.length ? { set, d3: { focus, frame: set.d3frame } } : { set }, { mode: 'preview', deck: d, reveal: true, label: L(set.title) });
      });
      li.addEventListener('mouseenter', previewSet);
      li.addEventListener('focusin', previewSet);
    });
    root.querySelector('[data-act="back"]')?.addEventListener('click', () => decks.length > 1 ? showDecks() : onExit());
    const scope = () => { const s = pick(); return s.size ? s : new Set(d.sets.map(x => x.id)); };
    root.querySelector('[data-act="learn"]').addEventListener('click', () => startLearn(scope()));
    root.querySelector('[data-act="review"]')?.addEventListener('click', () => startLearn(scope(), dueKeys(load(), prepared.items.map(item => item.key)).slice(0, REVIEW_MAX), true));
    root.querySelector('[data-act="test"]').addEventListener('click', () => startTest(scope()));
    root.querySelector('[data-act="explore"]').addEventListener('click', () => showExplore(scope()));
    root.querySelector('[data-act="reset"]').addEventListener('click', () => {
      if (confirm(T('Erase learned items and best scores for this deck?', 'Apagar itens aprendidos e melhores notas deste deck?'))) { save({}); showDeck(d, selected); }
    });
  }

  // ---------- shared question view ----------
  // Logic line ("rule"): item.rule is an id into deck.rules or an [en, pt] pair; item.note or set.rule also work.
  // Shown on the Learn intro screen, on new or missed items, and after the answer.
  const dOf = item => item.ctx?.deck || deck; // global review: every item brings its own deck
  const ruleText = (r, d = deck) => !r ? '' : typeof r === 'string' ? (d?.rules?.[r] ? L(d.rules[r]) : r) : L(r);
  const ruleOf = item => ruleText(item.rule || item.note || item.set.rule, dOf(item));
  const infoOf = item => (item.info ? L(item.info) : '');
  // info: [en, pt, enLong?, ptLong?]: the short text shows first; "More" swaps in the long one (choice remembered).
  const infoLongOf = item => (Array.isArray(item.info) && item.info.length > 2 ? (pt ? item.info[3] ?? item.info[2] : item.info[2]) : '');
  const MORE_KEY = 'typing:infoLong';
  let preferLong = localStorage.getItem(MORE_KEY) === '1';
  // **term** marks high-yield words: escape first, then wrap (safe for innerHTML).
  const hlHtml = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong class="ty-hl">$1</strong>');
  const plainInfo = s => String(s ?? '').replace(/\*\*/g, '');
  // item.extra: true marks content beyond what was taught in class (still worth knowing).
  // item.warn: [en, pt] flags where the class material disagrees with the reference texts; it is shown with the answer.
  const showInfo = (el, item, on) => {
    const t = infoOf(item), long = infoLongOf(item); el.hidden = !t || !on;
    el.replaceChildren();
    const text = document.createElement('span'), btn = long ? document.createElement('button') : null;
    const paint = () => { text.innerHTML = hlHtml(preferLong && long ? long : t); if (btn) btn.textContent = preferLong ? T('Less', 'Menos') : T('More', 'Mais'); };
    el.append(text);
    if (btn) {
      btn.type = 'button'; btn.className = 'ty-info-more';
      btn.addEventListener('click', e => { e.preventDefault(); preferLong = !preferLong; localStorage.setItem(MORE_KEY, preferLong ? '1' : '0'); paint(); });
      el.append(' ', btn);
    }
    paint();
    const box = el.parentElement, tag = box.querySelector('[data-q="tag"]'), warn = box.querySelector('[data-q="warn"]');
    if (tag) tag.hidden = !item.extra;
    if (warn) { const w = item.warn ? L(item.warn) : ''; warn.querySelector('span').textContent = w; warn.hidden = !w || !on; }
  };
  const ruleKey = item => { const r = item.rule || item.note || item.set.rule; return !r ? '' : typeof r === 'string' ? r : r[0]; };
  const isHtml = item => Boolean(item.html ?? item.set.html ?? dOf(item).html);
  const setPrompt = (el, item) => { if (isHtml(item)) el.innerHTML = L(item.q); else el.textContent = L(item.q); };
  const plainPrompt = item => { const t = L(item.q); return isHtml(item) ? t.replace(/<[^>]*>/g, '') : t; };
  // Weak points: missed items, cleared after 2 help-free right answers.
  function markWeak(key, dk = deck) { const d = loadFor(dk); d.weak ||= {}; d.weak[key] = { ok: 0 }; saveFor(dk, d); }
  function setSrs(key, grade, onlyIfMissing = false, dk = deck) {
    const d = loadFor(dk); if (!isObj(d.srs)) d.srs = {};
    if (onlyIfMissing && isObj(d.srs[key]) && okDay(d.srs[key].due)) return;
    d.srs[key] = srsGrade(d.srs[key], grade); saveFor(dk, d);
  }
  function creditWeak(key, dk = deck) { const d = loadFor(dk); if (d.weak?.[key]) { if (++d.weak[key].ok >= 2) delete d.weak[key]; saveFor(dk, d); } }
  // Learn order: weak points first, then grouped by rule (in order of first appearance), then authored order.
  function learnOrder(items) {
    const weak = load().weak || {};
    const ruleOrder = new Map();
    Object.keys(deck.rules || {}).forEach((r, i) => ruleOrder.set(r, i));
    items.forEach(item => { const k = ruleKey(item); if (!ruleOrder.has(k)) ruleOrder.set(k, ruleOrder.size); });
    return items.map((item, i) => ({ item, i })).sort((a, b) =>
      (weak[b.item.key] ? 1 : 0) - (weak[a.item.key] ? 1 : 0)
      || ruleOrder.get(ruleKey(a.item)) - ruleOrder.get(ruleKey(b.item))
      || a.i - b.i).map(x => x.item);
  }
  function renderSlots(el, item, filled, revealMissed = false) {
    const slots = item.slots;
    if (slots.length <= 1) { el.innerHTML = ''; return; }
    const filledItems = [...filled.keys()].map(slotIdx => slots.find(s => s.slot === slotIdx)).filter(Boolean);
    const rest = slots.filter(s => !filled.has(s.slot));
    el.innerHTML = [
      ...filledItems.map(s => `<li class="is-filled">${esc(s.label)}</li>`),
      ...rest.map(s => revealMissed ? `<li class="is-missed">${esc(s.label)}</li>` : '<li>?</li>'),
    ].join('');
  }
  function questionShell({ mode, scope, global = false }) {
    root.innerHTML = `<div class="ty-wrap ty-run">
      <header class="ty-bar">
        <button class="ty-back" data-act="quit">← ${esc(global ? T('All decks', 'Todos os decks') : L(deck.title))}</button>
        <div class="ty-stats"><span data-stat="acc">–</span><span data-stat="time">0:00</span><span data-stat="streak">0</span></div>
      </header>
      <div class="ty-progress-wrap"><div class="ty-progress"><div class="ty-progress-fill" data-stat="fill"></div></div><span class="ty-progress-label" data-stat="count"></span></div>
      <section class="ty-card" aria-live="polite">
        <h2 class="ty-q" data-q="text"></h2>
        <span class="ty-tag" data-q="tag" hidden title="${T('Beyond what was taught in class, but standard anatomy worth knowing', 'Além do que foi dado em aula, mas anatomia padrão que vale saber')}">${T('Extra', 'Extra')}</span>
        <p class="ty-warn" data-q="warn" role="note" hidden><b>⚠</b> <span></span></p>
        <p class="ty-rule" data-q="rule" hidden></p>
        <p class="ty-info" data-q="info" hidden></p>
        <ul class="ty-slots" data-q="slots"></ul>
        <div class="ty-field">
          <div class="ty-ghost" data-q="ghost" aria-hidden="true"></div>
          <input class="ty-input" data-q="input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="${T('Answer', 'Resposta')}">
        </div>
        <p class="ty-feedback" data-q="fb"></p>
        <p class="ty-weak" data-q="weak"></p>
        <div class="ty-row">
          ${mode === 'learn' ? `<button class="ty-btn small" data-act="clue">${T('Clue', 'Dica')}</button><button class="ty-btn small" data-act="know" title="${T('Already studied this: count it as learned and skip the 3 repetitions', 'Já estudei isso: conta como aprendido e pula as 3 repetições')}">${T('I know this', 'Já sei')}</button>` : `<button class="ty-btn small" data-act="skip">${T('Skip', 'Pular')}</button>`}
          <button class="ty-btn small primary ty-next" data-act="next" hidden>${T('Next', 'Próxima')}</button>
          <span class="ty-keys" data-q="keys"><kbd>Enter</kbd> ${T('to submit', 'para enviar')}</span>
        </div>
      </section>
    </div>`;
    root.querySelector('[data-act="quit"]').addEventListener('click', () => global ? showDecks() : showDeck(deck, scope));
    const q = name => root.querySelector(`[data-q="${name}"]`);
    const stat = name => root.querySelector(`[data-stat="${name}"]`);
    // Answer stays on screen until the user presses Enter or clicks Next.
    shellAC?.abort();
    shellAC = new AbortController();
    const { signal } = shellAC;
    let pending = null;
    const nextBtn = () => root.querySelector('[data-act="next"]'); // live: the card can be re-rendered
    const go = () => { if (!pending) return; const fn = pending; pending = null; nextBtn().hidden = true; root.querySelector('.ty-field')?.classList.remove('is-locked', 'is-shown'); { const i = q('input'); if (i?.readOnly) { i.readOnly = false; i.value = ''; } } q('keys').innerHTML = `<kbd>Enter</kbd> ${T('to submit', 'para enviar')}`; fn(); };
    root.addEventListener('click', e => { if (e.target.closest('[data-act="next"]')) go(); }, { signal });
    const waitNext = (fn, shown) => { pending = fn; nextBtn().hidden = false; q('keys').innerHTML = `<kbd>Enter</kbd> ${T('for next', 'para a próxima')}`;
      const field = root.querySelector('.ty-field'), i = q('input');
      if (rw && shown != null && i) { i.value = shown; i.readOnly = true; q('ghost').textContent = ''; field?.classList.add('is-shown'); i.focus({ preventScroll: true }); }
      else { field?.classList.add('is-locked'); nextBtn().focus({ preventScroll: true }); } };
    const takeEnter = () => { if (!pending) return false; go(); return true; };
    root.addEventListener('keydown', e => { if (e.key === 'Enter' && pending && e.target !== q('input')) { e.preventDefault(); go(); } }, { signal });
    return { q, stat, waitNext, takeEnter, signal };
  }

  // ---------- Global review ----------
  // Due items from every deck of the subject, mixed. Each item keeps its deck (ctx) and uid; grades go to that deck's own storage.
  const prepCache = new Map();
  const prepOf = d => { if (!prepCache.has(d)) prepCache.set(d, prepare(d)); return prepCache.get(d); };
  // `dataByDeck` (optional) is a Map of already-loaded deck storage, so callers can avoid reading it twice.
  function globalDue(dataByDeck) {
    const out = [];
    for (const d of decks) {
      const data = dataByDeck?.get(d) ?? loadFor(d), keys = d.sets.flatMap(setKeys);
      for (const k of dueKeys(data, keys)) out.push({ d, k, due: okDay(data.srs?.[k]?.due) ? data.srs[k].due : day() });
    }
    return out.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
  }
  function startGlobalReview() {
    const picked = globalDue().slice(0, REVIEW_MAX), items = [];
    for (const { d, k } of picked) {
      const p = prepOf(d), it = p.items.find(x => x.key === k);
      if (it) items.push({ ...it, ctx: { deck: d, prepared: p }, uid: `${d.id}|${k}` });
    }
    if (!items.length) return showDecks();
    startLearn(new Set(), items.map(it => it.uid), true, items);
  }

  // ---------- Learn ----------
  // mistakes: keys missed in the round just finished ("Learn from your mistakes", as on samplesize1).
  // Only those items are asked, learned or not, each owing two help-free right answers.
  function startLearn(scope, mistakes = null, review = false, globalItems = null) {
    stopTimer();
    // review: the due items of the deck, asked with no help; the first result of each one sets its next due date.
    const graded = new Set();
    const G = Boolean(globalItems), id = item => item.uid || item.key, dk = item => dOf(item);
    const initState = () => review ? { hint: HINT_NONE, need: 1, isNew: false }
      : mistakes ? { hint: HINT_FIRST, need: 2, isNew: true } : { hint: HINT_FULL, need: 1, isNew: true };
    const only = mistakes ? new Set(mistakes) : null;
    const pool = G ? globalItems : prepared.items.filter(item => only ? only.has(item.key) : scope.has(item.set.id));
    const data = G ? { learned: {} } : load();
    data.learned ||= {};
    // Reverse cards wait until their forward card is learned, then drop into the queue at a random spot.
    const lockedRev = only ? [] : pool.filter(item => item.revOf && !data.learned[item.key] && !data.learned[item.revOf]);
    const unseen = only ? (review ? spreadPairs(shuffle(pool.slice())) : shuffle(pool.slice())) : learnOrder(pool.filter(item => !data.learned[item.key] && !item.revOf));
    const missedKeys = new Set();
    const dropIn = item => { const lo = Math.min(2, unseen.length); unseen.splice(lo + Math.floor(Math.random() * (unseen.length - lo + 1)), 0, item); };
    pool.filter(item => item.revOf && !data.learned[item.key] && data.learned[item.revOf]).forEach(dropIn);
    const state = new Map(); // key -> { hint, need }
    let schedule = []; // { item, due }
    let n = 0, answered = 0, firstTry = 0, streak = 0;
    const started = Date.now();
    const { q, stat, waitNext, takeEnter, signal } = questionShell({ mode: 'learn', scope, global: G });
    let input = q('input');
    let cur = null; // { item, filled:Set, aided, missed }
    const clearedMap = {};
    if (!G && deck.rewards) rw = mountRewards({ deck, items: pool, learned: () => review ? clearedMap : data.learned, lang });

    const cleared = new Set(); // mistakes mode: items that paid back their two right answers
    const learnedCount = () => only ? cleared.size : pool.filter(item => data.learned[item.key]).length;
    function updateStats() {
      stat('acc').textContent = `${T('accuracy', 'acerto')} ${answered ? `${Math.round(100 * firstTry / answered)}%` : '–'}`;
      stat('streak').textContent = `${T('streak', 'sequência')} ${streak}`;
      const done = learnedCount();
      stat('fill').style.setProperty('--progress', pool.length ? done / pool.length : 0);
      stat('count').textContent = `${done}/${pool.length} ${review ? T('reviewed', 'revisados') : T('learned', 'aprendidos')}`;
    }
    timer = setInterval(() => { stat('time').textContent = clock((Date.now() - started) / 1000); }, 1000);

    function next() {
      n++;
      schedule.sort((a, b) => a.due - b.due);
      let pick = schedule.find(s => s.due <= n);
      if (!pick && schedule.length < NEW_GAP_ACTIVE && unseen.length) {
        const item = unseen.shift();
        state.set(id(item), initState());
        pick = { item, due: n };
        schedule.push(pick);
      }
      if (!pick && schedule.length) pick = schedule[0];
      if (!pick && unseen.length) {
        const item = unseen.shift();
        state.set(id(item), initState());
        pick = { item, due: n }; schedule.push(pick);
      }
      if (!pick) return finish();
      schedule = schedule.filter(s => s !== pick);
      const st = state.get(id(pick.item));
      q('fb').textContent = ''; q('fb').className = 'ty-feedback';
      cur = { item: pick.item, filled: new Map(), aided: st.hint < HINT_NONE, missed: false, isNew: st.isNew };
      st.isNew = false;
      paint();
    }

    function remaining() { return cur.item.slots.filter(s => !cur.filled.has(s.slot)); }
    function paint() {
      const st = state.get(id(cur.item));
      { const rule = ruleOf(cur.item), el = q('rule'); el.textContent = rule; el.hidden = !rule || !(cur.isNew || cur.missed); }
      showInfo(q('info'), cur.item, cur.isNew || cur.missed);
      setPrompt(q('text'), cur.item);
      onItem?.(cur.item, { mode: 'learn', reveal: Boolean(cur.isNew || cur.missed) });
      const slots = cur.item.slots;
      renderSlots(q('slots'), cur.item, cur.filled);
      const weakKeys = G ? [] : Object.keys(load().weak || {}).filter(k => pool.some(item => item.key === k));
      q('weak').textContent = weakKeys.length ? `${T('Weak points', 'Pontos fracos')}: ${weakKeys.length}` : '';
      rw?.current(cur.item, st.hint);
      const target = remaining()[0];
      const tpl = target ? template(target.label, st.hint) : '';
      input.dataset.tpl = tpl;
      input.style.width = `${Math.max(14, tpl.length + 2, (input.value || '').length + 2)}ch`;
      paintGhost();
      updateStats();
      input.focus();
    }
    function paintGhost() {
      const tpl = input.dataset.tpl || '';
      q('ghost').textContent = ' '.repeat(Math.min(input.value.length, tpl.length)) + tpl.slice(input.value.length);
    }
    function submit() {
      if (!cur) return;
      const typed = input.value.trim();
      if (!typed) return;
      const st = state.get(id(cur.item));
      const P = cur.item.ctx?.prepared || prepared;
      const stop = cur.item.itemStop || P.stop;
      const already = judge(typed, cur.item.slots.filter(s => cur.filled.has(s.slot)), P.universe, stop);
      const res = judge(typed, remaining(), P.universe, stop);
      if (!res.ok && already.ok) { feedback(T(`Already have '${typed}'.`, `Já tem '${typed}'.`), ''); input.value = ''; paintGhost(); return; }
      if (!res.ok) {
        rw?.miss();
        if (!cur.missed) markWeak(cur.item.key, dk(cur.item));
        if (review && !graded.has(id(cur.item))) { graded.add(id(cur.item)); recordReview(); setSrs(cur.item.key, 'miss', false, dk(cur.item)); }
        missedKeys.add(id(cur.item));
        cur.missed = true; cur.aided = true; streak = 0;
        st.need = 2;
        st.hint = Math.max(HINT_FULL, st.hint - 1);
        feedback(T(`Not “${typed}”. Try again.`, `Não é “${typed}”. Tente de novo.`), 'bad');
        input.value = '';
        paint();
        return;
      }
      cur.filled.set(res.slot, true);
      input.value = '';
      if (remaining().length) { correctSound(); rw?.part(); feedback('', ''); paint(); return; }
      if (!rw) correctSound();
      renderSlots(q('slots'), cur.item, cur.filled);
      paintGhost();
      answered++; if (!cur.missed) { firstTry++; streak++; }
      if (review && !graded.has(id(cur.item))) { graded.add(id(cur.item)); recordReview(); setSrs(cur.item.key, cur.missed ? 'miss' : cur.aided ? 'hard' : 'good', false, dk(cur.item)); }
      rw?.hit(streak);
      { const rule = ruleOf(cur.item), el = q('rule'); el.textContent = rule; el.hidden = !rule; }
      showInfo(q('info'), cur.item, true);
      onItem?.(cur.item, { mode: 'learn', reveal: true });
      if (cur.aided) {
        st.hint = Math.min(HINT_NONE, st.hint + 1);
        if (cur.missed) st.hint = Math.min(st.hint, HINT_LENGTH);
        schedule.push({ item: cur.item, due: n + AIDED_GAP });
        feedback('', '');
      } else {
        creditWeak(cur.item.key, dk(cur.item));
        st.need -= 1;
        if (st.need <= 0) {
          markCleared();
          feedback(review ? T('Reviewed.', 'Revisado.') : T('Marked as learned.', 'Marcado como aprendido.'), 'good');
        } else {
          schedule.push({ item: cur.item, due: n + RELEARN_GAP });
          feedback('', '');
        }
      }
      const shown = cur.item.slots.map(s => s.label).join(', ');
      cur = null;
      updateStats();
      waitNext(next, shown);
    }
    function markCleared() {
      cleared.add(id(cur.item)); clearedMap[id(cur.item)] = 1;
      if (!review) { data.learned[cur.item.key] = 1; save({ ...load(), learned: data.learned }); setSrs(cur.item.key, 'new', true); }
      rw?.learned(cur.item);
      for (let k = lockedRev.length - 1; k >= 0; k--) if (lockedRev[k].revOf === cur.item.key) dropIn(lockedRev.splice(k, 1)[0]);
    }
    // "I know this": the learner already studied the item, so it counts as a correct answer and as learned at once.
    function knowIt() {
      if (!cur || review) return;
      cur.item.slots.forEach(s => cur.filled.set(s.slot, true));
      input.value = '';
      if (!rw) correctSound();
      renderSlots(q('slots'), cur.item, cur.filled);
      paintGhost();
      answered++; if (!cur.missed) { firstTry++; streak++; }
      creditWeak(cur.item.key, dk(cur.item));
      rw?.hit(streak);
      { const rule = ruleOf(cur.item), el = q('rule'); el.textContent = rule; el.hidden = !rule; }
      showInfo(q('info'), cur.item, true);
      onItem?.(cur.item, { mode: 'learn', reveal: true });
      markCleared();
      feedback(T('Skipped: marked as learned.', 'Pulado: marcado como aprendido.'), 'good');
      const shown = cur.item.slots.map(s => s.label).join(', ');
      cur = null;
      updateStats();
      waitNext(next, shown);
    }
    function feedback(text, cls) { q('fb').textContent = text; q('fb').className = `ty-feedback ${cls}`; }
    function rebind() {
      input = q('input');
      input.addEventListener('input', () => { q('fb').textContent = ''; q('fb').className = 'ty-feedback'; paintGhost(); });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!takeEnter()) submit(); } });
      root.querySelector('[data-act="clue"]').addEventListener('click', () => {
        if (!cur) return;
        const st = state.get(id(cur.item));
        st.hint = Math.max(HINT_FULL, st.hint - 1);
        cur.aided = true;
        paint();
      });
      const know = root.querySelector('[data-act="know"]');
      if (know) { know.hidden = Boolean(review || only); know.addEventListener('click', knowIt); }
    }
    rebind();
    function finish() {
      stopTimer();
      const stillDue = review ? (G ? globalDue().length : dueKeys(load(), prepared.items.map(item => item.key)).length) : 0;
      root.querySelector('.ty-card').innerHTML = `<h2 class="ty-q">${review ? T('Review complete.', 'Revisão concluída.') : T('Selection complete.', 'Seleção concluída.')}</h2>
        <p class="ty-sub">${T('Accuracy', 'Acerto')} ${answered ? Math.round(100 * firstTry / answered) : 100}%, ${clock((Date.now() - started) / 1000)}</p>
        ${missedKeys.size ? `<p class="ty-sub">${missedKeys.size} ${T('missed along the way', 'erradas no caminho')}</p>` : ''}
        ${stillDue ? `<p class="ty-sub">${stillDue} ${T('still due today', 'ainda para revisar hoje')}</p>` : ''}
        <div class="ty-actions">${stillDue ? `<button class="ty-btn primary" data-act="c">${T('Continue review', 'Continuar revisão')} (${stillDue})</button>` : ''}${G ? '' : `<button class="ty-btn${stillDue ? '' : ' primary'}" data-act="t">${T('Take test', 'Fazer teste')}</button>`}${missedKeys.size && !G ? `<button class="ty-btn" data-act="m">${T('Learn from your mistakes', 'Aprender com os erros')} (${missedKeys.size})</button>` : ''}<button class="ty-btn${G && !stillDue ? ' primary' : ''}" data-act="h">${G ? T('Back to decks', 'Voltar aos decks') : T('Back to deck', 'Voltar ao deck')}</button></div>`;
      root.querySelector('[data-act="c"]')?.addEventListener('click', () => G ? startGlobalReview() : startLearn(scope, dueKeys(load(), prepared.items.map(item => item.key)).slice(0, REVIEW_MAX), true));
      root.querySelector('[data-act="t"]')?.addEventListener('click', () => startTest(scope));
      root.querySelector('[data-act="m"]')?.addEventListener('click', () => startLearn(scope, [...missedKeys]));
      root.querySelector('[data-act="h"]').addEventListener('click', () => G ? showDecks() : showDeck(deck, scope));
      updateStats();
    }
    updateStats();
    const rules = [...new Set(unseen.map(item => ruleText(item.set.rule) || ruleOf(item)).filter(Boolean))]; // intro: one summary per set
    if (!rules.length || only) return next();
    const card = root.querySelector('.ty-card'), saved = card.innerHTML;
    card.innerHTML = `<h2 class="ty-intro-title">${T('Rules for this selection', 'Regras desta seleção')}</h2>${rules.map(r => `<p class="ty-rule">${esc(r)}</p>`).join('')}
      <div class="ty-actions"><button class="ty-btn primary" data-act="go">${T('Start typing', 'Começar a digitar')}</button></div>`;
    const go = () => { if (introTimer) clearTimeout(introTimer); introTimer = null; document.removeEventListener('keydown', onKey); if (!card.isConnected) return; card.innerHTML = saved; rebind(); next(); };
    const onKey = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    card.querySelector('[data-act="go"]').addEventListener('click', go);
    introTimer = setTimeout(() => { introTimer = null; if (!signal.aborted) document.addEventListener('keydown', onKey, { signal }); }, 0);
  }

  // ---------- Test ----------
  function startTest(scope) {
    stopTimer();
    const order = spreadPairs(shuffle(prepared.items.filter(item => scope.has(item.set.id))));
    const results = [];
    let i = -1, streak = 0, cur = null, locked = false;
    const started = Date.now();
    const { q, stat, waitNext, takeEnter } = questionShell({ mode: 'test', scope });
    const input = q('input');
    q('ghost').textContent = '';
    if (deck.rewards) rw = mountRewards({ deck, items: order, learned: learnedMap, lang });
    timer = setInterval(() => { stat('time').textContent = clock((Date.now() - started) / 1000); }, 1000);
    const remaining = () => cur.item.slots.filter(s => !cur.filled.has(s.slot));
    function stats() {
      const right = results.filter(r => r.ok).length;
      stat('acc').textContent = `${T('accuracy', 'acerto')} ${results.length ? `${Math.round(100 * right / results.length)}%` : '–'}`;
      stat('streak').textContent = `${T('streak', 'sequência')} ${streak}`;
      stat('fill').style.setProperty('--progress', results.length / order.length);
      stat('count').textContent = `${results.length}/${order.length}`;
    }
    function next() {
      i++; locked = false;
      if (i >= order.length) return finish();
      cur = { item: order[i], filled: new Map() };
      paint();
    }
    function paint() {
      setPrompt(q('text'), cur.item);
      showInfo(q('info'), cur.item, false);
      q('rule').hidden = true;
      onItem?.(cur.item, { mode: 'test', reveal: false });
      rw?.current(cur.item);
      renderSlots(q('slots'), cur.item, cur.filled);
      stats(); input.focus();
    }
    function fail(typed) {
      rw?.miss(); streak = 0; locked = true;
      markWeak(cur.item.key);
      results.push({ item: cur.item, ok: false, typed, partial: cur.filled.size > 0 });
      renderSlots(q('slots'), cur.item, cur.filled, true);
      q('fb').className = 'ty-feedback bad';
      q('fb').textContent = typed ? T(`Not “${typed}”. Answer: `, `Não é “${typed}”. Resposta: `) + cur.item.slots.map(s => s.label).join(', ') : T('Answer: ', 'Resposta: ') + cur.item.slots.map(s => s.label).join(', ');
      input.value = '';
      showInfo(q('info'), cur.item, true);
      { const rule = ruleOf(cur.item), el = q('rule'); el.textContent = rule; el.hidden = !rule; }
      onItem?.(cur.item, { mode: 'test', reveal: true });
      stats();
      waitNext(() => { q('fb').textContent = ''; next(); }, cur.item.slots.map(s => s.label).join(', '));
    }
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (takeEnter() || locked || !cur) return;
      const typed = input.value.trim();
      if (!typed) return;
      const P = cur.item.ctx?.prepared || prepared;
      const stop = cur.item.itemStop || P.stop;
      const already = judge(typed, cur.item.slots.filter(s => cur.filled.has(s.slot)), P.universe, stop);
      const res = judge(typed, remaining(), P.universe, stop);
      if (!res.ok && already.ok) { q('fb').className = 'ty-feedback'; q('fb').textContent = T(`Already have '${typed}'.`, `Já tem '${typed}'.`); input.value = ''; return; }
      if (!res.ok) return fail(typed);
      cur.filled.set(res.slot, true); input.value = '';
      if (remaining().length) { correctSound(); rw?.part(); paint(); return; }
      streak++; if (rw) rw.hit(streak); else correctSound();
      renderSlots(q('slots'), cur.item, cur.filled);
      results.push({ item: cur.item, ok: true });
      q('fb').textContent = '';
      locked = true; stats();
      showInfo(q('info'), cur.item, true);
      { const rule = ruleOf(cur.item), el = q('rule'); el.textContent = rule; el.hidden = !rule; }
      onItem?.(cur.item, { mode: 'test', reveal: true });
      waitNext(() => { q('fb').textContent = ''; next(); }, cur.item.slots.map(s => s.label).join(', '));
    });
    root.querySelector('[data-act="skip"]').addEventListener('click', () => { if (!locked && cur) fail(''); });
    function finish() {
      stopTimer();
      const secs = (Date.now() - started) / 1000;
      const right = results.filter(r => r.ok).length;
      const pct = order.length ? Math.round(100 * right / order.length) : 0;
      { // Test results also feed the review schedule: a miss resets the item, a right answer on a due item promotes it.
        const d = load(); if (!isObj(d.srs)) d.srs = {}; const today = day();
        for (const r of results) {
          const key = r.item.key, entry = d.srs[key];
          if (!d.learned?.[key]) continue;
          if (!r.ok) d.srs[key] = srsGrade(entry, 'miss');
          else if ((okDay(entry?.due) ? entry.due : today) <= today) d.srs[key] = srsGrade(entry, 'good');
        }
        save(d);
      }
      const data = load(); data.best ||= {};
      const k = [...scope].sort().join(',');
      const prev = data.best[k];
      const isBest = !prev || pct > prev.pct || (pct === prev.pct && secs < prev.secs);
      if (isBest) { data.best[k] = { pct, secs: Math.round(secs) }; save(data); }
      const missed = results.filter(r => !r.ok);
      // 3D recap: back to the front view, every structure of the test coloured by result (right / wrong / partly right).
      onItem?.(null, { mode: 'summary', deck, results: results.map(r => ({ item: r.item, state: r.ok ? 'ok' : r.partial ? 'part' : 'bad' })) });
      root.querySelector('.ty-card').innerHTML = `<h2 class="ty-q">${pct}%, ${clock(secs)}${isBest ? `, ${T('new best', 'novo recorde')}` : ''}${pct >= 90 ? ` ✓ ${T('passed', 'aprovado')}` : ''}</h2>
        <p class="ty-sub">${right}/${order.length} ${T('correct', 'certas')}${prev && !isBest ? `, ${T('best', 'recorde')} ${Number(prev.pct) || 0}%, ${clock(Number(prev.secs) || 0)}` : ''}</p>
        ${missed.length ? `<ul class="ty-missed">${missed.map(r => `<li><span>${esc(plainPrompt(r.item))}</span><strong>${esc(r.item.slots.map(s => s.label).join(', '))}</strong></li>`).join('')}</ul>` : ''}
        <div class="ty-actions">${missed.length ? `<button class="ty-btn primary" data-act="m">${T('Learn from your mistakes', 'Aprender com os erros')} (${missed.length})</button>` : ''}<button class="ty-btn ${missed.length ? '' : 'primary'}" data-act="again">${T('Test again', 'Testar de novo')}</button><button class="ty-btn" data-act="h">${T('Back to deck', 'Voltar ao deck')}</button></div>`;
      root.querySelector('[data-act="m"]')?.addEventListener('click', () => startLearn(scope, missed.map(r => r.item.key)));
      root.querySelector('[data-act="again"]').addEventListener('click', () => startTest(scope));
      root.querySelector('[data-act="h"]').addEventListener('click', () => showDeck(deck, scope));
    }
    next();
  }

  // ---------- Explore ----------
  function showExplore(scope) {
    stopTimer();
    const learned = learnedMap();
    root.innerHTML = `<div class="ty-wrap">
      <header class="ty-head"><button class="ty-back" data-act="back">← ${esc(L(deck.title))}</button><h1>${T('Browse terms', 'Termos deste deck')}</h1>
      <input class="ty-filter" type="search" placeholder="${T('Filter…', 'Filtrar…')}" aria-label="${T('Filter', 'Filtrar')}"></header>
      ${deck.sets.filter(s => scope.has(s.id)).map(set => `<section class="ty-explore"><h2>${esc(L(set.title))}</h2>${set.rule ? `<p class="ty-rule">${esc(L(set.rule))}</p>` : ''}<ul>${set.items.map(item => {
        const answers = item.a.map(n => pt ? n[1] ?? n[0] : n[0]);
        const full = prepared.items.find(x => x.key === `${set.id}:${item.id}`);
        const rule = ruleOf(full);
        const info = infoOf(full), infoL = infoLongOf(full);
        const infoHtml = info ? `<small class="ty-info-inline"><span class="ty-info-s">${hlHtml(info)}</span>${infoL ? `<span class="ty-info-l" hidden>${hlHtml(infoL)}</span> <button type="button" class="ty-info-more ty-info-row" aria-expanded="false">${T('More', 'Mais')}</button>` : ''}</small>` : '';
        return `<li data-key="${esc(full.key)}" tabindex="0" data-text="${esc(normalize(plainPrompt(full) + ' ' + item.a.flat().join(' ') + ' ' + rule + ' ' + plainInfo(info) + ' ' + plainInfo(infoL)))}" class="${learned[full.key] ? 'is-learned' : ''}"><span>${esc(plainPrompt(full))}${full.extra ? ` <small class="ty-tag">${T('Extra', 'Extra')}</small>` : ''}${rule ? `<small class="ty-rule-inline">${esc(rule)}</small>` : ''}${infoHtml}${full.warn ? `<small class="ty-info-inline">⚠ ${esc(L(full.warn))}</small>` : ''}</span><strong>${esc(answers.join(', '))}</strong></li>`;
      }).join('')}</ul></section>`).join('')}
    </div>`;
    root.querySelector('[data-act="back"]').addEventListener('click', () => showDeck(deck, scope));
    // More/Less per row: delegated on the fresh .ty-wrap in the capture phase so the row's own click/keydown (pick) never fires.
    const wrap = root.querySelector('.ty-wrap');
    const isRowBtn = e => e.target.closest?.('.ty-info-row');
    wrap.addEventListener('click', e => {
      const b = isRowBtn(e); if (!b) return;
      e.stopPropagation(); e.preventDefault();
      const open = b.getAttribute('aria-expanded') !== 'true';
      const holder = b.closest('.ty-info-inline');
      holder.querySelector('.ty-info-s').hidden = open;
      holder.querySelector('.ty-info-l').hidden = !open;
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? T('Less', 'Menos') : T('More', 'Mais');
    }, true);
    wrap.addEventListener('keydown', e => { if (isRowBtn(e) && (e.key === 'Enter' || e.key === ' ')) e.stopPropagation(); }, true);
    const pick = li => { const it = prepared.items.find(x => x.key === li.dataset.key); if (!it) return; root.querySelectorAll('.ty-explore li.is-active').forEach(x => x.classList.remove('is-active')); li.classList.add('is-active'); onItem?.(it, { mode: 'explore', reveal: true }); };
    root.querySelectorAll('.ty-explore li[data-key]').forEach(li => { li.addEventListener('click', () => pick(li)); li.addEventListener('keydown', e => { if (e.key === 'Enter') pick(li); }); });
    const filter = root.querySelector('.ty-filter');
    filter.addEventListener('input', () => {
      const f = normalize(filter.value);
      root.querySelectorAll('.ty-explore li').forEach(li => { li.hidden = f && !li.dataset.text.includes(f); });
    });
  }

  showDecks();
  return { destroy: () => { stopTimer(); root.innerHTML = ''; } };
}
