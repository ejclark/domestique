/**
 * What can go wrong in a real garage, each one a thing that happens to people: { kind, at, after, ...how }. `at` is the
 * moment it strikes ('set3', 'rest5', 'ready1', 'checkin1'), `after` the seconds into it. A run is a list of these and a
 * seed, so it plays again exactly, and a list can be cut down (shrink.mjs).
 *
 * likely: how often one would meet it, 3 most workouts, 2 some weeks, 1 rarely. Our own guess, used only to put the finds in order.
 */
const sec = (n) => n * 1000;

/** Each: words for a person; roll the details; do it. `sim` is the run (sim.mjs): { world, lifter, tab, later(sec, fn) } */
export const FAULTS = {
  /* ---- the lifter ---- */
  away: { likely: 3, says: (f) => `walks out for ${f.sec} s without a word`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [25, 60, 120, 200, 420, 900]) }), do: (sim, f) => sim.lifter.leave(f.sec) },
  doneEarly: { likely: 2, says: (f) => `stops after about ${f.stop} s and says only "done"`, on: ['set'], roll: (d, k) => ({ stop: d.whole(`${k}s`, 4, 9) }), soon: true, do: (sim, f) => { sim.lifter.next.stopAt = f.stop; } },
  doneTwice: { likely: 3, says: (f) => `says "done" a second time ${f.gap} s later`, on: ['rest'], roll: (d, k) => ({ gap: d.whole(`${k}s`, 1, 6) }), soon: true, do: (sim, f) => sim.later(f.gap, () => sim.lifter.say('coach, done', { cmd: 'again-done' })) },
  doneAndPress: { likely: 2, says: () => 'says "done" and presses the button as well', on: ['set'], roll: () => ({}), soon: true, do: (sim) => sim.onSaid('done', (act) => sim.later((act.lands - sim.world.t) / 1000 + 0.25, () => sim.lifter.press('done'))) },
  doubleTap: { likely: 2, says: (f) => `a double tap on ${f.what}${f.what === 'done' ? ' (the second lands on what stands there next)' : ''}`, on: ['set', 'rest'], roll: (d, k) => ({ what: d.pick(`${k}w`, ['done', 'skip', 'more', 'undo']), gap: d.pick(`${k}g`, [0.25, 0.5, 0.75]) }), do: (sim, f) => { if (f.what === 'done' && !sim.lifter.m.lifted) return; sim.lifter.press(f.what); sim.later(f.gap, () => sim.lifter.press(f.what === 'done' ? 'skip' : f.what)); } },
  quicker: { likely: 3, says: (f) => `lifts faster than the figure, ${f.sec} s a rep${f.mute ? ', and never answers "Did you get them all?"' : ''}`, on: ['ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [2, 2.5, 3]), mute: d.chance(`${k}m`, 0.3) }), soon: true, do: (sim, f) => { sim.lifter.repSec = f.sec; sim.lifter.mute = f.mute; } },
  fewer: { likely: 3, says: (f) => `does ${f.by} fewer reps${f.tell ? ' and says how many' : ''}`, on: ['set'], roll: (d, k) => ({ by: d.whole(`${k}b`, 1, 5), tell: d.chance(`${k}t`, 0.8), way: d.whole(`${k}w`, 0, 3) }), soon: true, do: (sim, f) => count(sim, -f.by, f) },
  more: { likely: 1, says: (f) => `does ${f.by} more reps${f.tell ? ' and says how many' : ''}`, on: ['set'], roll: (d, k) => ({ by: d.whole(`${k}b`, 1, 4), tell: d.chance(`${k}t`, 0.8), way: d.whole(`${k}w`, 0, 3) }), soon: true, do: (sim, f) => count(sim, f.by, f) },
  wrongWeight: { likely: 2, says: (f) => `lifts ${Math.abs(f.by)} lb ${f.by > 0 ? 'more' : 'less'} than asked${f.tell ? ' and says so in the rest' : ''}`, on: ['set'], roll: (d, k) => ({ by: d.pick(`${k}b`, [-5, -2.5, 2.5, 5, 10]), tell: d.chance(`${k}t`, 0.7) }), soon: true, do: (sim, f) => { const l = sim.lifter; if (!/lb/.test(l.s.target)) return; l.next.pounds = f.by; if (f.tell) sim.onMoment('rest', () => sim.later(9, () => { const w = l.sets.at(-1)?.weight; if (w > 0 && l.s.phase === 'rest') l.say(`coach, I used ${w}`, { cmd: 'used', n: w }); })); } },
  changesMind: { likely: 2, says: () => 'says "not done yet" and does the rest of the set', on: ['rest'], roll: () => ({}), soon: true, do: (sim) => { sim.lifter.say(sim.dice.pick('mind', ['coach, not done yet', 'coach, undo that', "coach, I wasn't done"]), { cmd: 'undo' }); const s = sim.lifter.sets.at(-1); if (s) s.undone = true; } },
  pressUndo: { likely: 1, says: () => 'presses Undo', on: ['rest'], roll: () => ({}), do: (sim) => { if (sim.lifter.press('undo')) { const s = sim.lifter.sets.at(-1); if (s) s.undone = true; } } },
  skipsLift: { likely: 2, says: (f) => `drops the lift ${f.tap ? 'by button' : 'by voice'}${f.back ? ', then wants it back' : ''}`, on: ['rest', 'set'], roll: (d, k) => ({ tap: d.chance(`${k}t`, 0.4), back: d.chance(`${k}b`, 0.4) }), do: (sim, f) => { const l = sim.lifter; if (l.lift) l.stopLift(true); if (f.tap) { l.press('drop'); sim.later(1, () => l.press('drop')); } else l.say('coach, skip this lift', { cmd: 'skiplift' }); if (f.back) sim.later(9, () => (f.tap ? l.press('undo') : l.say('coach, undo that', { cmd: 'undo' }))); } },
  skipsRest: { likely: 2, says: () => 'says "skip" to cut the rest', on: ['rest'], roll: () => ({}), do: (sim) => sim.lifter.say('coach, skip', { cmd: 'skip' }) },
  moreTime: { likely: 2, says: () => 'asks for more time', on: ['rest'], roll: () => ({}), do: (sim) => sim.lifter.say('coach, more time', { cmd: 'more' }) },
  slowSetup: { likely: 3, says: (f) => `takes ${f.sec} s to set the weights`, on: ['rest'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [110, 170, 300, 420]) }), soon: true, do: (sim, f) => { sim.lifter.m.setup = f.sec; } },
  weightAsk: { likely: 2, says: (f) => `says "${f.line}"`, on: ['rest', 'ready'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, too heavy', 'coach, too easy', 'coach, lighter', 'coach, heavier', 'coach, make it 20 pounds', 'coach, make it 15', "coach, I'm going to use 25", "coach, let's do 10"]) }), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'weight' }) },
  pressWeight: { likely: 1, says: () => 'picks another weight on the screen', on: ['rest'], roll: (d, k) => ({ which: d.whole(`${k}w`, 0, 2) }), do: (sim, f) => { const b = sim.tab.byId['load-pick']?.children?.[1]?.children?.[f.which]; if (b && sim.tab.byId['load-pick'].shown && sim.tab.press(b)) sim.lifter.acts.push({ at: sim.world.t, kind: 'press', what: 'load', ok: true }); } },
  chats: { likely: 3, says: (f) => `asks "${f.line}"`, on: ['rest', 'set', 'ready', 'checkin'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, what is next', 'coach, how do I hold it', 'coach, how much longer is this going to take', 'coach, say that again', 'coach, should my elbows be tucked on this one', 'coach, that one felt pretty good but my grip was slipping a bit']) }), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'ask' }) },
  talksOver: { likely: 2, says: (f) => `says "${f.line}" while the coach is talking`, on: ['rest', 'set', 'ready'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, ready', 'coach, done', 'coach, two left', 'coach, okay']) }), do: (sim, f) => sim.when(() => sim.world.speaking, 20, () => sim.lifter.say(f.line, { cmd: 'over' })) },
  repsBy: { likely: 3, says: (f) => `says "${f.line}" in the rest`, on: ['rest'], roll: (d, k) => d.pick(`${k}l`, [{ line: 'coach, take a rep off', by: -1 }, { line: 'coach, take two reps off', by: -2 }, { line: 'coach, add a rep', by: 1 }]), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'repsby', n: f.by }) },
  poundsBy: { likely: 3, says: (f) => `says "${f.line}"`, on: ['rest', 'ready'], roll: (d, k) => d.pick(`${k}l`, [{ line: 'coach, five pounds lighter', by: -5 }, { line: 'coach, five pounds heavier', by: 5 }, { line: 'coach, ten pounds heavier', by: 10 }, { line: 'coach, drop five pounds', by: -5 }]), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'poundsby', n: f.by }) },
  bigJump: { likely: 2, says: (f) => `says "${f.line}", far more than last time`, on: ['rest', 'ready'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, make it 50', 'coach, fifty pounds', 'coach, use 45 pounds']) }), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'weight' }) },
  goesBack: { likely: 3, says: (f) => `says "${f.line}" to do the last set over`, on: ['rest'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, go back', 'coach, back', 'coach, undo that']) }), soon: true, do: (sim, f) => { const s = sim.lifter.sets.at(-1); sim.lifter.say(f.line, { cmd: 'undo' }); if (s) s.undone = true; } },
  twoThings: { likely: 3, says: (f) => `says "coach, two left" and ${f.gap} s later "${f.line}"`, on: ['rest'], roll: (d, k) => ({ gap: d.pick(`${k}g`, [0.25, 1, 2, 2.5]), ...d.pick(`${k}l`, [{ line: 'coach, pause', cmd: 'pause' }, { line: 'coach, go back', cmd: 'undo' }, { line: 'coach, take a rep off', cmd: 'repsby', n: -1 }, { line: 'coach, five pounds lighter', cmd: 'poundsby', n: -5 }]) }), do: (sim, f) => { const l = sim.lifter; l.m.answered = true; const act = l.say('coach, two left', {}); sim.later((act.lands - sim.world.t) / 1000 + f.gap, () => { const a = l.say(f.line, { cmd: f.cmd, n: f.n ?? null }); if (f.cmd === 'pause') { l.paused = { what: f.line, lands: a.lands, till: a.lands + sec(12), over: false }; sim.later(12, () => { l.paused.over = true; }); } if (f.cmd === 'undo') { const x = l.sets.at(-1); if (x) x.undone = true; } }); } },
  pauses: { likely: 2, says: (f) => `says "${f.line}" and goes on after ${f.wait} s`, on: ['set', 'rest'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, pause', 'coach, hold it there', 'coach, take a break']), wait: d.pick(`${k}w`, [12, 40, 200]) }), do: (sim, f) => { const l = sim.lifter; const act = l.say(f.line, { cmd: 'pause' }); l.paused = { what: f.line, row: act.row, lands: act.lands, till: act.lands + sec(f.wait), over: false }; sim.later(f.wait, () => { l.paused.over = true; }); } },
  wantsOut: { likely: 2, says: (f) => `wants to stop: ${f.tap ? 'presses Finish' : `"${f.line}", then "${f.then}"`}`, on: ['rest', 'set', 'ready'], roll: (d, k) => ({ tap: d.chance(`${k}t`, 0.4), line: d.pick(`${k}l`, ['coach, finish the workout', "coach, I'm done for today", "coach, call it a day"]), then: d.pick(`${k}y`, ['coach, yes', 'coach, yep', 'coach, no', '']) }), do: (sim, f) => { const l = sim.lifter; if (f.tap) { l.wants = 'stop'; return; } l.say(f.line, { cmd: 'finish' }); if (f.then) sim.later(8, () => { const a = l.say(f.then, { cmd: /no/.test(f.then) ? 'no' : 'yes' }); if (!/no/.test(f.then)) sim.leaving = a; }); } },

  countWords: { likely: 2, says: (f) => `tells the count "${f.line}"`, on: ['set'], roll: (d, k) => ({ line: d.pick(`${k}l`, ['coach, slower', 'coach, start over', 'coach, stop counting', 'coach, faster', 'coach, show me', 'coach, I know this one', 'coach, five']) }), do: (sim, f) => sim.lifter.say(f.line, { cmd: 'countword' }) },
  countPress: { likely: 1, says: (f) => `presses ${f.id === 'count-off' ? 'Count off' : 'Start over'}`, on: ['set'], roll: (d, k) => ({ id: d.pick(`${k}i`, ['count-off', 'count-again']) }), do: (sim, f) => sim.lifter.press(f.id) },
  opensHow: { likely: 2, says: (f) => `opens "How to do it" and leaves it up for ${f.sec} s`, on: ['rest', 'set', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [6, 40, 120]) }), do: (sim, f) => { const l = sim.lifter; if (l.press('how')) { l.reading = sim.world.t + sec(f.sec); } } },
  quits: { likely: 2, says: (f) => `closes the page and comes back after ${Math.round(f.wait / 3600)} h to ${f.then === 'open-done' ? 'press Done' : 'press Resume'}`, on: ['rest', 'set'], roll: (d, k) => ({ wait: d.pick(`${k}w`, [3600, 50000]), then: d.pick(`${k}t`, ['open-done', 'open-go']) }), do: (sim, f) => { sim.lifter.pickBy = f.then; return sim.reload(f.wait); } },

  /* ---- hearing and being heard ---- */
  micDrops: { likely: 2, says: (f) => `the microphone is gone for ${f.sec} s`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [15, 60, 240, 900]) }), do: (sim, f) => sim.off('mic', f.sec) },
  micOff: { likely: 1, says: (f) => `turns the microphone off${f.sec ? ` for ${f.sec} s` : ' and forgets it'}`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [0, 20, 90]) }), do: (sim, f) => { sim.lifter.press('buddy-mic', 'mic'); if (f.sec) sim.later(f.sec, () => sim.lifter.press('buddy-mic', 'mic')); } },
  misheard: { likely: 3, says: () => 'one word is misheard', on: ['set', 'rest', 'ready', 'checkin'], roll: () => ({}), soon: true, do: (sim) => { sim.lifter.next.misheard = true; } },
  digits: { likely: 3, says: () => 'his numbers come in as digits: "coach, 2"', on: ['ready'], roll: () => ({}), soon: true, do: (sim) => { sim.lifter.digits = true; } },
  noName: { likely: 3, says: () => 'forgets to say "coach" first', on: ['set', 'rest', 'ready', 'checkin'], roll: () => ({}), soon: true, do: (sim) => { sim.lifter.next.noName = true; } },
  others: { likely: 2, says: (f) => `someone else in the room: "${f.line}"`, on: ['set', 'rest', 'ready', 'checkin'], roll: (d, k) => ({ line: d.pick(`${k}l`, ["yeah I'm done with work at five", 'are you ready to go', 'we got eight of them left', 'okay skip it', 'the coach said they were ready', 'let us finish this and call it a day', 'about twenty pounds I think', 'come on let us go', 'one more time', 'yeah I got two of them', 'no']) }), do: (sim, f) => sim.lifter.say(f.line, { forCoach: false, cmd: 'others' }) },
  countsAloud: { likely: 3, says: () => 'counts his last reps out loud', on: ['set'], roll: (d, k) => ({ from: d.whole(`${k}n`, 1, 7) }), soon: true, do: (sim, f) => sim.when(() => sim.lifter.lift, 60, () => ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].slice(f.from - 1, f.from + 3).forEach((n, i) => sim.later(8 + 4 * i, () => sim.lifter.lift && sim.lifter.say(n, { forCoach: false, cmd: 'others' })))) },
  impatient: { likely: 2, says: () => 'says "ready", and again before it has answered', on: ['rest'], roll: (d, k) => ({ gap: d.whole(`${k}g`, 2, 4) }), do: (sim, f) => { sim.lifter.say('coach, ready', { cmd: 'ready' }); sim.later(f.gap, () => sim.lifter.say('coach, ready', { cmd: 'ready' })); } },
  voiceDies: { likely: 1, says: (f) => `the voice makes no sound for ${f.sec} s`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [30, 300]) }), do: (sim, f) => sim.off('voice', f.sec) },

  /* ---- the laptop and the line ---- */
  netGone: { likely: 2, says: (f) => `no network for ${f.sec} s`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [10, 60, 300, 1200]) }), do: (sim, f) => { sim.off('net', f.sec); sim.off('coach', f.sec); } },
  coachDies: { likely: 1, says: () => "the laptop's coach program stops", on: ['set', 'rest', 'ready'], roll: () => ({}), do: (sim) => { sim.world.on.coach = false; } },
  coachSlow: { likely: 2, says: (f) => `the coach takes ${f.ms / 1000} s to think`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ ms: d.pick(`${k}m`, [6000, 9000, 12500, 20000]) }), soon: true, do: (sim, f) => { sim.world.coachMs = f.ms; } },
  coachBroken: { likely: 1, says: (f) => `the coach answers with ${f.what}`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ what: d.pick(`${k}w`, ['limit', 'key', 'busy', 'nonsense', 'half an answer']) }), soon: true, do: (sim, f) => { sim.world.coachSays = f.what === 'nonsense' ? { text: 'Sure! Here you go' } : f.what === 'half an answer' ? { text: '{"say":"Keep your el' } : { error: f.what }; } },
  coachWrong: { likely: 1, says: (f) => `the coach's answers also ${f.what}`, on: ['set', 'rest'], roll: (d, k) => ({ what: d.pick(`${k}w`, ['say the set is done', 'drop the lift', 'fill in a set that is not there', 'carry on after pain']) }), soon: true, do: (sim, f) => { sim.world.coachAlso = { 'say the set is done': { act: 'done' }, 'drop the lift': { act: 'skip' }, 'fill in a set that is not there': { sets: [{ n: 40, reps: 9, left: 2 }] }, 'carry on after pain': { act: 'resume' } }[f.what]; } },
  sleeps: { likely: 2, says: (f) => `the laptop sleeps for ${f.sec} s`, on: ['set', 'rest', 'ready', 'checkin'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [20, 90, 400, 1500]) }), do: (sim, f) => { sim.world.asleep = true; sim.sleptAt = sim.world.t; if (sim.lifter.lift) sim.lifter.stopLift(true); sim.wake = sim.world.t + sec(f.sec); } },
  reloads: { likely: 2, says: (f) => `the page loads again${f.wait > 60 ? `, and is opened again after ${f.wait} s` : ''}`, on: ['set', 'rest', 'ready', 'checkin'], roll: (d, k) => ({ wait: d.pick(`${k}w`, [2, 2, 8, 30, 600, 2400]) }), do: (sim, f) => sim.reload(f.wait) },
  update: { likely: 3, says: () => 'a change comes in and the page loads itself again', on: ['rest'], roll: () => ({}), do: (sim) => sim.update() },
  tabHidden: { likely: 2, says: (f) => `another tab is in front for ${f.sec} s`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [10, 60, 400]) }), do: (sim, f) => { const { tab } = sim; tab.hide(true); sim.later(f.sec, () => tab.hide(false)); } },
  twoTabs: { likely: 1, says: (f) => `opens the page in a second tab${f.go ? ' and carries on there, the first still open' : ''}`, on: ['set', 'rest'], roll: (d, k) => ({ go: d.chance(`${k}g`, 0.6) }), do: (sim, f) => sim.second(f.go) },
  wrongClock: { likely: 1, says: (f) => `the laptop's clock jumps ${f.by > 0 ? 'ahead' : 'back'} ${Math.abs(f.by)} s`, on: ['set', 'rest', 'ready'], roll: (d, k) => ({ by: d.pick(`${k}b`, [-3600, -90, -8, 8, 90, 3600]) }), do: (sim, f) => { sim.world.skew += sec(f.by); } },
  storageFull: { likely: 1, says: (f) => `no room left to save${f.sec ? ` for ${f.sec} s` : ''}`, on: ['set', 'rest'], roll: (d, k) => ({ sec: d.pick(`${k}s`, [0, 120]) }), do: (sim, f) => { sim.world.full = true; if (f.sec) sim.later(f.sec, () => { sim.world.full = false; }); } },
};

