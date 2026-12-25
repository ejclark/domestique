/** What the coach says and when. Words about a lift come from content.js; nothing here names one. */
import { gearLine, FAMILY } from '../content.js';
import { look } from './look.js';

const N = ['No', 'One', 'Two', 'Three', 'Four'];
const spoken = { 3: 'Three.', 2: 'Two.', 1: 'One.' };
const weight = (s) => (s.weight ? `${s.weight} pounds` : 'no weight');
let toldDone = false; let toldGear = -1; let toldReady = false;

/** The next set in one or two short lines: the gear when it changes, else the one cue while the lift is new. */
function ahead(w) {
  const { next, step, stage } = w;
  if (!next || toldGear === w.i) return;
  toldGear = w.i;
  const gear = gearLine(step, next);
  if (next.ex !== step.ex) w.say(`Next, ${w.view().lift.name.toLowerCase()}.`);
  if (gear) w.say(gear);
  else if (stage === 'new' && next.set === 2) w.say(`Next set: ${w.view().lift.first.toLowerCase()}.`);
}

export function events(e, w) {
  const { step, next, stage } = w;
  const lift = w.view().lift;
  ({
    open() {
      w.say(`${lift.name}. ${step.of} sets of ${step.reps}, ${weight(step)}.`);
      if (stage === 'new') { w.say(FAMILY[lift.family].place); w.say(lift.hold); }
      w.say('Say coach, ready.');
    },
    learn() { w.say(`${e.k ? '' : 'Move with me. '}${lift.stills[e.k].say}.`, { cut: true }); },
    count() { w.say(spoken[e.n], { cut: true }); },
    go() { w.say('Go.', { cut: true }); },
    hold() { // the one cue of a first set, on its second rep, as the figure stops there
      if (w.slow() && e.rep === look(step.ex).wordReps + 1 && lift.stills[e.still].say === lift.first) w.say(`${lift.first}.`, { cut: true });
    },
    rep() { if (e.n < e.of) w.say(e.n === e.of - 1 ? 'Last one.' : String(e.n)); },
    finished() {
      w.say(`${step.reps}. Stop.`, { cut: true });
      if (!toldDone) w.say('Say coach, done.');
      toldDone = true;
    },
    'still-there': () => w.say('Say coach, done, and your rest starts.'),
    rest() {
      w.say(`Rest ${w.restSec()} seconds.`, { cut: true });
      if (step.kind === 'work') w.say('How many more could you have done?'); else ahead(w);
    },
    'left-logged': () => {
      w.say(`${N[e.n]} left. ${e.n >= 4 ? 'Noted.' : e.n >= 2 ? 'On target.' : 'Stop one sooner next set.'}`, { cut: true });
      if (w.phase === 'rest') ahead(w);
    },
    ten() { if (next && toldGear !== w.i && gearLine(step, next)) ahead(w); else w.say('10 seconds.'); },
    waiting() { w.say(toldReady ? 'Ready when you are.' : 'Rest is over. Say coach, ready.'); toldReady = true; },
    'ready-early': () => w.say('Good. We go at zero.', { cut: true }),
    behind() { w.say(`${e.min} minutes late. Shorter rests, or keep going?`); },
    answer() { w.say(e.a, { cut: true }); },
    settled() { w.say(`${e.how === 'shorter' ? 'Shorter rests' : 'Same rests'}. Done at ${w.view().finishWall}.`, { cut: true }); },
    show() { if (e.on && stage === 'new' && w.phase === 'rest' && next.ex !== step.ex) w.say(lift.more, { cut: true }); },
    end() { w.say(`Workout ${e.early ? 'ended' : 'done'}. ${w.log.length} ${w.log.length === 1 ? 'set' : 'sets'}, ${Math.floor(w.ms / 60000)} minutes.`, { cut: true }); },
  }[e.type] ?? (() => {}))();
}
