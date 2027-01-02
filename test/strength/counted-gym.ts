/** The made-up gym with the page's own rep count in it (count.ts), wired as main.ts wires it: for what is said to a count under way. */
import { gym } from './buddy-gym.ts';
import { RepCount, LEAD, WAIT_SEC, getInSec } from '../../src/strength/count.ts';
import { waysOut, goWay, WAYS } from '../../src/strength/ends.ts';
import { countSay, sayAfter, DONE_SEC } from '../../src/strength/out-of-sight.ts';

/** The ways out of the set, or one of them taken. */
const wayOf = (what, run, b, now) => (what === 'ways' ? waysOut(run.count.view(now), run.session.step) : goWay(what, run, b, now));

/** @param o as gym(); its `wait` and `say` run the count too. first: when each set's first rep came, seconds after the set came on; nums: numbers said */
export function countedGym(o: Loose = {}) {
  const g = gym(o), { b, session, now } = g;
  let count = null, was = null, through = 0, seen = 0, from = 0;
  const c = Object.assign(g, { first: [], nums: [], count: () => count });
  const getIn = (s) => (session.phase === 'set' && session.leadIn != null && s.ex === session.step?.ex ? session.leadIn : getInSec(s.ex));
  Object.assign(session, { getIn, countOf: () => count?.sofar(now()) ?? null, reached: (less) => count?.reached(now(), less) ?? null });
  b.counting = () => true;
  b.count = (what, n = 0) => {
    if (session.phase !== 'set' || !count) return false;
    const { state } = count.view(now());
    if (['ways', ...WAYS].includes(what)) return wayOf(what, { count, session }, b, now());
    if (what === 'again') count.again(now(), LEAD);
    else if (what === 'go') count.go(now());
    else if (what === 'at') return count.at(n, now());
    else if (what === 'pace') count.pace(n, now());
    else if (['wait', 'more'].includes(what)) { if (state === 'finished') return false; if (state === 'follow') { count.pace(1.2, now()); return 'slower'; } if (what === 'wait' && count.view(now()).side === 1 && !count.from) return 'back'; count.later(WAIT_SEC); return 'held'; }
    return true;
  };
  const tick = () => {
    for (; seen < g.events.length; seen += 1) {
      const ev = g.events[seen];
      if (['go', 'set-start', 'back'].includes(ev.type)) { count = new RepCount(ev.step, { now: ev.at, lead: getIn(ev.step) }); from = ev.at; was = null; }
    }
    if (session.phase !== 'set' || !count) return;
    if (b.holdsCount(now())) count.wait(now());
    const v = count.view(now()), word = countSay(v, was, session.step.ex), then = sayAfter(v, was, session.step);
    if (v.state === 'finished' && was?.state !== 'finished') through = now();
    if (v.state === 'finished' && now() - through > DONE_SEC * 1000) b.countedOut();
    if (v.state === 'follow' && v.side === 1 && was && ['lead', 'watch'].includes(was.state)) c.first.push((now() - from) / 1000);
    if (word) { const k = g.spoken.length; b.beat(word); c.nums.push(g.spoken.length > k ? word : `(${word})`); }
    if (then.length) b.after(then);
    was = v;
  };
  const { wait } = g;
  c.wait = async (sec) => { for (let k = 0; k < Math.round(sec * 4); k += 1) { await wait(0.25); tick(); } };
  c.say = async (text, { conf = 0.95, settle = 0.75 }: { conf?: number; settle?: number } = {}) => {
    const w = text.split(' ');
    let over = false;
    for (let i = 0; i < w.length; i += 2) { over ||= g.voice.active(); b.words(w.slice(0, i + 2).join(' ')); await c.wait(0.75); }
    await c.wait(settle);
    b.heard(text, conf, over);
    tick();
  };
  return c;
}
