/**
 * Your progress: the screen (finish-line.js works it out). A row on the start screen, a button after a workout, and an
 * address of its own, strength.html#progress, so it can be bookmarked and the phone's Back closes it. Adding a tape reading
 * takes the whole sheet (#measure): the tape is in one hand, so where it goes is seen before the box is.
 */
import { progressView, progressRow, dayOf, dayWords, SETS_AIM, TAPE_WEEK, HOLD, LINE } from './finish-line.js';
import { SHOW } from './beaten.js';
import { STALL } from './lift-trend.js';
import { EXERCISES } from './library.js';
import { readBody, saveTape, tapeFault } from './body-log.js';
import { sourceFor } from './sources.js';
import { weightText } from './words.js';
import { EASE_WEEKS, buildWeek, isEased } from './build-up.js';
import { tapeSvg } from './body-map.js';

export const HASH = '#progress';
/** Measuring, over the progress screen: an address of its own too, so the phone's Back goes back to progress. */
export const MEASURE = '#measure';
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};
const sub = (text) => (text ? el('p', { className: 'st-sub', textContent: text }) : null);

const h2 = (text) => el('h2', { textContent: text });
/** A node with data on it. */
const marked = (node, data) => { Object.assign(node.dataset, data); return node; };

const SAY = { done: '✓', missed: 'Missed', today: 'Today', next: 'Next' };
/** Every workout as a box: the days down, the weeks across, both named. The words in the boxes give way to marks where a box is too small for them (progress.css). */
function weekBoxes({ rows, cells }, now) {
  const weeks = cells[0].map((_, i) => i);
  const n = (list, is) => list.filter((c) => c === is).length;
  const told = weeks.filter((i) => i <= now).map((i) => cells.map((row) => row[i])).map((col, i) => `week ${i + 1}, ${n(col, 'done')} done${n(col, 'missed') ? `, ${n(col, 'missed')} missed` : ''}`);
  const box = (is) => marked(el('i', {}, SAY[is] ? el('span', { textContent: SAY[is] }) : null), { is });
  const node = el('div', { className: 'st-pg-grid',
    role: 'img', ariaLabel: `One box is one workout. ${told.join('; ') || 'Not started'}` },
    el('b', { className: 'st-pg-corner', textContent: 'Week' }),
    ...weeks.map((i) => marked(el('b', { className: 'st-pg-head' }, el('span', { textContent: 'Week ' }), String(i + 1)), { now: String(i === now) })),
    ...rows.flatMap((r, k) => [el('b', { className: 'st-pg-day-name' }, r.day, el('span', { textContent: `${r.day ? ' ' : ''}${r.name}` })), ...cells[k].map(box)]));
  node.setAttribute('style', `--weeks: ${weeks.length}; --rows: ${rows.length}`);
  return node;
}

const LINE_W = 56;
const LINE_H = 22;
/** A lift's own line, first session to last: up is up. One session is a dot. */
function rise(line) {
  const [low, high] = [Math.min(...line), Math.max(...line)];
  const x = (i) => 4 + (line.length > 1 ? (i / (line.length - 1)) * (LINE_W - 8) : 0);
  const y = (v) => (high === low ? LINE_H / 2 : LINE_H - 4 - ((v - low) / (high - low)) * (LINE_H - 8));
  const pts = line.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
  return el('span', { className: 'st-pg-rise', innerHTML: `<svg viewBox="0 0 ${LINE_W} ${LINE_H}" aria-hidden="true"><path d="M${pts.join('L')}"/><circle cx="${x(line.length - 1).toFixed(1)}" cy="${y(line.at(-1)).toFixed(1)}" r="3.2"/></svg>` });
}

const pounds = (load, s) => (['band', 'body'].includes(load) ? weightText({ load, weight: s.weight }) : `${s.weight} lb`);

/** A set in words: "45 lb × 10"; a lift with no weight, its reps. */
const setWords = (load, s) => (load === 'body' ? `${s.reps} reps` : `${pounds(load, s)} × ${s.reps}`);
/** What moved, in whole sets, so each number says what it is: the first time's best set, then the best one lately. The second part is the one to read. @returns {[string, string]} */
function moved(l) {
  const at = (s) => setWords(l.load, s);
  const say = { light: 'light so far, ', stuck: 'no gain lately, ', level: 'about the same, ', first: 'start, ', soon: 'too early, ' }[l.state];
  if (say) return [say, at(l.state === 'first' ? l.first : l.best)];
  if (l.harder && l.first.weight === l.best.weight && l.best.reps <= l.first.reps) return ['harder kind, ', at(l.best)];
  if (at(l.first) === at(l.best)) return ['more reps in all, ', at(l.best)];
  return [`${at(l.first)} → `, at(l.best)];
}

