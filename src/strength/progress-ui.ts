/**
 * Your progress: the screen (finish-line.ts works it out). A row on the start screen, a button after a workout, and an
 * address of its own, strength.html#progress, so it can be bookmarked and the phone's Back closes it. Adding a tape reading
 * takes the whole sheet (#measure): the tape is in one hand, so where it goes is seen before the box is.
 */
import { progressView, progressRow, isSame, dayWords, SETS_AIM, STALL, LINE } from './finish-line.ts';
import { localDay } from '../day.ts';
import { anyNotCounted, drawLast } from './not-counted-ui.ts';
import { readBody, saveTape, tapeFault } from './body-log.ts';
import { sourceFor } from './sources.ts';
import { weightText } from './words.ts';
import { EASE_WEEKS, buildWeek, isEased } from './build-up.ts';
import { tapeSvg } from './body-map.ts';
import { go, here, leave, onPlace, stateHere } from './places.ts';
import { actionNode } from '../kit/press/button.ts';
import { sayWrong } from '../kit/type/field.ts';
import { say } from '../kit/say/said.ts';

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

/** The nine weeks, a numbered column each: done, missed (its week is over), still to come, or from before the lifter began. */
function weekMarks(w) {
  const is = (i, k) => (k < w.weeks[i] ? 'done' : i >= w.now ? 'todo' : k < w.owed[i] ? 'missed' : 'before');
  const col = (n, i) => marked(el('span', { className: 'st-pg-week' },
    el('b', { textContent: String(i + 1) }),
    ...Array.from({ length: Math.max(LINE.perWeek, n) }, (_, k) => marked(el('i'), { is: is(i, k) }))), { now: String(i === w.now) });
  return el('div', { className: 'st-pg-weeks',
    role: 'img', ariaLabel: `Week by week: ${w.weeks.map((n, i) => (i > w.now ? null : `week ${i + 1}, ${n} of ${LINE.perWeek}`)).filter(Boolean).join('; ') || 'not started'}` }, ...w.weeks.map(col));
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

/** What moved, first to now: the weight, or the reps while the weight is the same. The second part is the one to read. */
function moved(l): [string, string] {
  const at = (s) => (['band', 'body'].includes(l.load) ? weightText({ load: l.load, weight: s.weight }) : `${s.weight} lb`);
  if (l.state === 'light') return ['light so far, ', at(l.best)];
  if (l.state === 'flat' && isSame(l)) return ['still ', at(l.best)];
  if (l.state === 'first') return ['start, ', at(l.first)];
  if (l.state === 'soon') return ['same so far, ', at(l.best)];
  if (l.harder && l.first === l.best) return ['harder kind, ', at(l.best)];
  return l.first.weight === l.best.weight ? [`${at(l.best)}, ${l.first.reps} → `, `${l.best.reps} reps`] : [`${l.first.weight} → `, at(l.best)];
}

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
  `Workouts: ${LINE.goal} of ${LINE.weeks * LINE.perWeek}, ${LINE.perWeek} a week from ${dayWords(from)}. A week is judged once it is over. A workout counts once half its sets are done; the bonus is extra.`,
  `Lifts: your best set the first time against your best of the last two. The line is one point a workout. More weight is up; so is the same weight for more reps. After ${STALL} times with no gain on the first it says so, and doesn't judge it. Our own rules.`,
  `Tape: ${sourceFor('tape-change').note}`,
  'How hard: 1 to 10 for the whole workout, to compare with yourself.',
  `Hard sets: working sets, and half a set where a lift works the muscle indirectly. ${sourceFor('weekly-sets').note}`,
];

/** The number in a box, or null when it is empty. */
const typed = (id) => ($(id).value === '' ? null : Number($(id).value));