const COUNTS = [(n) => `coach, got ${n}`, (n) => `coach, done, ${n} reps`, (n) => `coach, done, got ${n}`, (n) => `coach, I only did ${n}`];
/** Another number of reps than asked, and how it is said. */
function count(sim, by, f) {
  const l = sim.lifter;
  const asked = l.m.want?.reps ?? 0;
  const did = asked + by;
  if (did < 1) return;
  l.next.reps = by;
  if (f.tell) Object.assign(l.next, { line: COUNTS[f.way](did), lineN: did });
}

const KINDS = Object.keys(FAULTS);
/** How deep into a workout a fault may strike: most workouts here are 12 to 22 sets. */
const DEEP = 14;

/**
 * A run's faults, from its seed: one to six, more often the likely ones.
 * @param {ReturnType<typeof import('./dice.mjs').dice>} d @param {{most?: number, only?: string[]|null}} [o]
 */
export function rollFaults(d, { most = 6, only = null } = {}) {
  const bag = (only ?? KINDS).flatMap((k) => Array(FAULTS[k].likely).fill(k));
  const n = 1 + Math.floor(d.at('faults') ** 1.4 * most);
  return Array.from({ length: n }, (_, i) => {
    const kind = d.pick(`f${i}`, bag);
    const F = FAULTS[kind];
    const phase = d.pick(`f${i}p`, F.on);
    const nth = phase === 'ready' || phase === 'checkin' ? 1 : d.whole(`f${i}n`, 1, DEEP);
    return { kind, at: `${phase}${nth}`, after: F.soon ? 0.25 : d.whole(`f${i}a`, 1, phase === 'rest' ? 80 : 40), ...F.roll(d, `f${i}`) };
  });
}
/** One fault in words. */
export const sayFault = (f) => `${f.at}${f.after >= 1 ? ` +${f.after} s` : ''}: ${FAULTS[f.kind].says(f)}`;
