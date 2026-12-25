/** What the coach says and when. In a set: numbers, "one more", and in the first set of a new lift two cues, each at the far stop. */
import { FAMILY, LIFT } from '../content.js';
import { offer, doneBy, timeOf, plural, many, kindOf, lastOf, quicker, QUICKER } from './words.js';

const pickUp = (v) => FAMILY[v.lift.family].pickUp;

/** The set-up's still lines, so the screen can follow the coach. */
export const stillLine = (s) => `${s.say}.`;

/** What comes next, said when it comes on screen. */
export function tellNext(v, w) {
  const kind = kindOf(v);
  const { lift } = v;
  const last = lastOf(v) ? (v.setsLeft === 1 ? 'Last set of the workout.' : `Last set of ${many(lift.name)}.`) : '';
  if (kind === 'lift') {
    w.say(`Next, ${lift.name.toLowerCase()}.`);
    w.say(v.gear);
    teach(v, w);
  } else {
    if (kind === 'weight') w.say(v.gear);
    const again = quicker(v, w) ? QUICKER : 'Same again.';
    w.say(last || (kind === 'again' ? again : `${plural(v.ahead.reps, 'rep')}.`));
    if (last && quicker(v, w)) w.say(QUICKER);
  }
}
/** The way in to a lift, as much as the lifter still needs. */
function teach(v, w) {
  if (v.stage === 'new') { w.say(v.lift.hold); for (const s of v.stills) w.say(stillLine(s)); }
  if (v.stage === 'getting') w.say(`${v.lift.first}.`);
}

export function events(e, w) {
  const v = w.view();
  const cut = { cut: true };
  ({
    open: () => { w.say(`${v.lift.name}. ${plural(v.target, 'rep')}. ${v.gear}`); teach(v, w); w.say('Say, coach, ready.'); },
    count: () => {
      if (e.n <= 3) w.say(String(e.n), cut);
      else if (e.n === FAMILY[v.lift.family].getIn && !w.toldUp) w.say(pickUp(v), cut);
    },
    go: () => { w.toldUp = false; w.say('Go.', cut); },
    hold: () => { // cue two on the first rep, cue three on the second: said at the far stop, done before the next number
      if (w.slow() && v.dir === 'bottom' && e.rep <= 2 && v.cues[e.rep]) w.say(`${v.cues[e.rep]}.`, cut);
    },
    rep: () => { if (e.n < e.of) w.say(e.n === e.of - 1 ? `${e.n}. One more.` : String(e.n), cut); },
    finished: () => w.say(`${v.target}. That’s the set.`, cut),
    'still-there': () => w.say('Say, coach, done, to start your rest.'),
    rest: () => { w.say('Rest.', cut); if (v.askLeft) w.say(`How many more ${many(LIFT[v.step.ex].name)} could you have done?`); },
    'left-logged': () => w.say(`${e.n} more, noted.`, cut),
    ten: () => {
      if (e.pickUp) { w.toldUp = true; w.say(pickUp(v), cut); } else if (!w.saying) w.say(v.needsReady && !v.readyNoted ? 'Ten seconds of rest left.' : 'Ten seconds.');
    },
    waiting: () => w.say('Rest is over. Say, coach, ready.'),
    'ready-early': () => w.say(`Good. We start in ${v.restLeft} seconds.`, cut),
    behind: () => w.say(`${offer(w).min} minutes behind. Shorter rests, done by ${timeOf(v, offer(w).shorter)}. Or keep going, ${timeOf(v, offer(w).keep)}.`),
    answer: () => w.say(e.a, cut),
    settled: () => w.say(`${e.how === 'shorter' ? 'Shorter rests' : 'Same rests'}. Done by ${timeOf(v, doneBy(w))}.`, cut),
    end: () => w.say(`${v.setsDone === v.setsTotal ? 'That was the last set' : 'Stopped'}. ${plural(v.setsDone, 'set')} done.`, cut),
  }[e.type] ?? (() => {}))();
}
