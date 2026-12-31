/**
 * What a lift's how-to page shows (technique-ui.js openSheet): its pictures in order, the first one big, and the few words each has. A picture that moves teaches the
 * lift; words are only what it can't show, and they come from the lift's own sourced cues (teaching/), so there is nothing to write for a new lift.
 *
 *   showsOf(id) -> [{ kind, film, still, say, when }]
 *     pair   the rep right and wrong at the same time, on a lift that has it: first, in place of wrong. No words under it (picked Dec 29); hears: what is said to who can't see it, its cues too
 *     rep    the lift going round, first where there is no pair: a rep from the front and one from the side in one film, or from its own side where the front hides it (tools/lifter3d/loops.mjs TURNING).
 *            say: the cues to watch for, one at a time (tips.js), unless words stand on the film itself; when: the second of the clip each is seen at, or null
 *     in     the way in, on a lift where that has to be learned (teaching `also` at a set-up step) and there is a picture of it
 *     close  the rep from close by
 *     wrong  the one mistake to avoid; a lift with no picture of it has the cue against it in its rep
 *   lessonOf(id) -> { words, ways }   what a lift that teaches itself says and shows (lift-lesson.js), on a phone's first screen in place of this page
 *   film: a view of <lift-loop>, or null: a still picture (still: its address)
 */
import { hasLoop, saysItself } from '../lift-loop.js';
import { HOW } from '../lifter3d/how/index.js';
import { farCard, isSetup, setupCards } from './card.js';
import { howUrl } from './how-pics.js';
import { avoids } from './part-film.js';
import { moveFor } from './technique.js';
import { teachingFor } from './teaching/index.js';
import { momentOf, stillAt } from './tips.js';
import { RIGHT } from './right-words.js';

/** The picture of the way in: the step its words are about, or the last one before the rep that isn't the rep's own first picture. */
function wayIn(id, at) {
  const steps = HOW[id]?.steps ?? {}, own = [at, ...setupCards(moveFor(id)).reverse()].find((c) => steps[c] && steps[c] !== steps.start);
  return own ? howUrl(id, own) : null;
}

/** @param {string} id a lift */
export function showsOf(id) {
  const film = (view) => (hasLoop(id, { view }) ? view : null), { stills, taught } = teachingFor(id), turning = film('angles'), move = moveFor(id), told = taught.filter((c) => c.role !== 'breath'), cues = turning && saysItself(id, { view: turning }) ? [] : told;
  const way = stills.find((s) => !s.role && isSetup(s.at)), into = way && wayIn(id, way.at), wrong = howUrl(id, 'mistake'), pair = HOW[id]?.pair, round = turning ?? film('rep');
  return [
    pair && { kind: 'pair', film: 'pair', still: howUrl(id, farCard(move)), hears: [`Right and wrong together. The mistake: ${avoids(id)}`, ...told.map((c) => c.say)], say: [], when: [], stills: null },
    { kind: 'rep', film: round, say: cues.map((c) => c.say), when: cues.map((c) => momentOf(move, c, round)), stills: cues.length ? cues.map((c) => howUrl(id, stillAt(move, c))) : null },
    into && { kind: 'in', film: film('in'), still: into, say: [way.say] },
    film('close') && { kind: 'close', film: 'close', say: ['Close up'] },
    wrong && !pair && { kind: 'wrong', film: null, still: wrong, say: [avoids(id)] },
  ].filter(Boolean);
}

/**
 * The words and the pictures of a lift that teaches itself: what is right, then what is wrong in the same few words, one more cue for the second time round, and the way in where that has to be learned.
 * "First:" because it comes after the mistake on the screen, and without it a cold reader took it for another one (Dec 31).
 * @param {string} id a lift with a pair of films
 */
export function lessonOf(id) {
  const right = RIGHT[id], cue = teachingFor(id).taught.find((c) => c.role !== 'breath' && c.say !== right)?.say, into = showsOf(id).find((s) => s.kind === 'in'), steps = HOW[id].steps;
  const two = ['setup-1', 'setup-2'].filter((c) => steps[c] && steps[c] !== steps.start).map((c) => howUrl(id, c));
  return { words: { right, wrong: HOW[id].pair.says, cue, way: into && `First: ${into.say[0][0].toLowerCase()}${into.say[0].slice(1)}` }, ways: !into ? [] : two.length ? two : [into.still] };
}
