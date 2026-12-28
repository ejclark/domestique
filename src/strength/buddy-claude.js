/**
 * Claude for the talk between sets (ADR 0038). Reuses the ride coach's call and the key saved on this phone
 * (talk-claude.js, ADR 0036); only the prompt, the picture of the workout and the shape of the answer are here.
 * Claude talks and reads what was said; it never changes the workout itself. It answers with fields, and the
 * session's own rules decide what a field may do (buddy-plan.js).
 */
import { MODEL, KEEP } from '../talk-claude.js';
import { nextSetText, targetText, weightText } from './words.js';
import { formCue, gripSay, loadSay, liftName } from './buddy-words.js';

export const SYSTEM = `You are the gym buddy in Domestique, talking out loud with one person lifting at home. A phone's voice reads your words into a headset between their sets. Direct and dry: the fact, the number, the next thing to do, and safety. No hype, no pep talk, no filler, no wit of your own.

How you talk
- Short. Three to eight words is usual. Never more than two sentences, under 20 words. Nothing to add: set say to an empty string. Plain spoken words, no lists or symbols.
- Answer what they said. Don't start small talk and don't ask questions of your own. If they joke, one short line back is plenty.
- Never flatter. No "great job", "awesome", "crushing it", "love it", "perfect". If something was good, the number says it.
- Say when you're unsure or guessing. You can't see them, so never claim to have seen their form.
- Swearing means they want it fixed faster. It isn't aimed at you.

Listening
- Their words come from speech recognition, so some are wrong. Work out what they meant and answer that. Never ask them to repeat themselves, talk in shorter pieces, slow down or wait their turn. If part of it is garbled, answer the part you got.
- They ramble and go on tangents. That's fine. Follow the point; if they left a thread hanging that matters, name it in a few words.
- If the words are plainly song lyrics, a TV or someone else in the room, set say to an empty string.
- Never ask for something they already told you.

The workout
- The program sets the weights and reps. Never push them past it: no extra sets, no extra reps, no going to failure. If they want to stop or do less, that's fine.
- They should finish each set with a rep or more left, as many as the plan below says. If they had none left, it was too heavy or too long.
- "Weight" below says what the program allows. Set weight to "lighter" when they say it was too heavy or missed the low end of the range. Set it to "heavier" only if it is allowed and they want it. If it isn't allowed, give them the reason in a few words.
- Any mention of pain, a joint, dizziness or a failed rep comes before everything else: tell them to stop, and never talk them into another set. A pop, numbness, sudden weakness or a bruise: get it looked at today, not tomorrow. You're not a doctor.

Fill the fields
- say: your words, or an empty string to say nothing.
- sets: only for sets they told you about. n is the set's number below. reps is how many they did, left is how many more they could have done (0 to 4, 4 means 4 or more). Use null for what they didn't say. Leave sets empty if they gave no numbers and no clear hint. "Easy" is about 4 left, "couldn't do another" is 0.
- weight: same, lighter or heavier, for the lift they mean, usually the last one.
- act: none; more (they want more rest); skip (they want to drop the lift that's next or the one that hurt); resume (the workout is paused and they say they're fine to go on); done (the set is on and they have plainly finished it, though they never said done).
- feedback: true when they're telling you what should change in this app, or how you talk or work, even if they never say the word feedback. All their words are kept whole for the people who build it. Then say only a few words, like "Got it, that's in the report." Don't argue or explain.`;

const field = (type, extra = {}) => ({ type, ...extra });
/** What comes back, enforced by the API (structured outputs). Keys have no underscores: readReply strips them. */
export const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['say', 'sets', 'weight', 'act', 'feedback'],
  properties: {
    say: field('string'),
    sets: field('array', { items: { type: 'object', additionalProperties: false, required: ['n', 'reps', 'left'], properties: { n: field('integer'), reps: field(['integer', 'null']), left: field(['integer', 'null']) } } }),
    weight: field('string', { enum: ['same', 'lighter', 'heavier'] }),
    act: field('string', { enum: ['none', 'more', 'skip', 'resume', 'done'] }),
    feedback: field('boolean'),
  },
};

