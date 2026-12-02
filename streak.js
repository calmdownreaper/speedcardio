// Daily review streak. Pure logic: no DOM, importable in Node.
// Only per-day review counts are stored, so the data merges across devices with numbers -> max
// (see mergeValue in sync.js). Current and best streaks are derived on every read, never stored.

export const STREAK_KEY = 'streak:v1';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86400000;
const isObj = v => Boolean(v && typeof v === 'object' && !Array.isArray(v));
const pad = n => String(n).padStart(2, '0');

// Storage is injectable so the logic can be tested without a browser. Default: globalThis.localStorage.
const defaultStorage = () => {
  try { return globalThis.localStorage ?? null; } catch { return null; }
};

// Local calendar day 'YYYY-MM-DD' at `offset` days from `now` (same rule as day() in typing.js).
function dayOf(offset = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Day strings <-> integer day ordinals. Arithmetic on UTC midnights of the y/m/d parts, so DST
// (23h or 25h local days) never shifts a day: no 24h millisecond steps anywhere.
const ordOf = str => {
  const [y, m, d] = str.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
};
const strOf = ord => {
  const date = new Date(ord * MS_PER_DAY);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

// Read the stored value. Anything that is not the expected shape starts fresh.
function load(storage) {
  const fresh = { days: {} };
  if (!storage) return fresh;
  try {
    const parsed = JSON.parse(storage.getItem(STREAK_KEY) ?? 'null');
    if (!isObj(parsed) || !isObj(parsed.days)) return fresh;
    const days = {};
    for (const [day, count] of Object.entries(parsed.days)) {
      if (DAY_RE.test(day) && typeof count === 'number' && Number.isFinite(count) && count > 0) days[day] = count;
    }
    return { days };
  } catch {
    return fresh;
  }
}

function save(storage, data) {
  if (!storage) return;
  try { storage.setItem(STREAK_KEY, JSON.stringify(data)); } catch { /* storage full or blocked: streak is best effort */ }
}

// Add `count` reviews to today's total.
export function recordReview(count = 1, now = new Date(), storage = defaultStorage()) {
  const amount = Math.floor(Number(count));
  if (!Number.isFinite(amount) || amount < 1) return;
  const data = load(storage);
  const today = dayOf(0, now);
  data.days[today] = (data.days[today] || 0) + amount;
  save(storage, data);
}

// Current streak, best streak, today's status, total reviews and the last 7 days (oldest -> newest).
export function getStreak(now = new Date(), storage = defaultStorage()) {
  const { days } = load(storage);
  const todayOrd = ordOf(dayOf(0, now));

  // Ordinals of every day with at least one review.
  const active = new Set();
  let total = 0;
  for (const [day, count] of Object.entries(days)) {
    active.add(ordOf(day));
    total += count;
  }

  const today = active.has(todayOrd);
  // Today counts if reviewed; otherwise the streak is still alive until today ends, so count from yesterday.
  let start = null;
  if (today) start = todayOrd;
  else if (active.has(todayOrd - 1)) start = todayOrd - 1;

  let current = 0;
  if (start !== null) {
    for (let ord = start; active.has(ord); ord--) current++;
  }

  // Longest run of consecutive active days ever.
  let best = 0, run = 0, prev = null;
  for (const ord of [...active].sort((a, b) => a - b)) {
    run = prev !== null && ord === prev + 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = ord;
  }

  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const day = strOf(todayOrd - i);
    last7.push({ day, count: days[day] || 0 });
  }

  return { current, best, today, total, last7 };
}