/** One lift he beat: what he did, and what it was. The same weight is said once. */
const beatRow = (b) => el('li', {}, el('b', { textContent: setWords(b.load, b.did) }),
  el('span', {}, el('span', { className: 'st-pg-name', textContent: EXERCISES[b.ex].name.replace(/ \(.*\)$/, '') }), ` last time ${b.did.weight === b.last.weight ? b.last.reps : setWords(b.load, b.last)}`));

/** One lift on one line: its name, its line, and where it went. */
function liftRow(l) {
  const [from, to] = moved(l);
  return marked(el('li', {}, el('span', { className: 'st-pg-name', textContent: l.name }), l.line ? rise(l.line) : el('span'),
    el('span', { className: 'st-pg-now' }, from, el('b', { textContent: to }))), { state: l.state });
}

/** The lifts with nothing to show yet, in one line. */
const waitingLine = (list) => (list.length ? `Still to come: ${list.map((l) => l.name).join(', ')}.` : '');

const tapeRow = (name, p) => (p ? el('li', {},
  el('span', { className: 'st-pg-name', textContent: name }),
  el('span', { className: 'st-pg-when', textContent: p.n > 1 ? `${dayWords(p.from)} to ${dayWords(p.to)}` : dayWords(p.from) }),
  el('span', { className: 'st-pg-now' }, p.n > 1 ? `${p.first} → ` : 'start, ', el('b', { textContent: `${p.last} in` }))) : null);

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
const HOW = (from) => [
  `What it can tell, and when: a lift you beat, from its second time. Workouts, from the end of your first week. A stall, and whether your lifts are climbing together, from the ${STALL + 1}th time of each. Your arm, from week ${TAPE_WEEK}. Before that it says too early.`,
  `Workouts: ${LINE.goal} of ${LINE.weeks * LINE.perWeek}, ${LINE.perWeek} a week from ${dayWords(from)}. One is missed when its week has no day left for it. It counts once half its sets are done; the bonus is extra. ${HOLD} days without one is on hold.`,
  `Lifts: your last two times against your first, by the average of your three best sets, weight and reps together. So less weight for a lot more reps can be up. On a leg lift part of your own weight counts too: that part is a guess. The line is one point a workout.`,
  `A stall: ${STALL} times running with no better one, unless you only stopped because you reached the reps asked for. One stalled lift doesn’t mean you are off track; all of them together standing still does. Our own rules, tried on made-up lifters.`,
  `Tape: ${sourceFor('tape-change').note} So an arm is judged after two readings in a row past it. The chest is shown and not judged.`,
  'How hard: 1 to 10 for the whole workout, to compare with yourself.',
  `Hard sets: working sets, and half a set where a lift works the muscle indirectly. ${sourceFor('weekly-sets').note}`,
];