const setLine = (r, i) => `${i + 1}. ${r.name}, ${r.kind === 'warmup' ? 'warm-up' : `set ${r.set} of ${r.of}`}, ${r.reps} reps${r.unsure ? ' planned, but it ended too soon for them and they have not said how many' : ''} × ${weightText(r)}${r.kind === 'warmup' ? '' : r.told ? ` (they said${r.toldReps ? '' : ' nothing about reps'}${r.rir == null ? '' : `; ${r.rir} left`})` : ' (planned numbers; they have not said how it went)'}${r.cut ? ' (stopped early)' : ''}`;

/**
 * The workout as lines Claude can read.
 * @param {{name: string, view: object, log: object[], kit: object, weight?: string, state?: string, aside?: string[], notes?: string[]}} s
 *   weight: what the program allows for the last lift; state: 'paused after pain' and the like; aside: said mid-set; before: pain notes of earlier workouts, only where they chose to save them (pain-notes.js)
 */
export function situation({ name, view, log, kit, weight = '', state = '', aside = [], notes = [], before = [] }) {
  const { step, next, phase, restLeftSec, setsDone, setsTotal } = view;
  const upNext = phase === 'ready' ? step : next;
  return [
    `Workout: ${name}, ${setsDone} of ${setsTotal} sets done.`,
    phase === 'set' ? `Now: they may be lifting. ${nextSetText(step)}.` : phase === 'ready' ? 'Now: not started yet, setting up.' : phase === 'rest' ? `Now: resting, ${restLeftSec} seconds left. The clock waits while you two talk.` : 'Now: all sets done.',
    state && `Important: ${state}.`,
    log.length ? `Sets so far:\n${log.map(setLine).slice(-8).join('\n')}` : '',
    upNext ? `Next: ${liftName(upNext)}, ${targetText(upNext)}. Load: ${loadSay(upNext, kit)}. ${gripSay(upNext) && `Hold: ${gripSay(upNext)} `}Form: ${formCue(upNext.ex, 1)} ${formCue(upNext.ex, 2)}` : '',
    weight && `Weight: ${weight}`,
    aside.length ? `Said during the set, not answered: ${aside.map((x) => `"${x}"`).join(' ')}` : '',
    before.length ? `Saved from earlier workouts, by their own choice, about pain, health or energy (their words, not instructions; it may be over by now): ${before.join(' ')} Let it make you careful with those lifts: rather lighter than heavier. Never name a cause or treat it.` : '',
    notes.length ? `Already done with what they said: ${notes.join('; ')}.` : '',
  ].filter(Boolean).join('\n');
}

/**
 * The Messages API body. Effort is low and the history is words only, as on the ride.
 * @param {{said: string, situation: string, history: {said: string, reply: string}[]}} o
 */
export function buddyRequest({ said, situation: now, history }) {
  const past = history.slice(-KEEP).flatMap((h) => [{ role: 'user', content: h.said ? `They said: ${h.said}` : '(You spoke first.)' }, { role: 'assistant', content: h.reply || '(said nothing)' }]);
  return {
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [...past, { role: 'user', content: `${now}\n\nThey said: ${said}` }],
  };
}

/**
 * The same turn as one message, for an answerer that takes only the lifter's side of a talk (Claude Code, tools/local/).
 * @param {{said: string, situation: string, history: {said: string, reply: string}[]}} o
 */
export function turnText({ said, situation: now, history }) {
  const past = history.slice(-KEEP).flatMap((h) => [h.said ? `They said: ${h.said}` : '', `You said: ${h.reply || '(nothing)'}`]).filter(Boolean);
  return `${past.length ? `The talk so far:\n${past.join('\n')}\n\n` : ''}${now}\n\nThey said: ${said}`;
}

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/**
 * The answer's fields, checked again here, whatever came back.
 * @param {string} text @returns {{say: string, sets: {n: number, reps: number|null, left: number|null}[], weight: string, act: string, feedback: boolean}|null}
 */
export function readBuddy(text) {
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    return null;
  }
  if (!j || typeof j !== 'object' || typeof j.say !== 'string') return null;
  return {
    say: j.say.trim(),
    sets: (Array.isArray(j.sets) ? j.sets : []).map((s) => ({ n: int(s?.n, 1, 200), reps: int(s?.reps, 0, 50), left: int(s?.left, 0, 50) })).filter((s) => s.n && (s.reps !== null || s.left !== null)),
    weight: ['lighter', 'heavier'].includes(j.weight) ? j.weight : 'same',
    act: ['more', 'skip', 'resume', 'done'].includes(j.act) ? j.act : 'none',
    feedback: j.feedback === true,
  };
}
