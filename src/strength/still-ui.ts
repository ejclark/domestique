/**
 * The workout stops, and one screen says where it stands and what each way on does: "Paused" when they said "pause", or nobody has finished the set
 * or come back from the rest in a good while (session.ts, still), "End here?" before a workout ends for good, and a workout the
 * page closed on (open-lift.ts, drawn by main.ts with the same parts). Three screens, one look, one word for each way: Carry on, End workout.
 * The same two by voice: buddy-commands.ts.
 */
import { stillPic } from './stills.ts';
import { moveFor } from './technique.ts';
import { loadSvg } from './load-ui.ts';
import { markRows, setMarks } from './live-ui.ts';
import { targetText } from './words.ts';
import { didDay } from './program.ts';

const $ = (id) => document.getElementById(id);
const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids);
  return n;
};

const sets = (n) => `${n} set${n === 1 ? '' : 's'}`;
/** What ending does with the sets so far, on the button that does it. */
export const keptWord = (n) => (n ? `${n === 1 ? 'Your set is' : `Your ${n} sets are`} kept` : 'No sets to keep yet');

/** What stands on a button: what it does, and the small line under it. */
type Words = [string, string];
/** What a question before something for good says: out is there where they may also step out. */
export type Asked = {title: string, sub: string, go: Words, stay: Words, out?: Words};

/** What stands on Paused. @param v session.view() @param say what the microphone waits for, when it hears */
export function stillWords(v: {setsDone?: number, phase?: string, step?: Loose, asked?: boolean}, say: string = ''): {title: string, sub: string, go: Words, done: Words|null, end: Words} {
  const set = v.phase === 'set';
  return {
    title: 'Paused',
    sub: say ? `The clock stopped. Say “${say}”.` : v.asked ? 'The clock stopped.' : 'Nothing moved, so the clock stopped.',
    go: ['Carry on', set && !v.asked ? 'This set again' : ''],
    done: set ? ['I did this set', `All ${v.step.reps} reps${v.step.side ? ' each side' : ''}`] : null,
    end: ['End workout', keptWord(v.setsDone)],
  };
}

/** What ending does with the sets not done: skipped, unless too few were done for the plan to call the day done (program.ts didDay). @param day the plan's workout, '' when it is none */
function restWord({ setsDone, setsTotal }: {setsDone: number, setsTotal: number}, day: string, keeps) {
  const rest = setsTotal - setsDone;
  if (!rest) return '';
  if (keeps && setsDone) return ` The rest stays open ${keeps}.`;
  if (day && !didDay({ setsDone, setsPlanned: setsTotal })) return ` Under half, so ${day} is still to do.`;
  return rest === 1 ? ' The other one is skipped.' : ` The other ${rest} are skipped.`;
}

/** Before it ends for good. @param say how to answer out loud @param keeps how long what is left stays open (visits.ts) */
export const endWords = (v: {setsDone: number, setsTotal: number}, day: string = '', say: string = '', keeps: string = ''): Asked => ({
  title: 'End here?',
  sub: `${v.setsDone} of ${sets(v.setsTotal)} done.${restWord(v, day, keeps)}${say ? ` ${say}` : ''}`,
  go: ['End workout', keptWord(v.setsDone)],
  stay: ['Keep going', ''],
  out: ['Step out', 'It waits for you on today’s page'],
});

/** Before the sets of an open workout are thrown away. */
export const dropWords = (n: number): Asked => ({
  title: n ? `Delete ${sets(n)}?` : 'Delete it?',
  sub: n ? 'You can\u2019t get them back. Next time\u2019s weights stay as they are.' : 'Nothing was lifted in it yet.',
  go: ['Delete', ''],
  stay: ['Keep it', ''],
});

/** A way on: what it is, and small under it what it does. */
export function way(b: HTMLElement, words: [string, string]|null) {
  b.hidden = !words;
  if (words) b.replaceChildren(el('b', '', words[0]), ...(words[1] ? [el('small', '', words[1])] : []));
}

/** The sets as marks, those done filled in. The same marks as over the lift. */
export function drawMarks(host: HTMLElement, { steps, i, phase }: {steps?: Loose[], i?: number, phase?: string}) {
  host.replaceChildren(...markRows(setMarks(steps, i, phase)));
}

