/**
 * Your progress: the screen (finish-line.js works it out). A row on the start screen, a button after a workout, and an
 * address of its own, strength.html#progress, so it can be bookmarked and the phone's Back closes it.
 */
import { progressView, progressRow, dayOf, dayWords, SETS_AIM, STALL, LINE } from './finish-line.js';
import { readBody, saveTape, tapeFault } from './body-log.js';
import { sourceFor } from './sources.js';
import { weightText } from './words.js';
import { EASE_WEEKS, buildWeek, isEased } from './build-up.js';

export const HASH = '#progress';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const sub = (text) => (text ? el('p', { className: 'st-sub', textContent: text }) : null);
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const set = (s, load) => (['band', 'body'].includes(load) ? `${weightText({ load, weight: s.weight })} × ${s.reps}` : `${s.weight} lb × ${s.reps}`);

/** The nine weeks, a column each: done, missed (its week is over), still to come. */
function weekMarks(w) {
  return el('div', { className: 'st-pg-weeks',
    role: 'img', ariaLabel: `Week by week: ${w.weeks.map((n, i) => (i > w.now ? null : `${n} of ${LINE.perWeek}`)).filter(Boolean).join(', ') || 'not started'}` },
    ...w.weeks.map((n, i) => {
      const col = el('span', { className: 'st-pg-week' }, ...Array.from({ length: Math.max(LINE.perWeek, n) }, (_, k) => {
        const dot = el('i');
        dot.dataset.is = k < n ? 'done' : i < w.now ? 'missed' : 'todo';
        return dot;
      }));
      col.dataset.now = String(i === w.now);
      return col;
    }));
}

const STATE = { up: 'Up', stuck: 'Stalled', soon: 'Too soon', first: 'Start' };
function liftRow(l) {
  const row = el('li', {},
    el('span', { className: 'st-pg-name', textContent: l.name }),
    el('span', { className: 'st-pg-state', textContent: l.harder && l.state === 'up' ? 'Up, harder kind' : STATE[l.state] }),
    el('span', { className: 'st-pg-from', textContent: l.first === l.best ? set(l.first, l.load) : `${set(l.first, l.load)} → ${set(l.best, l.load)}` }));
  row.dataset.state = l.state;
  return row;
}

/** The lifts with nothing to show yet, in one line. */
const waitingLine = (list) => (list.length ? `Not lifted yet: ${list.map((l) => l.name).join(', ')}.` : '');

const tapeRow = (name, p) => (p ? el('li', {},
  el('span', { className: 'st-pg-name', textContent: name }),
  el('span', { className: 'st-pg-state', textContent: p.n > 1 ? `${signed(p.change)} in` : 'Start' }),
  el('span', { className: 'st-pg-from', textContent: p.n > 1 ? `${p.first} in, ${dayWords(p.from)} → ${p.last} in, ${dayWords(p.to)}` : `${p.first} in, ${dayWords(p.from)}` })) : null);

/** Every rating as a bar, oldest first; the last thirty fit. */
function ratingBars(all, what, of) {
  if (!all.length) return null;
  const host = el('div', { className: 'st-pg-energy',
    role: 'img', ariaLabel: `${what}, oldest first: ${all.slice(-30).map((e) => e.n).join(', ')}` },
    ...all.slice(-30).map((e) => { const bar = el('i'); bar.dataset.n = String(e.n); bar.setAttribute('style', `--n: ${e.n}`); return bar; }));
  host.dataset.of = String(of);
  return host;
}

/** Where the judgments come from, in the order of the screen. */
const HOW = () => [
  `Workouts: ${LINE.goal} of ${LINE.weeks * LINE.perWeek}, ${LINE.perWeek} a week from ${dayWords(LINE.from)}. A week is judged once it is over. A workout counts once half its sets are done; the bonus is extra.`,
  `Lifts: your best set the first time against your best of the last two times. More weight is up; so is the same weight for more reps. ${STALL} times with no gain on the first is a stall. Our own rules.`,
  `Tape: ${sourceFor('tape-change').note}`,
  'How hard: 1 to 10 for the whole workout, to compare with yourself. Two at 9 or 10 in a row take one set off the next: our own rule.',
  `Hard sets: working sets, and half a set where a lift works the muscle indirectly. ${sourceFor('weekly-sets').note}`,
];

