/**
 * What the ride's critics are asked (ADR 0094), beside looks.mjs: the same way of asking, with a rider's questions. Structure
 * comes first and the small things last, on purpose: a long list of small things hides the big one.
 *
 *   looks   one reader lives the whole ride in time order and judges it one way after the other
 *   talk    one reader hears every line the coach says, on this ride and on rides that go badly, and asks of each: needed, now?
 */

/** One by one, of one reader. The order is the ranking: what belongs where, before how it looks. */
export const RIDE_LOOKS = [
  ['BELONGS', "Leave wording and looks alone for now. Go through every screen, part by part, and settle for each part: which question of the person's does it answer, do they have that question at this very moment, and is this the place where they would look for the answer? Findings: what belongs to another moment (setting up once, after a ride, trying something out, building the app) and takes room now; what stands among things it has nothing to do with; two things used together that stand apart; two ways in that do the same; a fact about a choice that isn't beside the choice; steps asked of the person every time that the app could do or remember; something offered that can't work now, or left over from before; no way back."],
  ['GLANCE', "You are out of breath, sweat in your eyes, the phone at arm's length, and you look for one second. At every riding moment: am I right, and if not which way and how far, how long still, what comes next? Say for each where the eye has to go and what it has to read or work out. Findings: an answer that is missing, that takes a second look or some thinking, that isn't told on a scale that gives it meaning, or that two marks answer differently."],
  ['TELLS', 'Go through every button, name, mark and shown line, one by one. Take the first thing a new person would think it is or does, and any second thing. Findings: names and signs that do not say what happens, two that could be mixed up, a state that looks like a button or a button that looks like a state, sentences where a word or a sign would do.'],
  ['HEARD', 'After each thing the person says, taps or does, and each time something breaks: what do they see or hear, how soon, and is it enough to know that it was heard, is being worked on, is done? Can they tell at any moment whether they are riding or paused, whether the coach listens, whether its voice is on, whether the ride is safe? Findings: the silences, and signs too small, too short or too late to be noticed in an effort.'],
  ['MOVES', 'Now compare each picture with the one before it. What changed its place or size, came or went, though the ride gave no reason for it? What should have changed and looks the same? Findings: those. A thing the thumb or the eye goes to without looking has to stay where it is.'],
  ['ROOM', "Read the sizes file. For every picture, rank the parts by what matters to the person at that moment, then by the room they take. Findings: where the two don't agree, too big as well as too small; what is cut off, crowded, off centre, far from what it belongs to; two gauges of one kind drawn in different ways."],
  ['BEST', 'Picture the best bike computer and the best coach you know at the same moment. Findings: what they would show or do here that this app does not and that the person would clearly miss; and what this app shows or says that they never would.'],
];

/**
 * What the owner has already decided. The critics hear it when they judge the page that is about to ship, so nobody spends a
 * finding on it, and a breach of it counts. Left out when the critics themselves are being scored (docs/critics.md).
 */
export const SETTLED = `Decided already, so no findings against it, and a breach of any of it is a finding: on target the coach is quiet. What comes next is always in view. Heart rate and power lead; cadence and speed come after. The dial and the flat strips both stay, as views to choose from. The coach's words are never written out during a ride. Pause keeps its place. What is set once before a ride has no place on the ride screen. A control sits on the thing it changes. Whatever can be said can also be tapped. No ride is ever lost.`;

const TALK_RULE = 'The bar for a coach on a bike: a line is either a fact the rider needs in this second, or something to do now. Short, plain, and then quiet. A rider who is doing it right hears nothing: silence says "good". A rider who asked something gets the answer, first word first. Nothing is said to sound friendly, to explain the theory, or to fill a silence.';

/**
 * @param {{dir: string, out: string, blind: string, about: string, weigh: string}} o blind, about, weigh: the parts every critic's prompt shares (looks.mjs)
 */
