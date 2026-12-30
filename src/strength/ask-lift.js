/**
 * A technique question asked in a rest ("does the back knee touch the floor?"), answered from the notes this app already holds: each lift's technique sheet and its "What if I do it
 * differently?" answers (technique-sheets/), all of them sourced there. No key, no network and no cost, and nothing is made up: with no note that fits, it answers null and says so.
 *
 *   notesOf(ex)              load one lift's two files, once; ask again when it is there
 *   answerIn(notes, text)    { say, from, score } or null. from: where in the notes it stands
 *   new Asker()              .prepare(ids) before the workout, .answer(text, [lift that is coming, lift just done])
 */
import { normal } from '../talk.js';

/** What a question can be about, in the words people use and the words the notes use. weight: how much it narrows a question down. */
const ABOUT = {
  feet: [1, /\b(foot|feet|stances?|steps?|stand(ing)?|strides?|heels? apart)\b/], width: [1, /\b(wide|wider|width|widths|apart|narrow|narrower|far|long|longer|short|shorter|distance|length|big|as long as|far out|straight out|halfway between|out to the sides?|close to|tuck(ed)?|flare[ds]?)\b/],
  knee: [1, /\b(knees?)\b/], floor: [1, /\b(floor|ground|touch(es|ing)?)\b/], deep: [1, /\b(deep|deeper|depth|low|lower|how far down|all the way down|bottom|halfway|half way|parallel|level|high|higher|height|stop)\b/],
  elbow: [1, /\b(elbows?|upper arms?)\b/], path: [1, /\b(arc|path|paths|straight up|straight (up and )?down|up and down|motions?|movement|trajectory|direction|slant(ed)?|half circle|in a line|toward the (back pocket|feet|head)|curve[ds]?|rowing)\b/],
  back: [1, /\b(back flat|flat back|(my|your) back(?! (knee|foot|leg|heel|toes))|lower back|spine|back rounds?|round(ed|ing)?|arch(ed|ing)?)\b/], lean: [1, /\b(lean(s|ing)?|upright|chest|torso|body|tilt(ed)?|bent over|tall)\b/], swing: [1, /\b(swing(ing)?|momentum|cheat(ing)?|jerk(ing)?|heave|bounce)\b/],
  pace: [1, /\b(fast|faster|slow|slower|slowly|speed|seconds|tempo|quick(ly)?|how long)\b/], grip: [1, /\b(grip|palms?|hold(ing)?|hands?|knuckles)\b/], wrist: [1, /\b(wrists?)\b/], head: [1, /\b(head|neck|look(ing)?|eyes|chin)\b/],
  heel: [1, /\b(heels?)\b/], toes: [1, /\b(toes?)\b/], shoulder: [1, /\b(shoulders?|shoulder blades?|shrug)\b/], breath: [1, /\b(breath(e|ing)?|exhale|inhale)\b/], bench: [1, /\b(bench|pad|incline|degrees)\b/], one: [1, /\b(one (arm|leg|side)|at a time|weaker|other (arm|leg|side))\b/],
  weightOn: [1, /\b(front (foot|leg)|back (foot|leg)|balance|wobbl(e|ing|y)|tightrope|(weight|most of the weight) (on|drifts?|stays?)|takes? the weight|kickstand)\b/], hips: [0.8, /\b(hips?|butt)\b/], top: [0.5, /\b(top|finish|end)\b/], lock: [1, /\b(lock(ed|ing)?( (it|them|out|my))*|straight arms?|arms straight)\b/],
  where: [1, /\b(ends? up|(pull|bring|lower|press|row|curl) (it |them |the (weight|dumbbell)s? )?(up |down )?to|(goes|come|comes|go) to my|beside the)\b/], forearm: [1, /\bforearms?\b/], front: [0.4, /\bfront\b/], rear: [0.4, /\b(back|rear) (knee|foot|leg|heel)\b/],
};
/** It is a question at all, and one that a note could answer. */
const ASKS = /^((so|and|ok|okay|coach|hey|um|uh|wait|but|well|also|quick question|question|now) )*(what|whats|why|how|hows|where|wheres|which|should|shall|can|could|do|does|is|are|am|will|would|am i supposed|when)\b|\bright$|\b(or not|or should i|supposed to|is (that|this|it) (ok|okay|bad|normal|fine|right|wrong))\b/;
/** Told, not asked, though it has "or not" or "if" in it: "it depends on whether you begin on time or not" got a lesson on the bench press (Dec 30). About the coach, the clock or the app is no question on a lift either. */
const REMARK = /^((so|and|ok|okay|but|well|also|because|cuz|like|yeah|no) )*(it|that|this|theres|there|its|thats|youre|you|i|im|ive|the|they|he|she|we|my)\b(?!.*\b(right|ok|okay|correct|normal|bad)$).*\b(you|your|youre|clock|timer|count(down|ing|er)?|app|screen|video|picture|start(ed|ing)?|reset|restart(ed|ing)?|cadence)\b/;
/** "What if", "is it bad", "why": about doing it another way; the rest want to know the right way. */
const OTHERWISE = /\b(what if|is it (bad|ok|okay|fine|wrong|better)|does it matter|why|what happens|can i|could i|too)\b/;
const HOW_FAR = /\bhow (far|wide|high|low|deep|close|long|much)\b/;
const MUSCLE = /\b(feel (it|this|that)|feeling (it|this)|what (does|do) (it|this|that) (work|hit|train)|(what|which) muscles?|supposed to (feel|work))\b/;
const NAMES = { quads: 'the front of your thighs', glutes: 'your glutes', adductors: 'your inner thighs', hamstrings: 'the back of your thighs', 'lower-back': 'your lower back', core: 'your stomach', calves: 'your calves', forearms: 'your forearms', back: 'the side of your back', chest: 'your chest', triceps: 'the back of your upper arms', biceps: 'the front of your upper arms', shoulders: 'your shoulders', 'side-delts': 'the side of your shoulders', 'rear-delts': 'the back of your shoulders', 'front-delts': 'the front of your shoulders', traps: 'the top of your back', 'upper-back': 'between your shoulder blades' };

