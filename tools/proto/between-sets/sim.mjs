/** Pretend lifters against the real clock (flow.js). Real-length rests. Prints one line a version. node sim.mjs [runs] */
import { Flow, LEAD, isGear, restSec, DEFAULTS } from './flow.js';
const REAL = [
  ['press', 20, 8, 45, 12, 30, 1], ['press', 30, 5, 45, 12, 30, 1], ['press', 40, 10, 75, 12, 30], ['press', 40, 10, 75, 12, 30], ['press', 40, 10, 75, 12, 30],
  ['row', 35, 10, 75, 6, 30, 0, 'left'], ['row', 35, 10, 75, 4, 30, 0, 'right'], ['row', 35, 10, 75, 6, 30, 0, 'left'], ['row', 35, 10, 75, 4, 30, 0, 'right'],
  ['curl', 25, 12, 45, 4, 25], ['raise', 10, 15, 60, 4, 25], ['curl', 25, 12, 45, 4, 25], ['raise', 10, 15, 60, 4, 25],
].map(([ex, lb, reps, rest, getIn, gear, warm, side]) => ({ ex, name: ex, lb, reps, rep: 4, rest, getIn, gear, warm: !!warm, side }));
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const VERSIONS = {
  '0 app, Dec 30': { gate: 'gear', wait: 'add', ready: 'go', talkHold: false, fitGear: false, autoDone: 0, askLeft: 'late', sayNextAt: 'late', marks: false, second: 15 },
  'A counts in always': { gate: 'auto' },
  'A2 + a third more for gear': { gate: 'auto', spare: 1.35 },
  'B your word every set': { gate: 'ready' },
  'C bell: fixed rests, no hold': { gate: 'auto', fitGear: false, talkHold: false },
  'D three acts: weight said last': { gate: 'auto', sayNextAt: 'late' },
  'E holds after gear': { gate: 'gear' },
  'E2 + asks at 10 s': { gate: 'gear', askSet: 10 },
  'E3 + asks at 15 s': { gate: 'gear', askSet: 15 },
};
export function one(o, seed, w = {}) { // w: a harder world: slow (gear), deaf, talks
  const r = rng(seed), between = (a, b) => a + (b - a) * r(); const f = new Flow(REAL, o), dt = 0.25;
  const m = { rests: 0, dead: 0, rush: 0, acts: 0, looks: 0, over: 0, sec: 0, short: 0, lateAsk: 0, asks: 0, unasked: 0 };
  let L = null, deafUntil = 0, queue = [];
  const plan = () => { // what this rest is for this lifter
    const a = f.now, b = f.next, g = isGear(a, b) && b.side !== 'right';
    const put = b.side === 'right' ? 0 : between(2, 6), gear = g ? b.gear * between(0.6, 1.5) * (w.slow ?? 1) : 0, getIn = b.getIn * between(0.6, 1.4);
    const talk = b.side !== 'right' && r() < (w.talks ?? 0.45) ? (r() < 0.25 ? between(25, 70) : between(5, 20)) : 0; const from = between(3, 25);
    const rec = b.side === 'right' ? 0 : a ? a.rest : 0; // the recovery stays whole
    const deaf = r() < (w.deaf ?? 0.08);
    return { t: 0, put, need: put + gear + getIn, work: 0, talk, from, rec, deaf, waited: false, asked: false, said: 0, look: 0, gone: false, g };
  };
  L = plan(); m.rests++; let lifting = 0, fin = 0, setAt = 0;
  const speak = (word, cb) => { m.acts++; const late = L?.deaf ? between(4, 7) : r() < 0.88 ? between(0.6, 1.4) : between(2.5, 4); if (L?.deaf) m.looks++; if (late > 2.4) m.acts++; queue.push([f.t + late, word]); };
  for (let k = 0; k < 40000 && f.phase !== 'done'; k++) {
    const was = f.phase, i = f.i;
    for (const q of queue.filter((x) => x[0] <= f.t)) if (q[1] === 'ready' && f.phase === 'rest') f.act('ready'); else if (q[1] === 'wait' || q[1] === 'go') f.act(q[1]); else if (q[1] === 'done' && f.phase === 'set') f.act('done'); 
    queue = queue.filter((x) => x[0] > f.t);
    const cues = f.tick(dt); m.sec += dt;
    if (was === 'set' && f.phase === 'rest') { L = plan(); m.rests++; L.t = 0; L.lag = Math.max(0, fin - f.t); queue = queue.filter((x) => x[1] !== 'done'); }
    if (f.phase === 'rest' && L) {
      if (L.lag > 0) { L.lag -= dt; continue; }
      L.t += dt; const talking = L.talk > 0 && L.t > L.from; if (talking) L.talk -= dt; f.act('talk', talking && !L.deaf);
      const knows = !L.g || f.saidNext || L.look; if (knows || L.work < L.put) L.work += dt * (talking ? 0.55 : 1); const inPlace = L.work >= L.need, rested = L.t >= L.rec, set = inPlace && rested && !talking;
      if (set && L.at === undefined) L.at = L.t;
      if (cues.some((c) => c.say) && talking) m.over++;
      if (f.o.askLeft && !L.asked && f.log.length && !f.log.at(-1).warm && f.next?.side !== 'right' && (f.o.askLeft === 'now' ? L.t > 2 : f.left < 20)) { L.asked = true; m.asks++; m.acts++; m.lateAsk += L.t; if (talking) m.over++; }
      // looks: which weight, if nobody has said it by the time the hands are free; how long, if it is quiet for 30 s
      if (L.g && !L.look && L.t > L.put + 6 && !f.saidNext && r() < 0.02) { L.look = 1; m.looks++; }
      if (!f.o.marks && L.t > 30 && !L.look2) { L.look2 = 1; m.looks++; }
      // the count is about to run away from them: they notice at the beeps or 10 s before, and say wait
      const near = f.left < (f.o.marks ? 9 : LEAD); const togo = L.need - L.work;
      if (!f.held && near && (togo > f.left + 1 || talking) && !L.waited) { L.waited = true; speak('wait'); }
      if (f.held === 'wait' && set && !L.back) { L.back = true; speak('ready'); }
      if (f.held === 'gear' && set && !L.back) { L.back = true; speak('ready'); }
      if (f.o.askSet && !f.held && !f.sure && L.g && inPlace && !talking && f.left < f.o.askSet && f.left > 5 && !L.pre) { L.pre = true; speak('ready'); }
      if (f.o.wait === 'add' && L.waited && near && togo > f.left + 1 && f.left < 5 && !L.w2) { L.w2 = true; speak('wait'); }
      if (!f.held && set && f.left > 14 && !L.back && L.t > L.rec) { L.back = true; speak(f.o.ready === 'set' ? 'go' : 'ready'); } // rested, in place, and a long clock: go now
    }
    if (was === 'rest' && f.phase === 'set' && L) { const set = L.at !== undefined || (L.work >= L.need && !(L.talk > 0 && L.t > L.from)); if (!set) m.rush++; else m.dead += Math.max(0, L.t - Math.max(L.at ?? L.t, L.rec) - (f.o.second && !L.g ? 0 : 0)); if (L.t < L.rec - 0.5) m.short++; const s = f.now; fin = f.t + s.reps * s.rep * between(0.95, 1.2) + (set ? 0 : 5); setAt = f.t; if (!f.o.autoDone) { m.acts++; queue.push([fin + between(0.8, 2.2), 'done']); } else if (s.open) queue.push([fin + 1, 'done']); }
  }
  return m;
}
if (process.argv[1]?.endsWith('sim.mjs')) {
  const runs = Number(process.argv[2] ?? 400);
  const table = (V, w) => Object.entries(V).map(([name, o]) => { const s = {}; for (let k = 0; k < runs; k++) { const m = one(o, 1000 + k, w); for (const x in m) s[x] = (s[x] ?? 0) + m[x]; } const R = s.rests; return { version: name, 'waste s': +(s.dead / R).toFixed(1), 'false starts %': +(100 * s.rush / R).toFixed(1), 'rest cut short %': +(100 * s.short / R).toFixed(1), 'words+taps': +(s.acts / R).toFixed(2), looks: +(s.looks / R).toFixed(2), 'talked over %': +(100 * s.over / R).toFixed(1), 'asked after s': +(s.lateAsk / s.asks).toFixed(0), 'workout min': +(s.sec / runs / 60).toFixed(1) }; });
  if (process.argv.includes('--worlds')) { const V = Object.fromEntries(Object.entries(VERSIONS).filter(([k]) => /^(0|A |B|D|E3)/.test(k))); for (const [n, w] of [['gear takes half as long again', { slow: 1.5 }], ['quick hands', { slow: 0.6 }], ['the microphone is deaf in 3 rests of 10', { deaf: 0.3 }], ['talks in 8 rests of 10', { talks: 0.8 }]]) { console.log(n); console.table(table(V, w)); } } else console.table(table(VERSIONS));
}