/** Which lift, which set, how many and how heavy: what "carry on" goes back to, with its picture. */
export function drawWhere(pic: HTMLElement, words: HTMLElement, step: Loose|null, kit) {
  const move = step && moveFor(step.ex);
  pic.hidden = !move;
  pic.innerHTML = move ? stillPic(move) : '';
  words.hidden = !step;
  if (!step) return;
  const load = el('span', 'st-load-mark');
  load.innerHTML = loadSvg(step, kit, null, { each: true });
  words.replaceChildren(
    el('span', 'st-where-set', `${step.kind === 'warmup' ? 'Warm-up' : 'Set'} ${step.set} of ${step.of}`),
    el('b', 'st-where-name', step.name.replace(/ \(.*/, '')),
    el('span', 'st-where-do', el('b', 'st-n', String(step.reps)), el('span', 'st-u', step.side ? 'reps each side' : 'reps'), load),
    el('span', 'st-off', targetText(step)),
  );
}

/**
 * By key a question over the page is all there is, wherever the place is just then: Tab goes round its own buttons (and the microphone, which stands beside a stopped workout) and Escape is its quiet way out.
 * */
function holds(e: KeyboardEvent) {
  const box = [$('sure'), $('still')].find((b) => !b.hidden);
  if (!box || document.activeElement?.closest('dialog[open]')) return;
  if (e.key === 'Enter' && e.repeat) return e.preventDefault(); // held down it would answer the question it has just asked
  if (e.key === 'Escape' && box === $('sure')) { e.preventDefault(); return $('sure-stay').click(); }
  if (e.key !== 'Tab') return;
  const ways = [...(box === $('still') ? [$('buddy-mic')] : []), ...box.querySelectorAll('button')].filter((b) => b.checkVisibility());
  e.preventDefault();
  const at = ways.findIndex((b) => b === document.activeElement);
  ways.at(at < 0 ? (e.shiftKey ? -1 : 0) : (at + (e.shiftKey ? -1 : 1)) % ways.length)?.focus();
}

export function wireStill(act: {carryOn: () => void, done: () => void, finish: () => void}) {
  document.addEventListener?.('keydown', holds);
  $('still-go').addEventListener('click', act.carryOn);
  $('still-done').addEventListener('click', act.done);
  $('still-finish').addEventListener('click', act.finish);
  $('sure-go').addEventListener('click', () => { const go = sure?.onGo; sureOff(); go?.(); });
  $('sure-out').addEventListener('click', () => { const out = sure?.onOut; sureOff(); out?.(); });
  $('sure-stay').addEventListener('click', () => { const stay = sure?.onStay; sureOff(); stay?.(); });
}

/** @param session or null: no workout on @param v session.view() @param o say: the words that carry it on, when the microphone hears */
export function drawStill(session: Loose|null, v: Loose|null = null, { kit, say = '' }: {kit?: Loose, say?: string} = {}) {
  const on = Boolean(v?.still);
  if (on && sure) sureOff();
  const w = on ? stillWords(v, say) : null;
  if (on && $('still-sub').textContent !== w.sub) $('still-sub').textContent = w.sub; // the microphone may come or go meanwhile
  if ($('still').hidden === !on && (!on || $('still-title').textContent === w.title)) return;
  $('still').hidden = !on;
  if (!on) return;
  $('still-title').textContent = w.title;
  drawMarks($('still-marks'), session);
  drawWhere($('still-pic'), $('still-where'), v.phase === 'rest' ? v.next : v.phase === 'set' ? v.step : null, kit);
  way($('still-go'), w.go);
  way($('still-done'), w.done);
  way($('still-finish'), w.end);
  $('still-go').focus({ preventScroll: true });
}

/** The question before something that can't be taken back: { onGo, about }, or null. */
let sure = null;
/** @param o about: the moment it was asked in; loses: something is thrown away, so its button is in the caution colour. Staying is the bright one either way: green never ends anything */
export function askSure(words: Asked, { onGo, onStay = null, onOut = null, session = null, about = '', loses = false, spoken = false }: {onGo: () => void, session?: Loose|null, about?: string, loses?: boolean; onStay?: any; onOut?: any; spoken?: boolean }) {
  sure = { onGo, onStay, onOut, about, spoken, from: document.activeElement };
  $('sure-title').textContent = words.title;
  $('sure-sub').textContent = words.sub;
  $('sure-marks').hidden = !session;
  if (session) drawMarks($('sure-marks'), session);
  way($('sure-go'), words.go);
  way($('sure-stay'), words.stay);
  way($('sure-out'), onOut ? words.out : null);
  $('sure').dataset.loses = String(loses);
  $('sure-go').className = '';
  $('sure-stay').className = 'st-primary';
  $('sure').hidden = false;
  $('sure-stay').focus?.({ preventScroll: true }); // a key pressed twice stays
}
export function sureOff() {
  const from = $('sure').contains?.(document.activeElement) ? sure?.from : null;
  sure = null;
  $('sure').hidden = true;
  from?.focus?.({ preventScroll: true }); // back to what asked, for whoever goes by key
}
/** What it was asked about, or null when it isn't up. */
export const sureAbout = () => sure?.about ?? null;
/** Was it asked out loud? Then it goes when the coach lets it go. */
export const sureSpoken = () => Boolean(sure?.spoken);