/** Was a number that can't be taken out as he went to Save? Then it is said once, and nothing is kept behind his back: a second press leaves it out. */
function takenOut() {
  const off = ['tape-arm', 'tape-chest'].find((id) => $(id).ariaInvalid === 'true');
  if (!off) return false;
  sayWrong($(off), null);
  say($('tape-said'), `Nothing saved yet: the ${off === 'tape-arm' ? 'arm' : 'chest'} can’t be right. Type it again, or press Save once more to leave it out.`, { again: true });
  $('tape-said').dataset.fault = 'true';
  $(off).focus();
  return true;
}

/** @param o notCounted: a lift isn't to count, or is after all */
export function wireProgress({ store, rows, storage, canOpen, notCounted }: {store: import('./store.ts').StrengthStore, rows: Loose|null, storage: Storage, canOpen: () => boolean, notCounted: (id: number, on: boolean) => Promise<boolean>}) {
  let turn = 0;

  /** The row on the start screen: there once a workout is saved. */
  const draw = () => { const line = progressRow(store.sessions, Date.now()); $('progress-row').hidden = !line; $('progress-sub').textContent = line; if (!line) onlyThose(); };
  /** No workout that counts so far, but one that was left out: the way to count it after all is still there. */
  const onlyThose = async () => { if (anyNotCounted(await rows?.all().catch(() => []) ?? []) && !store.sessions.length) { $('progress-row').hidden = false; $('progress-sub').textContent = 'None counted so far'; } };

  async function drawSheet() {
    const mine = ++turn;
    let kept = [];
    try {
      kept = (await rows?.all()) ?? [];
    } catch { /* storage blocked: what the page's own value holds still shows */ }
    if (mine !== turn) return; // drawn again meanwhile
    const waiting = (store.data.forRows ?? []).map((r) => ({ ...store.data.sessions.find((s) => s.at === r.at), ...r })); // finished a moment ago, its row not written yet
    const now = Date.now();
    const v = progressView({ rows: [...waiting.filter((r) => !kept.some((k) => k.at === r.at)), ...kept], sessions: store.sessions, days: store.data.days, body: readBody(storage), now, keeps: Boolean(rows) });
    const light = isEased(store.data) && buildWeek({ ...store.data, now }) <= EASE_WEEKS; // fewer sets on purpose: nothing is short
    drawAnswer(v);
    drawWork(v);
    drawMore(v, light);
    drawLast($('progress-last'), kept, async (id, on) => await notCounted(id, on) && (await drawSheet(), true));
    $('progress-why').replaceChildren(...HOW(v.from).map((t) => el('li', { textContent: t })));
    for (const part of ['arm', 'chest']) $(`tape-${part}-last`).textContent = v.tape[part] ? `Last: ${v.tape[part].last} in, ${dayWords(v.tape[part].to)}` : 'Your first one';
    drawSave();
    delete $('progress-sheet').dataset.reading;
  }

  /** Is it working, in one line. */
  function drawAnswer(v) {
    $('progress-body').replaceChildren(marked(el('div', { className: 'st-pg-verdict' }, el('p', { className: 'st-pg-title', textContent: v.verdict.title }),
      el('div', {}, el('p', { textContent: v.verdict.text }), sub(v.when))), { tone: v.verdict.tone }));
  }

  /** The two things done every week, and the tape. */
  function drawWork(v) {
    const w = v.workouts;
    const plan = w.plan && el('p', { className: 'st-pg-plan' }, w.plan);
    const change = w.plan && actionNode('Change the plan', { does: 'open', type: 'button' }, () => go('#settings'));
    const during = w.now >= 0 && w.now < w.weeks.length;
    $('progress-work').replaceChildren(...[h2(during ? `Workouts, week ${w.now + 1} of ${w.weeks.length}` : 'Workouts'),
      el('p', { className: 'st-pg-count' }, el('b', { textContent: String(w.done) }), ` of ${w.goal} to reach`),
      weekMarks(w), plan ? null : sub(w.text), plan, change].filter(Boolean));
    const order = ['up', 'flat', 'soon', 'first', 'light'];
    const seen = v.lifts.lifts.filter((l) => l.state !== 'none').toSorted((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
    $('progress-lifts').replaceChildren(h2('Main lifts'), sub(v.lifts.text), el('ul', { className: 'st-pg-list' }, ...seen.map(liftRow)), (seen.length ? sub(waitingLine(v.lifts.lifts.filter((l) => l.state === 'none'))) : null) ?? '');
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
    if (takenOut()) return;
    const reading = { day: $('tape-day').value, arm: typed('tape-arm'), chest: typed('tape-chest') };
    const fault = tapeFault(reading, localDay(Date.now()));
    const kept = !fault && saveTape(storage, reading);
    const said = fault ?? (kept ? `Saved for ${dayWords(reading.day)}, on this device only.` : 'Not saved: this device has no room for it.');
    say($('tape-said'), said, { again: true });
    $('tape-said').dataset.fault = String(!kept);
    if (!kept) return;
    for (const id of ['tape-arm', 'tape-chest']) $(id).value = '';
    say($('tape-kept'), said, { again: true });
    drawSheet();
    if (measuring()) back(); // the new reading is on the progress screen, and that it was kept
  }

  const measuring = () => !$('tape-form').hidden;
  /** The sheet as progress, or as measuring. One way out at the top: Back from measuring, Close from progress. */
  function face(measure) {
    if (measuring() === measure) return;
    $('tape-form').hidden = !measure;
    for (const id of ['progress-body', 'progress-work', 'tape-box', 'progress-lifts', 'progress-more', 'progress-last', 'progress-how']) $(id).hidden = measure;
    $('progress-title').textContent = measure ? 'Measure' : 'Your progress';
    $('progress-close').textContent = measure ? 'Back' : 'Close';
    if (measure) {
      $('tape-day').value = localDay(Date.now());
      say($('tape-said'), 'Stays on this device.');
      $('tape-said').dataset.fault = 'false';
      say($('tape-kept'), '');
      drawSave();
    }
    globalThis.scrollTo?.(0, 0);
  }

  function show() {
    if (!canOpen() || !$('progress-sheet').hidden) return;
    for (const id of ['pick', 'body', 'tech', 'gear', 'summary']) $(id).hidden = true;
    $('progress-sheet').hidden = false;
    $('progress-sheet').dataset.reading = 'true'; // the saved workouts come a moment later: until then one line says so, not half a page that is pushed down (progress.css)
    $('tape-day').value = $('tape-day').max = localDay(Date.now());
    say($('tape-kept'), '');
    for (const part of ['arm', 'chest']) $(`tape-${part}-pic`).innerHTML = tapeSvg(part);
    globalThis.scrollTo?.(0, 0);
    return drawSheet();
  }
  function hide() {
    if ($('progress-sheet').hidden) return;
    face(false);
    $('progress-sheet').hidden = true;
    if (here()) return; // on to another screen, which shows itself
    $('pick').hidden = false;
    draw();
  }

  /** What the address says, shown. */
  function look(): Promise<void>|undefined {
    const measure = here() === MEASURE;
    if (!measure && here() !== HASH) return hide();
    const drawn = $('progress-sheet').hidden ? show() : drawSheet(); // up already: the saved rows may only now be in (main.ts)
    if (!$('progress-sheet').hidden) face(measure); // hidden still: a workout is on
    return drawn;
  }
  const open = () => go(HASH);
  /** From measuring to progress, also for someone who came straight to measuring. */
  const back = () => (stateHere()?.inside ? leave() : go(HASH, { replace: true }));

  $('progress-row').addEventListener('click', open);
  $('progress-close').addEventListener('click', () => (measuring() ? back() : leave()));
  $('tape-open').addEventListener('click', () => go(MEASURE));
  $('tape-save').addEventListener('click', save);
  $('tape-day').addEventListener('change', drawSave);
  $('tape-form').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  onPlace(look);
  /** Lifts came in from another device while it was open. */
  const refresh = () => { if (!$('progress-sheet').hidden) drawSheet(); };
  return { draw, open, look, refresh };
}
