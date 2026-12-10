// SpeedMSK · Learn-mode scheduler for the atlases (pure logic, no DOM).
// Batches of new structures are typed `reps` times each, with the hint fading
// per repetition. After each batch a short random review of already-learned
// structures runs, and the session ends with a final review.
// Hint levels mirror typing.js: full ghost, first letters, length only.

export const HINT_FULL = 0;   // every letter visible (ghost)
export const HINT_FIRST = 1;  // first letter of each word visible
export const HINT_LENGTH = 2; // underscores only, length kept

// Repetition 1 shows everything, repetition 2 the first letters, 3 only length.
const hintForRep = rep => Math.min(rep - 1, HINT_LENGTH);

function randomIndex(rng, size) {
  const value = Math.min(Math.max(rng(), 0), 1 - Number.EPSILON);
  return Math.min(size - 1, Math.floor(value * size));
}

// Fisher-Yates on a copy, driven by the injected rng so tests can seed it.
function shuffleWith(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randomIndex(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Weighted sample without replacement. Items missed before are drawn more often.
function sampleWeighted(pool, count, rng) {
  const bag = pool.slice();
  const picked = [];
  while (picked.length < count && bag.length) {
    const weight = item => (item.missed ? 3 : 1);
    const total = bag.reduce((sum, item) => sum + weight(item), 0);
    let roll = Math.min(Math.max(rng(), 0), 1 - Number.EPSILON) * total;
    let index = 0;
    for (; index < bag.length - 1; index += 1) {
      roll -= weight(bag[index]);
      if (roll < 0) break;
    }
    picked.push(bag[index]);
    bag.splice(index, 1);
  }
  return picked;
}

export function createLearnSession(entries, options = {}) {
  const batchSize = Math.max(1, Math.floor(options.batchSize ?? 3));
  const reps = Math.max(1, Math.floor(options.reps ?? 3));
  const finalReview = Math.max(0, Math.floor(options.finalReview ?? 5));
  const reviewSize = Math.max(1, Math.floor(options.reviewSize ?? 3));
  const rng = options.rng || Math.random;

  const items = (entries || []).map((entry, index) => ({
    entry, index, done: 0, hint: HINT_FULL, batch: -1, missed: false, flagged: false,
  }));
  const order = shuffleWith(items, rng);
  const batches = [];
  for (let start = 0; start < order.length; start += batchSize) {
    const batch = order.slice(start, start + batchSize);
    batch.forEach(item => { item.batch = batches.length; });
    batches.push(batch);
  }

  let phase = 'idle'; // 'idle' | 'learn' | 'review' | 'done'
  let inFinal = false;
  let activeBatch = -1;
  let nextBatch = 0;
  let queue = [];
  let shown = null; // { item, kind, rep, hint, final, answered }
  let learned = [];
  let correct = 0;
  let reviewCorrect = 0;

  const finished = () => !shown && phase === 'done';

  function chooseReview(pool, count) {
    if (!pool.length || count <= 0) return [];
    const forced = sampleWeighted(pool.filter(item => item.flagged), count, rng);
    const rest = sampleWeighted(pool.filter(item => !forced.includes(item)), count - forced.length, rng);
    return shuffleWith([...forced, ...rest], rng);
  }

  function startReview(sample, final) {
    phase = 'review';
    inFinal = final;
    queue = sample;
    for (const item of queue) item.hint = HINT_LENGTH;
    return true;
  }

  function startBatch() {
    if (nextBatch < batches.length) {
      activeBatch = nextBatch;
      nextBatch += 1;
      phase = 'learn';
      inFinal = false;
      queue = batches[activeBatch].slice();
      return true;
    }
    const sample = chooseReview(learned, finalReview);
    if (sample.length) return startReview(sample, true);
    phase = 'done';
    return false;
  }

  // Called only when the queue is empty. Returns true when a new queue was filled.
  function advance() {
    if (phase === 'done') return false;
    if (phase === 'learn') {
      // Batch finished: review a random sample of structures from earlier batches.
      const earlier = learned.filter(item => item.batch < activeBatch);
      const sample = chooseReview(earlier, reviewSize);
      if (sample.length) return startReview(sample, false);
      return startBatch();
    }
    if (phase === 'review' && inFinal) {
      phase = 'done';
      return false;
    }
    return startBatch();
  }

  function pull() {
    while (!shown) {
      if (queue.length) {
        const item = queue.shift();
        const learning = phase === 'learn';
        shown = {
          item,
          kind: learning ? 'learn' : 'review',
          rep: learning ? item.done + 1 : null,
          hint: item.hint,
          final: inFinal,
          answered: null,
        };
        return;
      }
      if (!advance()) return;
    }
  }

  function current() {
    if (!shown) {
      return {
        entry: null, kind: null, rep: null, hint: null, batch: activeBatch + 1, batches: batches.length,
        final: false, finished: finished(), answered: false, ok: null,
      };
    }
    return {
      entry: shown.item.entry,
      kind: shown.kind,
      rep: shown.rep,
      hint: shown.hint,
      batch: activeBatch + 1,
      batches: batches.length,
      final: shown.final,
      finished: false,
      answered: shown.answered !== null,
      ok: shown.answered,
    };
  }

  // Records the outcome of the shown item. The UI then calls next() to move on.
  function answer(ok) {
    if (!shown || shown.answered !== null) return;
    const { item } = shown;
    shown.answered = Boolean(ok);
    if (shown.kind === 'learn') {
      if (ok) {
        item.done += 1;
        correct += 1;
        if (item.done >= reps) {
          learned.push(item);
        } else {
          item.hint = hintForRep(item.done + 1);
          queue.push(item);
        }
      } else {
        // A miss does not advance the repetition; the hint steps back one level
        // and the item returns after two other items (or at once when alone).
        item.missed = true;
        item.hint = Math.max(HINT_FULL, item.hint - 1);
        queue.splice(Math.min(2, queue.length), 0, item);
      }
    } else if (ok) {
      reviewCorrect += 1;
      item.flagged = false;
    } else {
      // Missed review items come back later in this round and are flagged for the next one.
      item.missed = true;
      item.flagged = true;
      item.hint = Math.max(HINT_FULL, item.hint - 1);
      queue.splice(Math.min(2, queue.length), 0, item);
    }
  }

  // "I know this": the learner already studied the item, so the shown learn item
  // counts as correct and as learned at once, skipping its remaining repetitions.
  function known() {
    if (!shown || shown.answered !== null || shown.kind !== 'learn') return;
    const { item } = shown;
    shown.answered = true;
    correct += reps - item.done;
    item.done = reps;
    queue = queue.filter(other => other !== item);
    learned.push(item);
  }

  function next() {
    if (shown && shown.answered === null) return;
    shown = null;
    pull();
  }

  function stats() {
    return {
      correct,
      total: items.length * reps,
      learned: learned.length,
      reviewCorrect,
      batch: activeBatch + 1,
      batches: batches.length,
      finished: finished(),
    };
  }

  pull();

  return {
    current,
    answer,
    known,
    next,
    stats,
    get finished() { return finished(); },
  };
}
