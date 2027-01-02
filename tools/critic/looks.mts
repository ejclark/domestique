/**
 * What the two critics are asked (ADR 0083). Tuned on one real evening, Dec 24, with a third of its finds kept hidden:
 * docs/critics.md has the scores. Change one thing at a time, and score it before it goes in.
 *
 *   looks   one reader lives the whole walk in time order and judges it seven ways, one after the other
 *   glance  one reader gets single pictures, shuffled, with nothing told: what can't be told in two seconds?
 */
import { RIDE_LOOKS, SETTLED, bonesPrompt as bones, talkPrompt as talk } from './ride-looks.mts';

export const ABOUT = {
  lift: 'The app runs a weight-lifting workout at home. It is opened on a laptop and shown on a TV in the home gym by casting the browser tab. A coach in the app talks and listens. The person uses it for the first time, on an easy full-body day, standing about 3 metres from the TV. Where the coach really would think for itself, this walk has a stand-in: "Here I answer you in my own words." Judge when it comes and what the screen does with it, never those words.',
  ride: 'The app coaches an indoor bike ride. The phone sits on the handlebar; the rider wears a heart rate strap and has power pedals, on a hard workout. A coach in the app talks and listens. It is one of this person\'s first rides with it.',
};

const WORDS = { 7: 'seven' };
/** The page's about, with what is settled when it is about to ship. */
const aboutOf = (as, ship) => (ship && as === 'ride' ? `${ABOUT.ride}\n\n${SETTLED}` : ABOUT[as]);

/** The seven ways, each with its own question. Asked one by one of one reader: as good as a reader each, at a fifth of the cost. */
export const LOOKS = [
  ['DO', 'You are the person doing this, with no help but what the files show. At every moment that asks something of you, settle exactly what you do next: what you fetch, where you stand or lie, what each hand does, when you begin, what you count, when you stop, what you say or press, and whether this is the same thing as before or something new. Was each TOLD (seen or heard, in time, in words a newcomer takes the right way) or GUESSED? Findings: the guesses.'],
  ['EACH', 'Go through every button and every spoken or shown line, one by one. Take the first thing a new person would think it means or does, and any second thing it could mean; whether two of them could be mixed up; whether it had to be there at all; whether it could be shorter, or a picture or a sign. Findings: the ones that fail.'],
  ['ROOM', "Read the sizes file. For every picture, rank the parts by what matters to the person at that moment, then by the room they take. Findings: where the two don't agree (too big as well as too small, letters included), parts that needn't be on that screen, and anything cut off, crowded, stray, empty or far from what it belongs to."],
  ['TIME', 'What comes too early or too late, goes too fast, is gone before it can be used, goes on when it should have stopped, talks over something, or may not be heard at all? Findings: those.'],
  ['AROUND', "Look at what the app doesn't know: the real room, the equipment, other programs, sound, connections, sign-ins, hands and distance. At each step, from setting up to the end: how does the person know that it worked, and what goes wrong while the app looks fine? Findings: the silent failures and the missing words."],
  ['LEARN', "The person must learn from this how to do the exercise and how to work the app. Where is each taught, in what form (words, stills, movement, voice), how much of it, and does it come when it's needed? Could someone who saw it once do it without looking back? What does it still teach on the tenth time? Findings: where teaching is missing, too much, in the wrong form or at the wrong time."],
  ['BEST', "Picture the best trainer you can beside this person, and the best game you know on the same screen. Moment by moment, what would they show, say or do that this app doesn't, that the person would clearly miss? Findings: those gaps."],
];

/** Which ways each page is judged: the ride has its own since Dec 25 (ride-looks.mts). */
export const LOOKS_OF = { lift: LOOKS, ride: RIDE_LOOKS };

/** What one glance has to answer. */
export const GLANCE = {
  lift: { place: 'a screen in a home gym', ask: '1. What am I doing: which exercise? 2. What do I pick up, and how heavy? 3. How do I hold it, and how do I stand, sit or lie? 4. How many, and how far along am I? 5. Should I be moving right now, waiting, or setting up? 6. Is this the same exercise as the one just before, or a new one? 7. What comes next, and when? 8. What do I say or press, and what would each button do?' },
  ride: { place: 'a phone on the handlebar of an indoor bike', ask: '1. What am I doing right now? 2. How hard should I go, and how hard am I going? 3. How do I get from one to the other? 4. How long, and how far along am I? 5. Should I be moving right now, waiting, or setting up? 6. Is this the same effort as the one just before, or a new one? 7. What comes next, and when? 8. What do I say or press, and what would each button do?' },
};

const BLIND = "Read only the files named here, nothing else in this folder or on this machine. If you happen to know anything about this app's owner, the project or past complaints, leave it out: judge only what these files show.";
const CODE = "In the bottom left corner of every picture stands a code of four letters. It is ours, not the app's: never write a finding about it.";
const weigh = '"hurts": one of "stops" (a person would stop, do the wrong thing, get hurt or lose something), "slows" (they hesitate, ask or repeat themselves) or "small". "stops" is rare: at most five, and only what you would stop a release for';
const answer = (out, extra) => `Write a JSON object and nothing else:
{"codes": {"<picture>": "<its code>", ...for every picture you opened}, "findings": [{"moment": "${extra}", "what": "<what is wrong or missing, one plain sentence>", "costs": "<what it costs the person, a few words>", ${weigh}, "seen": "<the exact words or the drawing that show it>"}]}
Worst first, each finding one thing, and only what you are sure of: finding little is a good result.
Put it in the file ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done`;