/** @param {{store: import('./store.js').StrengthStore, rows: object|null, storage: Storage, canOpen: () => boolean}} o */
export function wireProgress({ store, rows, storage, canOpen }) {
  let pushed = false; // opened here, so Close can go back the way it came
  let turn = 0;

  /** The row on the start screen. */
  const draw = () => { $('progress-sub').textContent = progressRow(store.sessions, Date.now()); };

  async function drawSheet() {
    const mine = ++turn;
    let kept = [];
    try {
      kept = (await rows?.all()) ?? [];
    } catch { /* storage blocked: what the page's own value holds still shows */ }
    if (mine !== turn) return; // drawn again meanwhile
    const waiting = (store.data.forRows ?? []).map((r) => ({ ...store.sessions.find((s) => s.at === r.at), ...r })); // finished a moment ago, its row not written yet
    const now = Date.now();
    const v = progressView({ rows: [...waiting.filter((r) => !kept.some((k) => k.at === r.at)), ...kept], sessions: store.sessions, days: store.data.days, body: readBody(storage), now, keeps: Boolean(rows) });
    const light = isEased(store.data) && buildWeek({ ...store.data, now }) <= EASE_WEEKS; // fewer sets on purpose: nothing is short
    const verdict = el('div', { className: 'st-pg-verdict' }, el('p', { className: 'st-pg-title', textContent: v.verdict.title }), el('p', { textContent: v.verdict.text }), sub(v.when));
    verdict.dataset.tone = v.verdict.tone;
    $('progress-body').replaceChildren(verdict,
      el('h2', { textContent: 'Workouts' }),
      el('p', { className: 'st-pg-count' }, el('b', { textContent: String(v.workouts.done) }), ` of ${v.workouts.planned} · goal ${v.workouts.goal}`),
      weekMarks(v.workouts), sub(v.workouts.text), sub(v.workouts.plan) ?? '',
      el('h2', { textContent: 'Main lifts' }), sub(v.lifts.text),
      el('ul', { className: 'st-pg-list' }, ...v.lifts.lifts.filter((l) => l.n).toSorted((a, b) => (b.state === 'stuck') - (a.state === 'stuck')).map(liftRow)),
      sub(waitingLine(v.lifts.lifts.filter((l) => !l.n))) ?? '');
    $('progress-tape').replaceChildren(...[el('ul', { className: 'st-pg-list' }, tapeRow('Right arm', v.tape.arm), tapeRow('Chest', v.tape.chest)), sub(v.tape.text)].filter(Boolean));
    $('progress-more').replaceChildren(...[
      el('h2', { textContent: 'How hard it was' }), ratingBars(v.hard.all, 'How hard each workout was, of 10', 10), sub(v.hard.text),
      ...(v.energy ? [el('h2', { textContent: 'Energy after a workout' }), // asked until Dec 25: its own scale, so its own bars
        v.energy.first ? el('p', { className: 'st-pg-count' }, `${v.energy.first} → `, el('b', { textContent: String(v.energy.last) })) : null,
        ratingBars(v.energy.all, 'Energy after each workout, of 5', 5), sub(v.energy.text)] : []),
      ...(v.sets ? [el('h2', { textContent: 'Hard sets, last 7 days' }),
        el('ul', { className: 'st-pg-sets' }, ...v.sets.map((s) => el('li', {}, el('b', { textContent: String(s.sets) }), s.muscle, el('span', { className: 'st-pg-short', textContent: s.sets >= SETS_AIM ? '✓' : light ? '' : `${SETS_AIM - s.sets} to go` })))),
        sub(light ? `Fewer on purpose in the first ${EASE_WEEKS} weeks. Then the aim is ${SETS_AIM} or more a week for each.` : `The aim is ${SETS_AIM} or more a week for each: that is where the research sees more growth.`)] : [])].filter(Boolean));
    $('progress-why').replaceChildren(...HOW().map((t) => el('li', { textContent: t })));
    $('tape-add').open = $('tape-add').open || !v.tape.arm && !v.tape.chest; // folded once there is a reading to see
    drawSave();
  }

  /** Save says so when it would write over a reading. */
  function drawSave() {
    const has = readBody(storage).tape.some((t) => t.day === $('tape-day').value);
    $('tape-save').textContent = has ? `Replace ${dayWords($('tape-day').value)}’s reading` : 'Save reading';
  }

  function save() {
    const typed = (id) => ($(id).value === '' ? null : Number($(id).value));
    const reading = { day: $('tape-day').value, arm: typed('tape-arm'), chest: typed('tape-chest') };
    const fault = tapeFault(reading, dayOf(Date.now()));
    const kept = !fault && saveTape(storage, reading);
    $('tape-said').textContent = fault ?? (kept ? `Saved for ${dayWords(reading.day)}, on this phone only.` : 'Not saved: this phone has no room for it.');
    if (!kept) return;
    for (const id of ['tape-arm', 'tape-chest']) $(id).value = '';
    drawSheet();
  }

  function show() {
    if (!canOpen() || !$('progress-sheet').hidden) return;
    for (const id of ['pick', 'body', 'tech', 'gear', 'summary']) $(id).hidden = true;
    $('progress-sheet').hidden = false;
    $('tape-day').value = $('tape-day').max = dayOf(Date.now());
    globalThis.scrollTo?.(0, 0);
    return drawSheet();
  }
  function hide() {
    if ($('progress-sheet').hidden) return;
    $('progress-sheet').hidden = true;
    $('pick').hidden = false;
    draw();
  }

  /** What the address says, shown. @returns {Promise<void>|undefined} */
  const look = () => (!globalThis.location ? undefined : location.hash === HASH ? show() : hide());
  function open() {
    if (!globalThis.location || location.hash === HASH) return show();
    pushed = true;
    location.hash = HASH; // hashchange shows it
  }
  function close() {
    if (pushed) { pushed = false; history.back(); return; } // hashchange hides it
    globalThis.history?.replaceState?.(null, '', `${location.pathname}${location.search}`);
    hide();
  }

  $('progress-row').addEventListener('click', open);
  $('progress-close').addEventListener('click', close);
  $('tape-save').addEventListener('click', save);
  $('tape-day').addEventListener('change', drawSave);
  $('tape-form').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  globalThis.addEventListener?.('hashchange', look);
  /** Lifts came in from another device while it was open. */
  const refresh = () => { if (!$('progress-sheet').hidden) drawSheet(); };
  return { draw, open, look, refresh };
}