/** @param {{store: import('./store.js').StrengthStore, rows: object|null, storage: Storage, canOpen: () => boolean}} o */
export function wireProgress({ store, rows, storage, canOpen }) {
  let pushed = false; // opened here, so Close can go back the way it came
  let stepped = false; // the same for measuring, over it
  let toPlan = false; // closing to change the plan: its settings come into view
  let turn = 0;

  /** The row on the start screen: there once a workout is saved. */
  const draw = () => { const line = progressRow(store.sessions, Date.now()); $('progress-row').hidden = !line; $('progress-sub').textContent = line; };

  async function drawSheet() {
    const mine = ++turn;
    let kept = [];
    try {
      kept = (await rows?.all()) ?? [];
    } catch { /* storage blocked: what the page's own value holds still shows */ }
    if (mine !== turn) return; // drawn again meanwhile
    const waiting = (store.data.forRows ?? []).map((r) => ({ ...store.sessions.find((s) => s.at === r.at), ...r })); // finished a moment ago, its row not written yet
    const now = Date.now();
    const v = progressView({ rows: [...waiting.filter((r) => !kept.some((k) => k.at === r.at)), ...kept], sessions: store.sessions, days: store.data.days, body: readBody(storage), now, keeps: Boolean(rows), planAt: store.data.planAt ?? store.data.startAt });
    const light = isEased(store.data) && buildWeek({ ...store.data, now }) <= EASE_WEEKS; // fewer sets on purpose: nothing is short
    drawNow(v);
    drawLead(v.beaten);
    drawLifts(v);
    drawMore(v, light);
    $('progress-why').replaceChildren(...HOW(v.from).map((t) => el('li', { textContent: t })));
    for (const part of ['arm', 'chest']) $(`tape-${part}-last`).textContent = v.tape[part] ? `Last: ${v.tape[part].last} in, ${dayWords(v.tape[part].to)}` : 'Your first one';
    drawSave();
    $('progress-sheet').dataset.drawn = 'true';
  }

  /** First of all: how it is going, large, and by how much; every workout as a box; what to do next. A reader is told where they stand before any number needs remembering (the owner, Dec 26). */
  function drawNow(v) {
    const w = v.workouts;
    $('progress-body').replaceChildren(marked(el('div', { className: 'st-pg-verdict' }, el('p', { className: 'st-pg-title', textContent: v.verdict.title }),
      el('p', { className: 'st-pg-far', textContent: v.verdict.text })), { tone: v.verdict.tone }));
    const left = v.grid.cells.flat().filter((c) => ['todo', 'today', 'next'].includes(c)).length;
    const count = (n, word, is) => (n ? el('span', {}, marked(el('b', { textContent: String(n) }), { is }), ` ${word}`) : null);
    const change = w.plan && el('button', { type: 'button', textContent: 'Change the plan' });
    change?.addEventListener('click', () => { if ($('settings-panel').hidden) $('settings-row').click(); toPlan = true; close(); });
    $('progress-work').replaceChildren(...[weekBoxes(v.grid, w.now),
      el('p', { className: 'st-pg-counts' }, count(w.done, 'done', 'done'), count(w.missed, 'missed', 'missed'), count(left, 'left', 'todo'),
        el('span', { className: 'st-pg-goal', textContent: `Goal: ${w.goal} of the ${w.planned} planned. ${v.when}` })),
      w.plan && el('p', { className: 'st-pg-plan' }, w.plan), change].filter(Boolean));
    $('progress-next').replaceChildren(el('p', { className: 'st-sub', textContent: v.next.label }), el('p', { className: 'st-pg-do', textContent: v.next.text }));
  }

  /** Then the lifts he beat in his latest workout that beat any. With none there is no empty place for them. */
  function drawLead(b) {
    const none = !b?.at;
    $('progress-lead').hidden = none || measuring();
    if (none) return $('progress-lead').replaceChildren();
    const more = b.beats.length - SHOW;
    $('progress-lead').replaceChildren(h2(`You beat last time, ${dayWords(dayOf(b.at))}`),
      el('ul', { className: 'st-pg-beats' }, ...b.beats.slice(0, SHOW).map(beatRow)),
      ...(more > 0 ? [sub(`And ${more} more.`)] : []));
  }

  /** The main lifts, and the tape. */
  function drawLifts(v) {
    const order = ['stuck', 'up', 'level', 'soon', 'first', 'light'];
    const seen = v.lifts.lifts.filter((l) => l.state !== 'none').toSorted((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
    $('progress-lifts').replaceChildren(h2('Main lifts'), sub(v.lifts.text), seen.some((l) => l.state === 'up') ? sub('Your best set, weight × reps: the first time → lately. Both count. The line goes workout by workout.') : '', el('ul', { className: 'st-pg-list' }, ...seen.map(liftRow)), (seen.length ? sub(waitingLine(v.lifts.lifts.filter((l) => l.state === 'none'))) : null) ?? '');
    $('progress-tape').replaceChildren(...[el('ul', { className: 'st-pg-list' }, ...[tapeRow('Right arm', v.tape.arm), tapeRow('Chest', v.tape.chest)].filter(Boolean)), sub([v.tape.again, v.tape.text].filter(Boolean).join(' '))].filter(Boolean));
    $('tape-open').textContent = v.tape.again ? 'Measure again' : 'Add a reading';
  }

  /** Under it: how hard, the old energy answers, and the sets of the muscles that lead. */
  function drawMore(v, light) {
    $('progress-more').replaceChildren(...[
      el('div', {}, ...[h2('How hard it was'), ratingBars(v.hard.all, 'How hard each workout was, of 10', 10), sub(v.hard.text),
        ...(v.energy ? [h2('Energy after a workout'), // asked until Dec 25: its own scale, so its own bars
          v.energy.first ? el('p', { className: 'st-pg-count' }, `${v.energy.first} → `, el('b', { textContent: String(v.energy.last) })) : null,
          ratingBars(v.energy.all, 'Energy after each workout, of 5', 5), sub(v.energy.text)] : [])].filter(Boolean)),
      v.sets && el('div', {}, h2('Hard sets, last 7 days'),
        el('ul', { className: 'st-pg-sets' }, ...v.sets.map((s) => el('li', {}, el('b', { textContent: String(s.sets) }), s.muscle, el('span', { className: 'st-pg-short', textContent: s.sets >= SETS_AIM ? '✓' : light ? '' : `${SETS_AIM - s.sets} to go` })))),
        sub(light ? `Fewer on purpose in the first ${EASE_WEEKS} weeks. Then the aim is ${SETS_AIM} or more a week for each.` : `Aim for ${SETS_AIM} or more a week each: that is where research sees more growth.`))].filter(Boolean));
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
    const said = fault ?? (kept ? `Saved for ${dayWords(reading.day)}, on this device only.` : 'Not saved: this device has no room for it.');
    $('tape-said').textContent = said;
    $('tape-said').dataset.fault = String(!kept);
    if (!kept) return;
    for (const id of ['tape-arm', 'tape-chest']) $(id).value = '';
    $('tape-kept').textContent = said;
    drawSheet();
    if (measuring()) back(); // the new reading is on the progress screen, and that it was kept
  }

  const measuring = () => !$('tape-form').hidden;
  /** The sheet as progress, or as measuring. One way out at the top: Back from measuring, Close from progress. */
  function face(measure) {
    if (measuring() === measure) return;
    $('tape-form').hidden = !measure;
    for (const id of ['progress-now', 'progress-lead', 'tape-box', 'progress-lifts', 'progress-more', 'progress-how']) $(id).hidden = measure;
    if (!measure && !$('progress-lead').firstChild) $('progress-lead').hidden = true; // nothing beaten to show
    $('progress-title').textContent = measure ? 'Measure' : 'Your progress';
    $('progress-close').textContent = measure ? 'Back' : 'Close';
    if (measure) {
      $('tape-day').value = dayOf(Date.now());
      $('tape-said').textContent = 'Stays on this device.';
      $('tape-said').dataset.fault = 'false';
      $('tape-kept').textContent = '';
      drawSave();
    }
    globalThis.scrollTo?.(0, 0);
  }

  function show() {
    if (!canOpen() || !$('progress-sheet').hidden) return;
    for (const id of ['pick', 'body', 'tech', 'gear', 'summary']) $(id).hidden = true;
    $('progress-sheet').hidden = false;
    $('tape-day').value = $('tape-day').max = dayOf(Date.now());
    $('tape-kept').textContent = '';
    for (const part of ['arm', 'chest']) $(`tape-${part}-pic`).innerHTML = tapeSvg(part);
    globalThis.scrollTo?.(0, 0);
    return drawSheet();
  }
  function hide() {
    pushed = false;
    if ($('progress-sheet').hidden) return;
    face(false);
    $('progress-sheet').hidden = true;
    $('pick').hidden = false;
    draw();
    if (toPlan) $('settings-row').scrollIntoView?.({ block: 'start' });
    toPlan = false;
  }

  /** What the address says, shown. @returns {Promise<void>|undefined} */
  function look() {
    if (!globalThis.location) return;
    const measure = location.hash === MEASURE;
    if (!measure) stepped = false;
    if (!measure && location.hash !== HASH) return hide();
    const drawn = $('progress-sheet').hidden ? show() : drawSheet(); // up already: the saved rows may only now be in (main.js)
    if (!$('progress-sheet').hidden) face(measure); // hidden still: a workout is on
    return drawn;
  }
  function open() {
    if (!globalThis.location || location.hash === HASH) return show();
    pushed = true;
    location.hash = HASH; // hashchange shows it
  }
  function measure() {
    if (!globalThis.location) return face(true);
    stepped = true;
    location.hash = MEASURE;
  }
  /** From measuring to progress. */
  function back() {
    if (!globalThis.location) return face(false);
    if (stepped) { stepped = false; history.back(); return; }
    globalThis.history?.replaceState?.(null, '', HASH);
    look();
  }
  function close() {
    if (pushed) { pushed = false; history.back(); return; } // hashchange hides it
    globalThis.history?.replaceState?.(null, '', `${location.pathname}${location.search}`);
    hide();
  }

  $('progress-row').addEventListener('click', open);
  $('progress-close').addEventListener('click', () => (measuring() ? back() : close()));
  $('tape-open').addEventListener('click', measure);
  $('tape-save').addEventListener('click', save);
  $('tape-day').addEventListener('change', drawSave);
  $('tape-form').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  globalThis.addEventListener?.('hashchange', look);
  /** Lifts came in from another device while it was open. */
  const refresh = () => { if (!$('progress-sheet').hidden) drawSheet(); };
  return { draw, open, look, refresh };
}