export const looksPrompt = ({ as, dir, pictures, out, looks = LOOKS_OF[as], ship = false }: {as: 'lift'|'ride', dir: string, pictures: string[], out: string; looks?: any; ship?: boolean }) => `${BLIND}

${aboutOf(as, ship)}

Read ${dir}/walk.txt from top to bottom, in order: it is what happens, minute by minute: every line said out loud (IT SAYS, I SAY), every change on the screen, and pictures. Whenever it names a picture, open it from ${dir}/ before you read on: ${pictures.join(', ')}. ${CODE}

Read ${dir}/sizes.txt too: how much of the screen each part takes in each picture.

Then judge it ${WORDS[looks.length] ?? looks.length} ways, one after the other, never two at once. Take each as if a different person did it, and go through the whole walk again for each:
${looks.map(([k, v], i) => `${i + 1}. ${k}. ${v}`).join('\n')}

Up to 10 findings for each way, and a finding may stand only once. Put the way's name first in "moment".

${answer(out, "<WAY, then when, or which picture>")}
`;

/** @param o pictures: shuffled and renamed, so nothing gives the order away */
export const glancePrompt = ({ as, dir, pictures, out }: {as: 'lift'|'ride', dir: string, pictures: string[], out: string}) => `${BLIND.replace('files named', 'pictures named').replace('these files show', 'these pictures show')}

These are pictures of ${GLANCE[as].place}, in no order. You are there, about to do or in the middle of doing something, and you look up at the screen for two seconds. You have never seen it before and nobody told you anything. You take words at their plainest. ${CODE}

Pictures, in ${dir}/: ${pictures.join(', ')}. Open them one at a time. For each, before you open the next, answer from the picture alone, and name the exact words or drawing that told you:
${GLANCE[as].ask}
An answer you had to work out, that took more than a glance, that two marks on the screen answer differently, or that someone could take the wrong way, is a finding. So is "can't tell", when it matters at that moment.

Up to 25 findings; one that holds for several pictures stands once, with all their names in "moment".

${answer(out, '<which pictures, by name>')}
`;

/** The points an earlier reader would have stopped at, each to be settled by who reads the same material again. */
const askBefore = (before: Loose[]) => (before.length ? `An earlier reader of the version before said a person would stop at these points:
${before.map((s) => `${s.n}. ${s.moment}: ${s.what}`).join('\n')}
For each, say in "before" whether it is "gone" or "still" there in what you just read, and don't list it under "findings" again.
` : '');
const beforeKey = (before) => (before.length ? `"before": {"${before[0].n}": "gone" or "still", ...}, ` : '');

/**
 * After a change: what did it take away, is what stopped a person gone, and did anything new come? The first try left out the
 * comparison: the reader saw that the reps and the weight had gone from the screen, and called it "slows" among 32 others (Dec 24).
 * */
export const recheckPrompt = ({ before, alike = 0, redrawn = [], ...o }: {as: 'lift'|'ride', dir: string, pictures: string[], out: string, before: {n: number, moment: string, what: string}[]; ship?: boolean; alike?: number; redrawn?: string[]}) => {
  const asked = askBefore(before);
  const text = looksPrompt(o);
  return (alike ? text.replace('Whenever it names a picture, open it', `The walk names ${alike} more pictures that show exactly what they showed in the version before: leave those closed, unless a point you are settling can't be settled without one. Whenever it names one of these, open it`) : text)
    .replace('Then judge it', `This is a changed version. Read ${o.dir}/changed.txt: what a person met in the version before and no longer meets, and what is new. Go through it line by line, open the pictures it bears on, and settle for each whether the person is now worse off: something they need is gone, or smaller, later, harder to hear or see, or said two ways. Every one that is worse goes in "worse", even if they could manage. Only what the change did, and an empty list is a good result: a line that merely moved, or was said another way as well, is not worse. What stands there, or among an earlier reader's points, doesn't stand in "findings" again.${redrawn.length ? ` The change also drew ${redrawn.join(', ')} differently, and no line may say how: a color, a size, a place. You can't see how they were. So go over each part of these, and what is wrong there goes in "worse", not in "findings", unless the walk shows the same thing in a picture that didn't change.` : ''}
${asked}
Then judge it`)
    .replace('"findings": [{', `${beforeKey(before)}"worse": [{"moment": "...", "what": "...", "costs": "...", "seen": "<the line in changed.txt, or the picture>"}], "findings": [{`);
};

/** The coach's words by themselves, over several rides (ride-looks.mts). */
export const talkPrompt = ({ dir, out, ship = false, before = [] }: {dir: string, out: string; ship?: boolean; before?: any }) => talk({ dir, out, blind: BLIND, about: aboutOf('ride', ship), weigh })
  .replace('Write a JSON object', () => `${askBefore(before)}Write a JSON object`).replace('"findings": [{', `${beforeKey(before)}"findings": [{`);

/** What stands where and when, and nothing else (ride-looks.mts). */
export const bonesPrompt = (o: {dir: string, pictures: string[], out: string; ship?: boolean}) => bones({ ...o, blind: BLIND, about: aboutOf('ride', o.ship), code: CODE, weigh });