export const talkPrompt = ({ dir, out, blind, about, weigh }) => `${blind}

${about}

You judge only what the coach SAYS. ${TALK_RULE}

Read ${dir}/talk.txt. It holds several rides. Before each line stands when it came, what the rider was doing in that second and what had been asked of them, and how long the coach had been quiet. The rider can't see your list and can't scroll back: they hear each line once, over a fan, breathing hard.

Go through it line by line, in order, and settle for each line: 1. Did the rider need this now? What would they have done differently without it? 2. Was it true, and did it fit what they were doing in that second and what the coach had said before? 3. Too early, too late, too soon after another line? 4. How few words would do it? 5. Would they take it the right way at first hearing? Then go through each ride once more for what is missing: the moment where a good coach would have spoken and this one was silent, and the thing the rider asked or did that got no answer.

Write a JSON object and nothing else:
{"codes": {"talk.txt": "<the four letters at the very end of the file>"}, "lines": [{"line": "<the line as said; one entry for all lines of the same shape>", "times": <how many of them>, "verdict": "needed" | "shorten" | "cut" | "wrong" | "move", "better": "<the line as you would have it said, or empty>", "why": "<a few words>"}, ...every different line], "findings": [{"moment": "TALK, <which ride and when>", "what": "<what is wrong or missing, one plain sentence>", "costs": "<what it costs the rider, a few words>", ${weigh}, "seen": "<the exact words, or 'silence'>"}]}
Worst first, each finding one thing, at most 25, and only what you are sure of: finding little is a good result.
Put it in the file ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;

/** When a person needs a thing: the only answers the structure reader may give. */
const WHEN = ['once ever', 'now and then', 'before every ride', 'every glance while riding', 'at one moment of a ride', 'right after a ride', 'never: it is for the people who build the app'];

/**
 * The structure critic: a stocktaking of every part, before any opinion. Kept apart from the reader who lives the ride: asked
 * among six other things, structure came out as a few small remarks (docs/critics.md, the ride).
 * @param {{dir: string, pictures: string[], out: string, blind: string, about: string, code: string, weigh: string}} o
 */
export const bonesPrompt = ({ dir, pictures, out, blind, about, code, weigh }) => `${blind}

${about}

You are here for the structure only: what is on which screen, when, beside what, and for how much of the room. Not for wording, colours or taste. ${code}

Open these pictures in ${dir}/, one after the other: ${pictures.join(', ')}. What each one shows, and how much of the window each part takes, stands in ${dir}/sizes.txt.

FIRST take stock, screen by screen, leaving nothing out, not even what is always there (the bars at the top and the foot, small marks, notices, links at the end of a page). For each part write down: what it is for, in a few words; when a person needs it, as one of: ${WHEN.map((w) => `"${w}"`).join(', ')}; and when it is really shown.
THEN go through your list and look for these faults, one after the other:
1. Wrong moment: what your list says is needed at another time than it is shown.
2. Wrong company: a part that stands among others it has nothing to do with, or on a page whose purpose it doesn't serve.
3. Torn apart: two parts used in one thought with something else between them, or on different screens.
4. Twice: two ways to the same end, two choices that overlap so that a person must ask which is for what, the same fact told in two places.
5. Out of proportion: how often it is needed and how much it says, against the room it takes. Take the ride screens part by part, biggest first, then the parts of one kind added together.
6. Hand work: what the person must do every time that the app could do, remember or leave out.
7. No order: things of one kind in an order nobody could explain; leftovers lined up at the end of a page; a page that answers no question.
8. No door: a thing a person will want that can't be found where they'd look, or a place with no way back.

Write a JSON object and nothing else:
{"codes": {"<picture>": "<its code>", ...for every picture you opened}, "parts": [{"screen": "<picture>", "part": "...", "for": "...", "needed": "<one of the seven>", "shown": "..."}, ...], "findings": [{"moment": "BONES <number of the fault>, <which picture>", "what": "<what is wrong, one plain sentence>", "costs": "<what it costs the person, a few words>", ${weigh}, "seen": "<the parts, by name, and their share of the room where it matters>"}]}
Worst first, each finding one thing, at most 25, every fault that you can point to, small ones too.
Put it in the file ${out}: read that file (it holds only {}), then replace {} with your answer. Then answer with the one word: done
`;
