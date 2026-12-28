/**
 * The workout stops, and one screen says where it stands and what each way on does: "Paused" when they said "pause", or nobody has finished the set
 * or come back from the rest in a good while (session.js, still), "End here?" before a workout ends for good, and a workout the
 * page closed on (open-lift.js, drawn by main.js with the same parts). Three screens, one look, one word for each way: Carry on, End workout.
 * The same two by voice: buddy-commands.js.
 */
import { cardSvg, repBox } from './card.js';
import { moveFor } from './technique.js';
import { loadSvg } from './load-ui.js';
import { setMarks } from './live-ui.js';
import { targetText } from './words.js';
import { didDay } from './program.js';

const $ = (id) => document.getElementById(id);
const el = (tag, className, ...kids) => {
  const n = Object.assign(document.createElement(tag), { className });
  n.append(...kids);
  return n;
};

const sets = (n) => `${n} set${n === 1 ? '' : 's'}`;
/** What ending does with the sets so far, on the button that does it. */
export const keptWord = (n) => (n ? `${n === 1 ? 'Your set is' : `Your ${n} sets are`} kept` : 'No sets to keep yet');

/** What stands on Paused. @param {{setsDone: number, setsTotal: number, phase: string, step: object, next: object|null}} v session.view() @param {string} [say] what the microphone waits for, when it hears */
export function stillWords(v, say = '', note = null, hurt = null) {
  if (hurt) return { title: hurt === 'stuck' ? 'Stuck?' : hurt === 'unwell' ? 'Unwell?' : 'Hurt?', sub: hurt === 'unwell' ? 'Chest pain, or can\u2019t breathe? Call 911 now.' : hurt === 'stuck' ? 'The count waits for you.' : 'The count stopped. Say nothing, and it goes on in a few seconds.', go: ['No, carry on', say ? 'Or say \u201ccarry on\u201d' : ''], done: [v.phase === 'set' ? 'Yes, stop the set' : 'Yes, stop', say ? 'Or say \u201cyes\u201d' : ''], end: null };
  if (note !== null) return { title: 'Note', sub: note ? `“${note}”` : 'What’s on your mind? The clock has stopped.', go: ['Note done', 'It is kept, and the workout goes on'], done: null, end: null }; // their words as they come in: that is how they see they are heard (note.js)
  const set = v.phase === 'set';
  return {
    title: 'Paused',
    sub: say ? `The clock stopped. Say “${say}”.` : v.asked ? 'The clock stopped.' : 'Nothing moved, so the clock stopped.',
    go: ['Carry on', set && !v.asked ? 'This set again' : ''],
    done: set ? ['I did this set', `All ${v.step.reps} reps${v.step.side ? ' each side' : ''}`] : null,
    end: ['End workout', keptWord(v.setsDone)],
  };
}

/** What ending does with the sets not done: skipped, unless too few were done for the plan to call the day done (program.js didDay). @param {string} day the plan's workout, '' when it is none */
function restWord({ setsDone, setsTotal }, day, keeps) {
  const rest = setsTotal - setsDone;
  if (!rest) return '';
  if (keeps && setsDone) return ` The rest stays open ${keeps}.`;
  if (day && !didDay({ setsDone, setsPlanned: setsTotal })) return ` Under half, so ${day} is still to do.`;
  return rest === 1 ? ' The other one is skipped.' : ` The other ${rest} are skipped.`;
}

/** What they said about the app itself. @param {number} n */
export const notesWord = (n) => (n === 1 ? '1 note' : `${n} notes`);

/** Before it ends for good. @param {{setsDone: number, setsTotal: number}} v @param {string} [day] @param {string} [say] how to answer out loud @param {number|null} [notes] what they told the coach to pass on, in the report that can be copied after it (buddy-report.js); null: there is none @param {string} [keeps] how long what is left stays open (visits.js) */
export const endWords = (v, day = '', say = '', notes = null, keeps = '') => ({
  title: 'End here?',
  sub: `${v.setsDone} of ${sets(v.setsTotal)} done.${restWord(v, day, keeps)}${say ? ` ${say}` : ''}`,
  go: ['End workout', notes === null || !v.setsDone ? keptWord(v.setsDone) : `${keptWord(v.setsDone)}. Next, copy your report${notes ? ` with ${notesWord(notes)} in it` : ''}`],
  stay: ['Keep going', ''],
  out: ['Step out', 'It waits for you on today’s page'],
});