const about = (t) => Object.keys(ABOUT).filter((k) => ABOUT[k][1].test(t)), weigh = (list) => list.reduce((a, k) => a + ABOUT[k][0], 0);
/** The sentences of a stretch of the rep, each on its own. */
const sentences = (text) => text.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [text];
/** The words of a line that say something, without their endings. */
const SMALL = new Set('the and but for with that this what when where which should could would does are was you your how far too much keep have get way right sure from into over just only like okay down straight out little bad supposed'.split(' '));
const words = (t) => [...new Set(t.split(' ').filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => w.replace(/(ing|es|s)$/, '')))];
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

/** Letters of an answer that a rest has room for on the screen; the voice says all of it. */
export const ROOM = 125;
/** The part that answers, whole sentences only: the one that fitted best, or as many from the front as there is room for. */
function short(say, key) { if (say.length <= ROOM) return say; if (key) return key; let s = ''; for (const x of sentences(say)) { if (s && s.length + x.length > ROOM) break; s = `${s} ${x}`.trim(); } return s; }

/** Where in the rep a question sits, when the notes say the same thing twice: the way it is done before how to get in and out. */
const STRETCH = { bottom: 0.12, up: 0.16, top: 0.1, lowering: 0.02, start: 0.08, in: 0.06, end: 0.02, out: -0.3 };
/** How much of the question a note has to be about. */
const ENOUGH = 0.7;

