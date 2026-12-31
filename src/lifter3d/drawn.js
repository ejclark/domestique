/**
 * What is drawn in the room beside him, as a commentator draws on a replay: when, how long and from which side. What it looks like, and what each lift has, is light-line.js: one entry there and a lift has it
 * everywhere he stands: in a set, in a rest, in the small replay, in a lesson and in the clips. One mark at a time, each the answer to a question the picture alone leaves open. Never on his skin and never a color on
 * a muscle: a mark lies behind the arm, beside him or on the floor. Every line is where the thing really goes: none is straightened. A mark refers to the lifter's own body, not to the bench: benches differ.
 *
 *   const hand = makeHand(ex, { at(name, k) })   at: where that is at k of the rep. All of it is asked once, here: later pictures move nothing
 *   hand.keep(front)         points that have to be in the picture for the mark and its words to be read
 *   hand.at({ k, back, by, on, front, soon, takes }) -> { strokes: [..] for makeLight(), say: { at, text, show } or null }   by: ms since the last picture; on: may anything be drawn now; front: is he seen
 *                            from the front; soon(sec): the k that many seconds from now, takes: seconds this way takes; without them the light is a quarter of the way ahead
 */
import { clamp } from './maths.js';
import { LIGHTS, light } from './light-line.js';

/** Seconds a mark that is over takes to go. */
const WIPE = 0.5;

/** always: the lift's first mark is the only one: a rep that goes round for ever (../lift-loop.js) has no first. */
export function makeHand(ex, o, marks = LIGHTS[ex]) {
  if (!marks) return null; const make = (list) => (list ?? []).map((m) => ({ ...light(m.light, o), show: 0 }));
  const side = make(marks.side), front = make(marks.front), all = [...side, ...front]; let reps = 0, was = null, last = null;
  return {
    at({ k, back, by = 0, on = true, front: seen = false, always = false, soon = null, takes = 1 }) {
      const begins = Boolean(was && was.back && !back); if (begins) reps += 1; was = { back }; const list = seen && front.length ? front : side, strokes = []; let say = null;
      const now = !on ? null : front.includes(last) && !begins && (seen || by < 1000) ? last : list[always ? 0 : reps % list.length]; last = now; // what he is shown from the front stays on while he is turned; with less motion (a second a picture) he is never turned
      for (const m of all) {
        m.show = clamp(m.show + (m === now ? by / 200 : -by / 1000 / WIPE)); if (m !== now && !m.show) { m.clear(); continue; }
        const d = m.draw({ k, back, by, always, soon, takes }, Math.max(m.show, 0.001)); strokes.push(...d.strokes);
        m.told = clamp((m.told ?? 0) + (front.includes(m) === (seen && front.length > 0) ? by : -by) / 200); if (d.say && m.told && (m === now || !say)) say = { ...d.say, show: d.say.show * m.told }; // its words stand where it is read from: from the other side they were cut off at the picture's edge
      }
      if (!on && !strokes.length) { reps = 0; was = null; }
      return { strokes, say };
    },
    keep: (seen = false) => (seen && front.length ? front : side).flatMap((m) => m.keep?.() ?? []),
    clear() { reps = 0; was = null; last = null; all.forEach((m) => { m.show = m.told = 0; m.clear(); }); },
  };
}