/** Before the sets of an open workout are thrown away. @param {number} n */
export const dropWords = (n) => ({
  title: n ? `Delete ${sets(n)}?` : 'Delete it?',
  sub: n ? 'You can\u2019t get them back. Next time\u2019s weights stay as they are.' : 'Nothing was lifted in it yet.',
  go: ['Delete', ''],
  stay: ['Keep it', ''],
});

/** A way on: what it is, and small under it what it does. @param {HTMLElement} b @param {[string, string]|null} words */
export function way(b, words) {
  b.hidden = !words;
  if (words) b.replaceChildren(el('b', '', words[0]), ...(words[1] ? [el('small', '', words[1])] : []));
}

/** The sets as marks, those done filled in. The same marks as over the lift. */
export function drawMarks(host, { steps, i, phase }) {
  host.replaceChildren(...setMarks(steps, i, phase).map((g) => el('span', 'st-marks', ...g.map((m) => {
    const mark = el('i', 'st-mark');
    mark.dataset.at = m;
    return mark;
  }))));
}

/** Which lift, which set, how many and how heavy: what "carry on" goes back to, with its picture. @param {HTMLElement} pic @param {HTMLElement} words @param {object|null} step */
export function drawWhere(pic, words, step, kit) {
  const move = step && moveFor(step.ex);
  pic.hidden = !move;
  pic.innerHTML = move ? cardSvg(move, 0.5, { mode: 'demo', clean: true, box: repBox(move) }) : '';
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

/** @param {{carryOn: () => void, done: () => void, finish: () => void}} act */
export function wireStill(act) {
  $('still-go').addEventListener('click', act.carryOn);
  $('still-done').addEventListener('click', act.done);
  $('still-finish').addEventListener('click', act.finish);
  $('sure-go').addEventListener('click', () => { const go = sure?.onGo; sureOff(); go?.(); });
  $('sure-out').addEventListener('click', () => { const out = sure?.onOut; sureOff(); out?.(); });
  $('sure-stay').addEventListener('click', () => { const stay = sure?.onStay; sureOff(); stay?.(); });
}

/** @param {object|null} session or null: no workout on @param {object|null} v session.view() @param {{kit: object, say: string}} [o] say: the words that carry it on, when the microphone hears */
export function drawStill(session, v = null, { kit, say = '', note = null, hurt = null } = {}) {
  const on = Boolean(v?.still) || note !== null;
  if (on && sure) sureOff();
  const w = on ? stillWords(v, say, note, hurt) : null;
  if (on && $('still-sub').textContent !== w.sub) $('still-sub').textContent = w.sub; // the microphone may come or go meanwhile
  if ($('still').hidden === !on && (!on || $('still-title').textContent === w.title)) return;
  $('still').hidden = !on;
  if (!on) return;
  $('still').dataset.note = String(note !== null);
  $('still').dataset.hurt = String(Boolean(hurt)); // both answers as big as each other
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
/** @param {ReturnType<typeof endWords>} words @param {{onGo: () => void, session?: object|null, about?: string, loses?: boolean}} o about: the moment it was asked in; loses: something is thrown away, so its button is in the caution colour. Staying is the bright one either way: green never ends anything */
export function askSure(words, { onGo, onStay = null, onOut = null, session = null, about = '', loses = false, spoken = false }) {
  sure = { onGo, onStay, onOut, about, spoken };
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
  sure = null;
  $('sure').hidden = true;
}
/** What it was asked about, or null when it isn't up. */
export const sureAbout = () => sure?.about ?? null;
/** Was it asked out loud? Then it goes when the coach lets it go. */
export const sureSpoken = () => Boolean(sure?.spoken);