/** @param {{phases: object, ask: object[], map?: object}} notes @param {string} text @returns {{say: string, from: string, score: number}|null} */
export function answerIn(notes, text) {
  const t = normal(text); if (!notes || !ASKS.test(t)) return null;
  if (MUSCLE.test(t) && notes.map?.main?.length) { const say = `Mostly in ${list(notes.map.main.map((m) => NAMES[m] ?? m))}.${notes.map.helpers?.length ? ` ${list(notes.map.helpers.slice(0, 2).map((m) => NAMES[m] ?? m)).replace(/^./, (c) => c.toUpperCase())} ${notes.map.helpers.length > 1 || /s$/.test(NAMES[notes.map.helpers[0]] ?? '') ? 'help' : 'helps'}.` : ''}`; return { say, short: say, from: 'map', score: 1 }; }
  const found = about(t), mine = found.includes('where') ? found.filter((k) => !['lean', 'hips', 'shoulder', 'top'].includes(k)) : found, whole = weigh(mine); // "to my chest" is a place there, not the way he leans
  if (whole < 0.9) return null;
  const own = words(t), near = (note) => { const its = new Set(words(normal(note))); return own.length ? (0.3 * own.filter((w) => its.has(w)).length) / own.length : 0; };
  const other = OTHERWISE.test(t), fits = (note) => { const its = about(normal(note)), hit = weigh(mine.filter((k) => its.includes(k))) / whole; return hit - 0.03 * its.filter((k) => !mine.includes(k)).length; };
  let best = null; const take = (score, say, from, key = '') => { if (!best || score > best.score) best = { say, from, score, short: short(say, key) }; };
  for (const a of notes.ask ?? []) { const f = fits(a.ask); if (f >= ENOUGH) take(f + near(a.ask) + (other ? 0.3 : 0.1), a.answer, a.ask); }
  for (const [name, stretch] of Object.entries(notes.phases ?? {})) {
    const all = sentences(stretch), at = all.map((s) => fits(s) - (/^(The )?same\b/i.test(s) ? 0.3 : 0)), top = Math.max(...at); if (top < ENOUGH) continue; const i = at.indexOf(top);
    const with_ = [i - 1, i + 1].filter((j) => at[j] >= ENOUGH || (j === i - 1 && /^(The dumbbells?|It|They|Straight)\b/.test(all[i]))); // the sentence it leans on, or one just as much about it
    const key = [i, ...with_].reduce((a, b) => (at[b] + near(all[b]) > at[a] + near(all[a]) ? b : a));
    take(top + near(all[i]) + STRETCH[name] + (other ? 0 : HOW_FAR.test(t) ? 0.4 : 0.15), [i, ...with_].sort((a, b) => a - b).slice(0, 2).map((j) => all[j]).join(' '), name, all[key]);
  }
  return best;
}

const loaded = new Map();
/** One lift's notes: its sheet, its own answers, and those of the lift it takes after. A lift with none is null. */
export function notesOf(ex) {
  if (!loaded.has(ex)) {
    loaded.set(ex, Promise.all([import(`./technique-sheets/${ex}.js`), import(`./technique-sheets/ask/${ex}.js`)]).then(async ([{ default: s }, { default: a }]) => {
      const more = a.from ? (await notesOf(a.from))?.ask ?? [] : []; return { ex, phases: s.phases, ask: [...a.ask, ...more], map: a.map };
    }).catch(() => null));
  }
  return loaded.get(ex);
}

export class Asker {
  notes = new Map();
  shorts = new Map();
  /** An answer of ours as the screen has room for it; any other line as it is. */
  short(text) { return this.shorts.get(text) ?? text; }
  /** @param {string[]} ids today's lifts */
  prepare(ids) { return Promise.all([...new Set(ids)].filter((id) => !this.notes.has(id)).map(async (id) => this.notes.set(id, await notesOf(id)))); }
  /** @param {string} text @param {string[]} lifts the one it is likeliest about first @returns {{say: string, from: string, score: number, ex: string}|null} */
  answer(text, lifts) {
    let best = null; for (const ex of new Set(lifts)) { const a = answerIn(this.notes.get(ex), text); if (a && (!best || a.score > best.score + 0.1)) best = { ...a, ex }; }
    if (best) this.shorts.set(best.say, best.short);
    return best;
  }
  /** Is it a question about how a lift is done, whether or not there is an answer? */
  asks(text) { const t = normal(text); return !REMARK.test(t) && ASKS.test(t) && (weigh(about(t)) >= 0.9 || MUSCLE.test(t)); }
}
