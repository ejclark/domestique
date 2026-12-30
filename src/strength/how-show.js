/**
 * What a lift's how-to page shows (technique-ui.js openSheet): its pictures in order, the first one big, and the few words each has. A picture that moves teaches the
 * lift; words are only what it can't show, and they come from the lift's own sourced cues (teaching/), so there is nothing to write for a new lift.
 *
 *   showsOf(id) -> [{ kind, film, still, say, when }]
 *     rep    the lift going round, from the moment the page opens; say: the cues to watch for, one at a time (tips.js), and when: the second of the clip each is seen at, or null
 *     pair   the rep right and wrong at the same time, in place of rep and wrong, on a lift that has it; a film that goes round him from two sides stays beside it, with its own words: it shows what one side can't. No words under it (picked Dec 29); hears: what is said to who can't see it, its cues too
 *     in     the way in, on a lift where that has to be learned (teaching `also` at a set-up step) and there is a picture of it
 *     close  the rep from close by
 *     wrong  the one mistake to avoid; a lift with no picture of it has the cue against it in its rep
 *   film: a view of <lift-loop>, or null: a still picture (still: its address)
 */
import { hasLoop } from '../lift-loop.js';
import { HOW } from '../lifter3d/how/index.js';
import { farCard, isSetup, setupCards } from './card.js';
import { howUrl } from './how-pics.js';
import { avoids } from './part-film.js';
import { moveFor } from './technique.js';
import { teachingFor } from './teaching/index.js';
import { momentOf, stillAt } from './tips.js';

/** The picture of the way in: the step its words are about, or the last one before the rep that isn't the rep's own first picture. */
function wayIn(id, at) {
  const steps = HOW[id]?.steps ?? {}, own = [at, ...setupCards(moveFor(id)).reverse()].find((c) => steps[c] && steps[c] !== steps.start);
  return own ? howUrl(id, own) : null;
}

/** @param {string} id a lift */
export function showsOf(id) {
  const film = (view) => (hasLoop(id, { view }) ? view : null), { stills, taught } = teachingFor(id), turning = film('angles'), move = moveFor(id), told = taught.filter((c) => c.role !== 'breath'), cues = turning ? [] : told; // a round from two sides has its words on it
  const way = stills.find((s) => !s.role && isSetup(s.at)), into = way && wayIn(id, way.at), wrong = howUrl(id, 'mistake');
  const pair = HOW[id]?.pair;
  if (pair) return [{ kind: 'pair', film: 'pair', still: howUrl(id, farCard(move)), hears: [`Right and wrong together. The mistake: ${avoids(id)}`, ...told.map((c) => c.say)], say: [], when: [], stills: null }, turning && { kind: 'rep', film: turning, say: [], when: [] }, into && { kind: 'in', film: film('in'), still: into, say: [way.say] }].filter(Boolean);
  return [
    { kind: 'rep', film: turning ?? film('rep'), say: cues.map((c) => c.say), when: cues.map((c) => momentOf(move, c)), stills: cues.map((c) => howUrl(id, stillAt(move, c))) },
    into && { kind: 'in', film: film('in'), still: into, say: [way.say] },
    film('close') && { kind: 'close', film: 'close', say: ['Close up'] },
    wrong && { kind: 'wrong', film: null, still: wrong, say: [avoids(id)] },
  ].filter(Boolean);
}
